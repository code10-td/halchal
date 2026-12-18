const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e5 });
const PORT = process.env.PORT || 3000;
const rooms = new Map();
const blockedPairs = new Set();
const reports = [];
const CODE_TTL = 10 * 60 * 1000;

app.use(express.static('public'));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'halchal' }));
app.get('*', (_req, res) => res.sendFile(require('path').join(__dirname, 'public', 'index.html')));

function makeCode() { return crypto.randomBytes(5).toString('hex').slice(0, 8).toUpperCase(); }
function cleanName(value) { return String(value || 'Friend').trim().replace(/[<>\n\r]/g, '').slice(0, 24) || 'Friend'; }
function getRoom(code) {
  const room = rooms.get(code);
  if (!room) return null;
  if (room.expiresAt < Date.now() && room.members.size === 0) { rooms.delete(code); return null; }
  return room;
}
function pairKey(a, b) { return [a, b].sort().join(':'); }

io.on('connection', socket => {
  socket.on('create-invite', ({ name }, cb = () => {}) => {
    let code;
    do { code = makeCode(); } while (rooms.has(code));
    const room = { code, expiresAt: Date.now() + CODE_TTL, members: new Map(), history: [], blocked: false };
    rooms.set(code, room);
    joinRoom(socket, room, name, cb);
  });

  socket.on('join-room', ({ code, name }, cb = () => {}) => {
    code = String(code || '').trim().toUpperCase();
    const room = getRoom(code);
    if (!room) return cb({ ok: false, error: 'Invite code not found or expired. Ask your friend for a new one.' });
    if (room.members.size >= 2 && !room.members.has(socket.id)) return cb({ ok: false, error: 'This private room already has two people.' });
    joinRoom(socket, room, name, cb);
  });

  socket.on('chat-message', ({ text }) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.members.has(socket.id)) return;
    if (room.blocked) { socket.emit('notice', 'Messaging is disabled in this room.'); return; }
    const body = String(text || '').trim().slice(0, 1500);
    if (!body) return;
    const message = { id: crypto.randomUUID(), from: socket.id, name: room.members.get(socket.id), text: body, time: Date.now() };
    room.history.push(message);
    if (room.history.length > 100) room.history.shift();
    socket.to(room.code).emit('chat-message', message);
  });

  socket.on('typing', active => {
    const code = socket.data.roomCode;
    if (code && rooms.has(code)) socket.to(code).emit('typing', { name: rooms.get(code).members.get(socket.id), active: !!active });
  });

  socket.on('block-friend', () => {
    const code = socket.data.roomCode, room = rooms.get(code);
    if (!room) return;
    const other = [...room.members.keys()].find(id => id !== socket.id);
    if (other) blockedPairs.add(pairKey(socket.id, other));
    room.blocked = true;
    io.to(code).emit('notice', 'Messaging has been disabled in this room.');
  });

  socket.on('report-friend', reason => {
    const code = socket.data.roomCode, room = rooms.get(code);
    if (!room) return;
    const other = [...room.members.keys()].find(id => id !== socket.id);
    reports.push({ reporter: socket.id, reported: other || null, reason: String(reason || 'Unspecified').slice(0, 300), at: Date.now() });
    socket.emit('notice', 'Report received for this server session.');
  });

  socket.on('leave-room', () => leaveRoom(socket));
  socket.on('disconnect', () => leaveRoom(socket));
});

function joinRoom(socket, room, name, cb) {
  if (socket.data.roomCode) leaveRoom(socket);
  const displayName = cleanName(name);
  room.members.set(socket.id, displayName);
  socket.data.roomCode = room.code;
  socket.join(room.code);
  cb({ ok: true, code: room.code, expiresAt: room.expiresAt, members: [...room.members.values()], history: room.history });
  socket.to(room.code).emit('friend-joined', { name: displayName, members: [...room.members.values()] });
  io.to(room.code).emit('room-members', [...room.members.values()]);
}

function leaveRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (room) {
    const name = room.members.get(socket.id);
    room.members.delete(socket.id);
    socket.to(code).emit('friend-left', { name: name || 'Your friend' });
    io.to(code).emit('room-members', [...room.members.values()]);
    if (room.members.size === 0) rooms.delete(code);
  }
  socket.leave(code);
  delete socket.data.roomCode;
}

server.listen(PORT, '0.0.0.0', () => console.log(`Halchal running on port ${PORT}`));

const socket = io();
const $ = id => document.getElementById(id);
let pendingAction = null, myName = 'Friend', roomCode = null, typingTimer = null;
function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2400); }
function showNameModal(action) { pendingAction=action; $('nameModal').classList.remove('hidden'); $('displayName').focus(); }
$('createBtn').addEventListener('click',()=>showNameModal('create'));
$('joinToggle').addEventListener('click',()=>{$('joinPanel').classList.toggle('hidden'); if(!$('joinPanel').classList.contains('hidden')) $('inviteCode').focus();});
$('closeModal').addEventListener('click',()=>$('nameModal').classList.add('hidden'));
$('continueBtn').addEventListener('click',()=>{
  myName=$('displayName').value.trim()||'Friend'; $('nameModal').classList.add('hidden');
  if(pendingAction==='create') socket.emit('create-invite',{name:myName},handleRoomResult);
  else socket.emit('join-room',{name:myName,code:$('inviteCode').value},handleRoomResult);
});
$('displayName').addEventListener('keydown',e=>{if(e.key==='Enter')$('continueBtn').click()});
$('joinBtn').addEventListener('click',()=>{if($('inviteCode').value.trim().length!==8)return toast('Please enter the 8-character invite code.');showNameModal('join')});
$('inviteCode').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8));
function handleRoomResult(result){if(!result.ok){toast(result.error);return;} roomCode=result.code; $('home').classList.add('hidden');document.querySelector('.bottom-strip').classList.add('hidden');$('chatScreen').classList.remove('hidden');$('myCode').textContent=roomCode;$('roomStatus').textContent='Private room · invite expires in 10 min';renderMembers(result.members||[]);$('messages').innerHTML='';if(result.history?.length)result.history.forEach(addMessage);else $('messages').innerHTML='<div class="welcome-message"><div class="welcome-icon">✳</div><h3>Your space is ready.</h3><p>Say hello. The best conversations start somewhere.</p></div>'; }
function renderMembers(names){$('memberList').innerHTML='';names.forEach(n=>{const row=document.createElement('div');row.className='member';const av=document.createElement('span');av.className='avatar';av.textContent=n.slice(0,1).toUpperCase();const label=document.createElement('span');label.textContent=n;row.append(av,label);$('memberList').append(row);});}
socket.on('room-members',renderMembers);
socket.on('friend-joined',data=>{toast(`${data.name} joined your chat ✳`);$('messages').insertAdjacentHTML('beforeend','<div class="welcome-message"><p>Your friend just joined. Say hello!</p></div>');});
socket.on('friend-left',data=>toast(`${data.name} left the chat.`));
socket.on('chat-message',addMessage);
socket.on('typing',data=>{$('typingLine').textContent=data.active?`${data.name} is typing…`:'';});
socket.on('notice',toast);
function addMessage(msg){const box=$('messages');const welcome=box.querySelector('.welcome-message');if(welcome)welcome.remove();const el=document.createElement('div');el.className='message'+(msg.from===socket.id?' mine':'');const meta=document.createElement('span');meta.className='meta';meta.textContent=(msg.from===socket.id?'You':msg.name)+' · '+new Date(msg.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});const body=document.createElement('span');body.textContent=msg.text;el.append(meta,body);box.append(el);box.scrollTop=box.scrollHeight;}
$('messageForm').addEventListener('submit',e=>{e.preventDefault();const field=$('messageInput');const text=field.value.trim();if(!text)return;addMessage({from:socket.id,name:myName,text,time:Date.now()});socket.emit('chat-message',{text});field.value='';socket.emit('typing',false);});
$('messageInput').addEventListener('input',()=>{socket.emit('typing',true);clearTimeout(typingTimer);typingTimer=setTimeout(()=>socket.emit('typing',false),900);});
$('copyCode').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(roomCode);toast('Invite code copied!');}catch{toast('Your code is '+roomCode);}});
$('leaveBtn').addEventListener('click',()=>{socket.emit('leave-room');roomCode=null;$('chatScreen').classList.add('hidden');$('home').classList.remove('hidden');document.querySelector('.bottom-strip').classList.remove('hidden');toast('You left the room.');});

$('blockBtn').addEventListener('click',()=>{if(confirm('Block this chat? Messaging will be disabled for this room.'))socket.emit('block-friend');});
$('reportBtn').addEventListener('click',()=>{const reason=prompt('Tell us briefly why you are reporting this chat:');if(reason&&reason.trim())socket.emit('report-friend',reason.trim());});

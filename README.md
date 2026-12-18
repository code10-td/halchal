# Halchal — private friends chat

A responsive Node.js + Express + Socket.IO two-person chat app. Friends connect using an 8-character invite code that expires after 10 minutes.

## Run locally

1. Install Node.js 20 or newer.
2. Open this folder in a terminal.
3. Run `npm install`
4. Run `npm start`
5. Visit `http://localhost:3000`

## Deploy (Render)

1. Push this folder to a GitHub repository.
2. In Render, create **New → Web Service** and connect the repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Deploy and open the `onrender.com` URL to test it.
5. In Render → your service → Settings → Custom Domains, add `halchal.asf.sale` (and optionally `www.halchal.asf.sale`). Render will show the exact DNS records required for your service.
6. In the DNS manager for `asf.sale`, create/update only the records Render specifies. Remove conflicting records for the same host. Wait for DNS verification and HTTPS certificate issuance.

## Important limitations before public launch

- This starter keeps rooms, invite codes, chat history, blocks, and reports in server memory. They are lost when the server restarts or redeploys; this is a prototype, not a persistent production service.
- Block/report are demonstration session actions, not durable moderation workflows. There is no account system, end-to-end encryption, or abuse-review dashboard.
- Use a persistent database, authentication/session controls, durable moderation, rate limits, logging, and privacy/legal review before treating this as a production service.
- Render's free instances may sleep when idle; first load can be delayed. Confirm current plan limits in Render before deploying.

## Health check

`/health` returns `{ "ok": true, "service": "halchal" }`.

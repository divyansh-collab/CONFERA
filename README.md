# CONFERA

**Conferencing made effortless.**  
A corporate-grade full-stack WebRTC video conferencing platform built with **React**, **Material UI**, **Node.js / Express**, **Socket.IO**, **MongoDB Atlas**, **Google Gemini AI**, and **MediaPipe**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-confera--gnpp.onrender.com-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://confera-gnpp.onrender.com)
[![API Health](https://img.shields.io/badge/API%20Health-Check-2ea043?style=for-the-badge)](https://confera-gnpp.onrender.com/api/v1/health)

## Live Links

| Service | URL |
| --- | --- |
| **Web Application** | https://confera-gnpp.onrender.com |
| **Health Check** | https://confera-gnpp.onrender.com/api/v1/health |
| **AI Status** | https://confera-gnpp.onrender.com/api/v1/ai/status |
| **Source Code** | https://github.com/divyansh-collab/CONFERA |

> **Note:** On free-tier Render hosting, the first request after inactivity may take ~30–50 seconds while the server wakes up.

## Features

- **JWT Authentication & Session Revocation**:
  - Salted `bcrypt` password hashing, strict input validation, uniform login errors, rate limiting, and `helmet` headers.
  - Revocable session IDs (`jti`) stored on MongoDB users so `/logout` and `/logout_all` invalidate tokens server-side for both REST and Socket.IO.
  - Protected frontend routes (`/home`, `/history`) verify sessions with `GET /api/v1/users/me`.
- **Meeting Room Authorization & Host Controls**:
  - Authenticated users can create instant rooms with optional titles, passcodes, and guest access controls (`POST /api/v1/meetings`).
  - Socket.IO verifies JWTs during handshake, enforces room locks, passcodes, and guest policies on `join-call`, restricts signaling to room peers, and protects host actions (`Lock Room`, `Mute Participant`, `Remove Participant`, `End Meeting for All`).
- **Real-Time WebRTC Video, Audio, Screen Share & Chat**:
  - Mesh peer connections via `RTCPeerConnection` (`addTrack` / `ontrack` / `replaceTrack`), lobby device preview with hardware fallback, toggleable screen sharing, live room chat, live auto-captions, and persistent meeting history.
- **Google Gemini AI Meeting Briefs & Copilot**:
  - Generates structured meeting briefs and supports transcript-grounded Q&A Copilot (`gemini-3.5-flash-lite` with fallback chain) protected by room-scoped authorization (`authorizeMeetingAccess`).
- **On-Device MediaPipe Blur & Smart Audio Alerts**:
  - Local WASM/Canvas background blur (`@mediapipe/tasks-vision`, zero raw frames sent to servers) and Web Audio API speaking-while-muted detection.

## Prerequisites

- **Node.js** v18+ (tested on Node v24)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017`

## Environment Configuration

Local `.env` files are already configured for local development:

- `backend/.env` (see `backend/.env.example`):
  - `PORT=8000`
  - `MONGODB_URI=mongodb://127.0.0.1:27017/zoom_app`
  - `JWT_SECRET=...`
  - `JWT_EXPIRES_IN=7d`
  - `CLIENT_ORIGIN=http://localhost:3000`
- `frontend/.env` (see `frontend/.env.example`):
  - `REACT_APP_API_URL=` (empty by default so local `setupProxy.js` and single-port tunnels route `/api` and `/socket.io` seamlessly on the same origin)

## Run Locally

From the project root (`Zoom-main`):

```bash
npm run dev
```

This starts both servers concurrently:
- **Backend API & Socket.IO**: `http://localhost:8000`
- **Frontend React App (with same-origin proxy)**: `http://localhost:3000`

### Let Friends / Reviewers Join Over the Internet (HTTPS Demo)

Browsers require **HTTPS** for camera/microphone access (`getUserMedia`) on non-localhost URLs. Build once and run in single-port mode on port `8000`:

```bash
npm run serve
```

Then forward port `8000` over an HTTPS tunnel (for example, VS Code's **Ports -> Forward a Port (8000 -> Public)**, `cloudflared tunnel --url http://localhost:8000`, `ngrok http 8000`, or `ssh -R 80:localhost:8000 nokey@localhost.run`). Anyone with the generated `https://...` URL can sign up, join calls, and test audio/video/chat with you live.

Or run them in two separate terminals:

```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm start
```

## Run Tests & Production Build

```bash
# Backend auth, session, and Socket.IO authorization integration tests
cd backend && npm test

# Frontend unit test & production build
cd frontend && npm test -- --watchAll=false && npm run build
```

## Push to GitHub & Deploy

1. From the project root (`Zoom-main`), stage and push safely (`.gitignore` excludes `node_modules/`, `.env`, `frontend/build/`, and `*.log`):
   ```bash
   git add .
   git commit -m "CONFERA production-ready release"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On **Render** (Blueprint via [render.yaml](render.yaml)) or **Railway**, connect the GitHub repo, set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` in the host's Environment Variables dashboard, and deploy (`npm run build` -> `npm start`).
3. If splitting frontend onto **Vercel**, deploy the `frontend/` directory (SPA routing configured in [frontend/vercel.json](frontend/vercel.json)) and set `REACT_APP_API_URL` to your backend HTTPS URL.

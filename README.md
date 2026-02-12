# DevPocket - Mobile Remote Execution Platform

DevPocket is a secure, distributed system that allows a user to write code from a mobile application and execute it on their personal laptop remotely.

The current version is an MVP (Minimum Viable Product) that is not production-ready and still needs to be run locally from your machine. 

## Architecture
- **Backend**: Node.js Relay Server (Fastify + WebSocket)
- **Agent**: Node.js Laptop Client (WebSocket + Execution Sandbox)
- **Mobile**: React Native (Expo) Client

## Prerequisites
- Node.js (v18+)
- (Optional) Docker for sandboxed execution
- Expo Go on mobile device

## Setup & Running

### 1. Backend
```bash
cd backend
npm install
npm run build
npm start
```
Runs on `http://localhost:3000` (WS: `ws://localhost:3000/ws`).

### 2. Laptop Agent
```bash
cd agent
npm install
npm run build
npm start
```
Connects to backend automatically. Ensure backend is running first.

### 3. Mobile App
```bash
cd mobile
npm install
npx expo start
```
Scan the QR code with Expo Go app on your phone.
**Important**: Ensure your phone is on the same network as your PC. Use your PC's IP address (e.g., `192.168.1.5:3000`) in the Login screen.

## Troubleshooting
- **Connection Failed**: Check firewall settings. Ensure backend is bound to `0.0.0.0` (default) and accessible from mobile.
- **Agent Offline**: Restart agent if backend restarted.

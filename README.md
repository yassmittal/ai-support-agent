# Acme Support — AI Customer Support Agent

A full-stack AI customer support chat app: users sign up, chat with an AI assistant, and revisit their past conversations.

> 🚧 Work in progress — this README will be expanded with setup steps, architecture, API reference and design decisions.

## Tech stack

| Layer    | Tech                                      |
| -------- | ----------------------------------------- |
| Frontend | React 19, TypeScript, Vite                |
| Backend  | Node.js 22, Express, TypeScript           |
| Database | MongoDB (Atlas in production)             |
| Auth     | JWT in an httpOnly cookie, bcrypt hashing |
| AI       | OpenRouter                                |
| DevOps   | Docker, docker compose, GitHub Actions    |

## Repository layout

```
.
├── client/   # React + Vite frontend
└── server/   # Express + TypeScript API
```

## Local development (without Docker)

Requires Node.js 22+ (see `.node-version`).

```bash
npm run install:all   # installs root, server and client dependencies
npm run dev:server    # API on http://localhost:4000
npm run dev:client    # UI on http://localhost:5173 (proxies /api to the server)
```

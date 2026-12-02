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

Requires Node.js 22+ (see `.node-version`) and a MongoDB instance.

```bash
# 1. Install dependencies (root, server, client)
npm run install:all

# 2. Start MongoDB locally (or use a MongoDB Atlas connection string instead)
docker run -d -p 27017:27017 --name ai-support-mongo mongo:8

# 3. Configure the server
cp server/.env.example server/.env

# 4. Run API and UI (two terminals)
npm run dev:server    # API on http://localhost:4000
npm run dev:client    # UI on http://localhost:5173 (proxies /api → API)
```

Check the API is up: `curl http://localhost:4000/health`

## Scripts (from the repo root)

| Command                | What it does                            |
| ---------------------- | --------------------------------------- |
| `npm test`             | Server test suite (Vitest + Supertest)  |
| `npm run lint`         | ESLint for server and client            |
| `npm run typecheck`    | TypeScript checks for server and client |
| `npm run format:check` | Prettier check across the repo          |

## API

All errors share one shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Route GET /nope not found", "requestId": "…" } }
```

Authentication uses an **httpOnly, `SameSite=Strict` cookie** containing a JWT — the token is never exposed to JavaScript.

| Method | Path           | Auth | Body                        | Response                                      |
| ------ | -------------- | ---- | --------------------------- | --------------------------------------------- |
| GET    | `/health`      | –    | –                           | `200` / `503` with DB status                  |
| POST   | `/auth/signup` | –    | `{ name, email, password }` | `201 { user }` + sets cookie · `409` if taken |
| POST   | `/auth/login`  | –    | `{ email, password }`       | `200 { user }` + sets cookie · `401`          |
| POST   | `/auth/logout` | –    | –                           | `204`, clears cookie                          |
| GET    | `/auth/me`     | ✅   | –                           | `200 { user }` · `401`                        |

Rate limits: login allows 10 failed attempts per 15 min per IP; signup allows 10 per hour per IP (`429 TOO_MANY_REQUESTS`).

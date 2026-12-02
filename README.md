# Acme Support — AI Customer Support Agent

[![CI](https://github.com/yassmittal/ai-support-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/yassmittal/ai-support-agent/actions/workflows/ci.yml)

A full-stack AI customer support chat app: users sign up, chat with an AI assistant, and revisit their past conversations.

**Live demo:** https://ai-support.yashmittal.xyz

> 🚧 Work in progress — this README will be expanded with setup steps, architecture, API reference and design decisions.

## Tech stack

| Layer    | Tech                                                             |
| -------- | ---------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Axios  |
| Backend  | Node.js 22, Express, TypeScript                                  |
| Database | MongoDB (Atlas in production)                                    |
| Auth     | JWT in an httpOnly cookie, bcrypt hashing                        |
| AI       | OpenRouter                                                       |
| DevOps   | Docker (multi-stage), docker compose, nginx, GitHub Actions      |
| Hosting  | Vercel (frontend), AWS EC2 with PM2 + nginx (API), MongoDB Atlas |

## Repository layout

```
.
├── client/              # React + Vite frontend (+ Dockerfile, nginx.conf, vercel.json)
├── server/              # Express + TypeScript API (+ Dockerfile, PM2 and nginx deploy config)
├── docker-compose.yml   # mongo + server + client
└── .env.example         # optional overrides for docker compose
```

## Quick start (Docker)

Requires Docker with Compose v2. No `.env` file or API key needed:

```bash
docker compose up --build
```

Open http://localhost:8080, sign up and start chatting. The stack is three containers:

| Service  | Image                                     | Role                                                                                       |
| -------- | ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `client` | nginx serving the Vite build              | Static files with SPA fallback; proxies `/api/*` to the API with the `/api` prefix removed |
| `server` | Node 22 Alpine, production deps, non-root | The Express API (port 4000, only reachable inside the compose network)                     |
| `mongo`  | `mongo:8`                                 | Local database in the `mongo-data` volume                                                  |

Each service has a healthcheck, and each one starts only after the one it depends on is healthy (`mongo` → `server` → `client`).

By default replies come from the mock AI provider. For real replies, create a free key at [openrouter.ai](https://openrouter.ai/settings/keys), then:

```bash
cp .env.example .env
# set AI_PROVIDER=openrouter and OPENROUTER_API_KEY=... in .env
docker compose up -d
```

Notes:

- **`JWT_SECRET`:** without one, compose uses a fixed, publicly known dev secret so the stack starts with zero setup. That's fine on your own machine; set a real secret in `.env` before exposing it anywhere. The server image itself has no default, so a deployment without `JWT_SECRET` fails at startup.
- **Cookies over http:** the stack runs in production mode but is served over plain `http://localhost`, so compose sets `COOKIE_SECURE=false` (Safari drops `Secure` cookies on http). Real deployments are HTTPS and keep the default `Secure` cookie.
- **Atlas instead of the bundled Mongo:** set `MONGO_URI` in `.env`.
- Stop with `docker compose down`; add `-v` to also delete the database volume.

## Local development (without Docker)

Requires Node.js 22+ (see `.node-version`) and a MongoDB instance.

```bash
# 1. Install dependencies (root, server, client)
npm run install:all

# 2. Start MongoDB locally (or use a MongoDB Atlas connection string instead)
docker run -d -p 27017:27017 --name ai-support-mongo mongo:8

# 3. Configure the server
cp server/.env.example server/.env
#    AI_PROVIDER=mock works out of the box (canned replies).
#    For real replies set AI_PROVIDER=openrouter and OPENROUTER_API_KEY (free key at openrouter.ai).

# 4. Run API and UI (two terminals)
npm run dev:server    # API on http://localhost:4000
npm run dev:client    # UI on http://localhost:5173 (proxies /api → API)
```

Check the API is up: `curl http://localhost:4000/health`

## Scripts (from the repo root)

| Command                | What it does                                                            |
| ---------------------- | ----------------------------------------------------------------------- |
| `npm test`             | Server (Vitest + Supertest) and client (Vitest + Testing Library) tests |
| `npm run lint`         | ESLint for server and client                                            |
| `npm run typecheck`    | TypeScript checks for server and client                                 |
| `npm run format:check` | Prettier check across the repo                                          |

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs on every push to `main` and on every pull request, as parallel jobs:

- **Format:** `prettier --check` across the repo.
- **server** and **client:** a clean `npm ci`, then lint, typecheck and tests.
- **Docker:** builds both images, starts the full stack with `docker compose up --wait` (every healthcheck must pass) and checks `/api/health` through nginx, so the request goes nginx → API → MongoDB.

## Deployment

```
browser ──▶ Vercel: static build, proxies /api/* and adds x-origin-secret
                │
                ▼
            EC2: nginx (TLS) ──▶ API under PM2 on 127.0.0.1:4100 ──▶ MongoDB Atlas
```

- **Frontend: Vercel**, with `client` as the project root. [`client/vercel.json`](client/vercel.json) proxies `/api/*` to the API, serves `index.html` for client-side routes and caches the hashed assets for a year. The browser only ever talks to one origin, so the auth cookie is first-party and there's no CORS.
- **API: an always-on EC2 VM** (no cold starts). PM2 runs it ([`server/ecosystem.config.cjs`](server/ecosystem.config.cjs)) as a single process, because the rate-limit counters live in memory, and gives it 12s to finish in-flight requests on restart. nginx ([`server/deploy/nginx-api.conf`](server/deploy/nginx-api.conf)) terminates TLS with a Let's Encrypt certificate. The API listens on `127.0.0.1` only.
- **Only reachable through the frontend.** Vercel adds a secret `x-origin-secret` header to every proxied request, and the API answers `403` to anything without it except `/health` (`ORIGIN_SECRET`). nginx takes the client IP from `X-Vercel-Forwarded-For`, which Vercel always overwrites, because Vercel passes a client-supplied `X-Forwarded-For` through unchanged. So per-IP rate limits can't be dodged with a forged header.
- **Database: MongoDB Atlas** in the same AWS region as the VM. The app's database user can only read and write this app's database, and only the VM's IP is allowed to connect.

Production settings live in `server/.env` on the VM (mode `600`, never committed): `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=4100`, `TRUST_PROXY=1`, `MONGO_URI`, `JWT_SECRET`, `ORIGIN_SECRET`, `AI_PROVIDER=openrouter`, `OPENROUTER_API_KEY` and `OPENROUTER_APP_URL`. Vercel holds the same `ORIGIN_SECRET`.

Vercel redeploys the frontend on every push to `main`. To update the API on the VM:

```bash
cd ~/projects/ai-support-agent && git pull && cd server && npm ci && npm run build && pm2 reload ai-support-api
```

## Frontend

- **Routes:** `/login`, `/signup`, `/chat` (new conversation) and `/chat/:conversationId`. Chat routes are protected; the session is restored on load from `GET /auth/me`.
- **Auth:** the JWT lives in an httpOnly cookie that JavaScript never sees. Axios sends it with `withCredentials`, and a response interceptor logs the user out when a protected call returns `401`.
- **Chat UX:** the sidebar lists past conversations (newest first, with delete); the user's message appears immediately (optimistic), a typing indicator shows while the AI replies, and the view auto-scrolls unless you've scrolled up to read. Enter sends, Shift+Enter adds a new line. AI replies render as Markdown (no raw HTML). If the AI is unavailable, your message stays and an inline note explains; messages that never reached the server can be retried or discarded.
- **Design:** dark theme with Space Grotesk / Figtree / JetBrains Mono (self-hosted via Fontsource), square corners, a flame accent, and motion that follows the reference easing curves (heading marker reveal, message reveal on scroll, cursor-following button fill). Animations are disabled for `prefers-reduced-motion`.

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

### Chat

All chat routes require the session cookie (`401` otherwise) and only ever see the signed-in user's data. Another user's conversation id returns `404`, exactly like one that doesn't exist.

| Method | Path                            | Body                           | Response                                                                     |
| ------ | ------------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| POST   | `/chat/send`                    | `{ message, conversationId? }` | `201 { conversationId, message, reply }` · `404` · `502`                     |
| GET    | `/chat/history`                 | –                              | `200 { conversations: [{ id, title, createdAt, updatedAt }] }`, newest first |
| GET    | `/chat/history/:conversationId` | –                              | `200 { conversation, messages: [{ id, role, content, … }] }`, oldest first   |
| DELETE | `/chat/history/:conversationId` | –                              | `204`, deletes the conversation and its messages                             |

- Omit `conversationId` to start a new conversation; its title is taken from the first message.
- `message` is trimmed and must be 1–2000 characters. A malformed id gives `400 VALIDATION_ERROR`; an unknown one gives `404`.
- If the AI provider fails or times out, the user's message is **still saved** and the API returns `502 AI_UNAVAILABLE` with `details: { conversationId, message }`, so the client can show it and let the user retry.

Rate limits: login allows 10 failed attempts per 15 min per IP; signup allows 10 per hour per IP; `/chat/send` allows 10 messages per minute **per user** (`429 TOO_MANY_REQUESTS`).

## AI provider

Replies come from an `AIProvider` interface with two implementations, selected by `AI_PROVIDER`:

- `openrouter`: any model on [OpenRouter](https://openrouter.ai) (`OPENROUTER_MODEL`, a free model by default). Each reply has a total time budget (`AI_TIMEOUT_MS`) and is retried once on rate limits, 5xx and network errors.
- `mock`: deterministic canned replies, no key or network needed. Used by the tests and the default for a zero-config start.

The model receives a support-agent system prompt for the fictional company "Acme" (`server/src/ai/system-prompt.ts`) plus the last `AI_HISTORY_LIMIT` messages of the conversation. See `server/.env.example` for all settings.

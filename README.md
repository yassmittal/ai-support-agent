# Acme Support — AI Customer Support Agent

[![CI](https://github.com/yassmittal/ai-support-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/yassmittal/ai-support-agent/actions/workflows/ci.yml)

A full-stack AI customer support chat app: users sign up, chat with an AI support assistant for the fictional company "Acme", and come back to their past conversations.

**Live demo:** https://ai-support.yashmittal.xyz

![Chat with the Acme support assistant](docs/screenshots/chat-desktop.png)

<p align="center">
  <img src="docs/screenshots/login.png" width="62%" alt="Sign-in page" />
  <img src="docs/screenshots/chat-mobile.png" width="18%" alt="Chat on a phone" />
</p>

## Features

- Sign up, log in and log out, with the session in an httpOnly cookie. Chat pages are protected, and the session survives a reload.
- Chat with an AI assistant via [OpenRouter](https://openrouter.ai), with a typing indicator and Markdown replies.
- Every conversation is saved per user in MongoDB. The sidebar lists past conversations, which can be reopened or deleted.
- Failure handling: if the AI is down, the message is kept and the UI says so; unsent messages can be retried.
- Rate limiting on login, signup and chat; validated input; one consistent error format.
- Responsive layout with a mobile drawer, keyboard-friendly composer and reduced-motion support.
- Runs with one `docker compose up`. CI on every push; deployed with no cold starts.

## Tech stack

| Layer    | Tech                                                             |
| -------- | ---------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Axios  |
| Backend  | Node.js 22, Express 5, TypeScript, Mongoose, Zod                 |
| Database | MongoDB (Atlas in production)                                    |
| Auth     | JWT (`jose`) in an httpOnly cookie, bcrypt                       |
| AI       | OpenRouter (any model; a free one by default)                    |
| Testing  | Vitest, Supertest, Testing Library, mongodb-memory-server        |
| DevOps   | Docker (multi-stage), docker compose, nginx, GitHub Actions      |
| Hosting  | Vercel (frontend), AWS EC2 with PM2 + nginx (API), MongoDB Atlas |

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React SPA"] -->|"/api/*"| P["Same-origin proxy<br/>Vite (dev) · nginx (Docker) · Vercel (prod)"]
  P -->|"/api prefix removed"| M
  subgraph API["Express API"]
    direction TB
    M["Middleware<br/>helmet · request id + logs · origin secret · JSON limit · cookies"] --> R["Routes → controllers<br/>auth · validation · rate limits"]
    R --> S["Services"]
  end
  S --> DB[("MongoDB<br/>users · conversations · messages")]
  S --> AI["AIProvider<br/>OpenRouter or mock"]
```

The browser only ever calls `/api/...` on its own origin, and a proxy forwards those calls to the API. This holds in development, in Docker and in production, so the auth cookie is always first-party and the API needs no CORS.

```
.
├── client/                # React + Vite frontend (+ Dockerfile, nginx.conf, vercel.json)
├── server/
│   ├── src/
│   │   ├── routes/        # URL → middleware → controller
│   │   ├── controllers/   # HTTP in and out only
│   │   ├── services/      # business logic, no req/res
│   │   ├── models/        # Mongoose schemas and public DTOs
│   │   ├── schemas/       # Zod request schemas
│   │   ├── middleware/    # auth, validation, rate limits, origin secret, errors, logging
│   │   ├── ai/            # AIProvider, OpenRouter and mock providers, system prompt
│   │   ├── config/env.ts  # environment, validated at startup
│   │   └── lib/           # errors, JWT, cookies, passwords, logger
│   ├── tests/
│   ├── deploy/            # nginx config for the VM
│   └── ecosystem.config.cjs   # PM2
├── docker-compose.yml     # mongo + server + client
└── .env.example           # optional overrides for docker compose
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

## Configuration

The server reads its environment once at startup and refuses to start if anything is missing or invalid. All variables are documented in [`server/.env.example`](server/.env.example).

| Variable             | Default                              | Purpose                                                                            |
| -------------------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| `MONGO_URI`          | required                             | MongoDB connection string; its path selects the database                           |
| `JWT_SECRET`         | required                             | Signs session tokens, at least 32 characters                                       |
| `NODE_ENV`           | `development`                        | `production` switches to JSON logs, hides error details and makes cookies `Secure` |
| `PORT` / `HOST`      | `4000` / all interfaces              | Where the API listens; `HOST=127.0.0.1` behind a local reverse proxy               |
| `TRUST_PROXY`        | `0`                                  | Number of proxies in front of the API, so per-IP rate limits see the real client   |
| `LOG_LEVEL`          | `info`                               | pino log level                                                                     |
| `JWT_TTL_SECONDS`    | `86400`                              | Session lifetime (24h)                                                             |
| `BCRYPT_SALT_ROUNDS` | `12`                                 | bcrypt cost factor                                                                 |
| `COOKIE_SECURE`      | `true` in production                 | Set `false` only for production builds served over plain http                      |
| `ORIGIN_SECRET`      | unset (check off)                    | Shared secret the frontend's proxy must send; see [Deployment](#deployment)        |
| `AI_PROVIDER`        | `mock`                               | `openrouter` for real replies                                                      |
| `OPENROUTER_API_KEY` | –                                    | Required when `AI_PROVIDER=openrouter`                                             |
| `OPENROUTER_MODEL`   | `nvidia/nemotron-3.5-lightning:free` | Any OpenRouter model id                                                            |
| `OPENROUTER_APP_URL` | –                                    | Optional attribution on openrouter.ai, with `OPENROUTER_APP_NAME`                  |
| `AI_HISTORY_LIMIT`   | `20`                                 | Recent messages of the conversation sent to the model                              |
| `AI_TIMEOUT_MS`      | `30000`                              | Total time budget for one reply, including its one retry                           |

The client needs no variables. [`client/.env.example`](client/.env.example) only lists the dev-server proxy target.

## API

All errors share one shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Route GET /nope not found", "requestId": "…" } }
```

Authentication uses an **httpOnly, `SameSite=Strict` cookie** containing a JWT; the token is never exposed to JavaScript.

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

The model receives a support-agent system prompt for "Acme" ([`server/src/ai/system-prompt.ts`](server/src/ai/system-prompt.ts)) plus the last `AI_HISTORY_LIMIT` messages of the conversation.

## Frontend

- **Routes:** `/login`, `/signup`, `/chat` (new conversation) and `/chat/:conversationId`. Chat routes are protected; the session is restored on load from `GET /auth/me`.
- **Auth:** the JWT lives in an httpOnly cookie that JavaScript never sees. Axios sends it with `withCredentials`, and a response interceptor logs the user out when a protected call returns `401`.
- **State:** chat state is a pure reducer (`client/src/chat/chat-reducer.ts`) behind a `useChat` hook, so the optimistic and failure cases are unit-tested without rendering.
- **Chat UX:** the user's message appears immediately, a typing indicator shows while the AI replies, and the view auto-scrolls unless you've scrolled up to read. Enter sends, Shift+Enter adds a new line, and IME composition is respected. AI replies render as Markdown with raw HTML disabled.
- **Design:** dark theme with Space Grotesk / Figtree / JetBrains Mono (self-hosted via Fontsource), square corners, a flame accent and CSS-only motion (heading marker reveal, message reveal on scroll, cursor-following button fill). Animations are disabled for `prefers-reduced-motion`. See [Credits](#credits).

## Testing and CI

104 automated tests: 82 server, 22 client.

- **Server:** Supertest integration tests against a real in-memory MongoDB (`mongodb-memory-server`). They cover auth (cookie flags, bcrypt hashing, concurrent duplicate signups, the same error for a wrong password and an unknown email, forged and expired tokens, rate limits), chat (the history window sent to the model, user isolation, the AI-failure path, ordering, deletion), the origin-secret check and env validation, plus unit tests for the OpenRouter client (retries, timeout, malformed responses) with an injected `fetch`.
- **Client:** Vitest + Testing Library for the chat reducer, the composer (including IME), the API client's error handling, the login page and the route guards.
- The important tests were mutation-checked: I broke the code on purpose and confirmed that the right test fails.

| Command                | What it does                                                            |
| ---------------------- | ----------------------------------------------------------------------- |
| `npm test`             | Server (Vitest + Supertest) and client (Vitest + Testing Library) tests |
| `npm run lint`         | ESLint for server and client (type-aware on the server)                 |
| `npm run typecheck`    | TypeScript checks for server and client                                 |
| `npm run format:check` | Prettier check across the repo                                          |

[GitHub Actions](.github/workflows/ci.yml) runs on every push to `main` and on every pull request, as parallel jobs:

- **Format:** `prettier --check` across the repo.
- **server** and **client:** a clean `npm ci`, then lint, typecheck and tests.
- **Docker:** builds both images, starts the full stack with `docker compose up --wait` (every healthcheck must pass) and checks `/api/health` through nginx, so the request goes nginx → API → MongoDB.

## Deployment

```mermaid
flowchart LR
  U["Browser"] --> V["Vercel<br/>static build · /api proxy<br/>adds x-origin-secret"]
  V -->|HTTPS| N["EC2 · nginx<br/>TLS (Let's Encrypt)"]
  N --> A["API under PM2<br/>127.0.0.1:4100"]
  A --> DB[("MongoDB Atlas<br/>same AWS region")]
  A --> O["OpenRouter"]
```

- **Frontend: Vercel**, with `client` as the project root. [`client/vercel.json`](client/vercel.json) proxies `/api/*` to the API, serves `index.html` for client-side routes and caches the hashed assets for a year.
- **API: an always-on EC2 VM** (no cold starts). PM2 runs it ([`server/ecosystem.config.cjs`](server/ecosystem.config.cjs)) as a single process, because the rate-limit counters live in memory, and gives it 12s to finish in-flight requests on restart. nginx ([`server/deploy/nginx-api.conf`](server/deploy/nginx-api.conf)) terminates TLS. The API listens on `127.0.0.1` only.
- **Only reachable through the frontend.** Vercel adds a secret `x-origin-secret` header to every proxied request, and the API answers `403` to anything without it except `/health` (`ORIGIN_SECRET`). nginx takes the client IP from `X-Vercel-Forwarded-For`, which Vercel always overwrites, because Vercel passes a client-supplied `X-Forwarded-For` through unchanged. So per-IP rate limits can't be dodged with a forged header.
- **Database: MongoDB Atlas** in the same AWS region as the VM. The app's database user can only read and write this app's database, and only the VM's IP is allowed to connect.

Production settings live in `server/.env` on the VM (mode `600`, never committed): `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=4100`, `TRUST_PROXY=1`, `MONGO_URI`, `JWT_SECRET`, `ORIGIN_SECRET`, `AI_PROVIDER=openrouter`, `OPENROUTER_API_KEY` and `OPENROUTER_APP_URL`. Vercel holds the same `ORIGIN_SECRET`.

Vercel redeploys the frontend on every push to `main`. To update the API on the VM:

```bash
cd ~/projects/ai-support-agent && git pull && cd server && npm ci && npm run build && pm2 reload ai-support-api
```

## Decisions and trade-offs

- **Session in an httpOnly cookie, not localStorage.** JavaScript can't read it, so an XSS bug can't steal it. `SameSite=Strict` stops cross-site requests from using it, and in production the `__Host-` prefix pins it to the exact origin. Trade-off: a JWT can't be revoked before it expires (24h); logout only clears the cookie.
- **The same-origin proxy everywhere.** It keeps the cookie first-party and removes CORS entirely, and dev, Docker and production use the same code path. Trade-off: one extra network hop, which is negligible next to an LLM call.
- **Separate `conversations` and `messages` collections** instead of messages embedded in a conversation document. Documents don't grow without limit, the history list stays cheap, and indexes on `(userId, updatedAt)` and `(conversationId, createdAt)` serve both screens. Trade-off: opening a conversation takes two queries.
- **Keep the user's message when the AI fails.** The message is saved first, so a failed reply returns `502 AI_UNAVAILABLE` and the UI keeps the message with a note instead of losing it. Trade-off: a conversation can end with an unanswered message until a "regenerate" action exists.
- **An `AIProvider` interface with a mock default.** Tests and `docker compose up` need no key or network, and changing model or provider touches one class. Only the last 20 messages go to the model, which bounds cost and latency at the price of older context.
- **Rate limits per IP for auth and per user for chat.** Auth is where brute force happens; chat cost is per account, and users behind one office NAT shouldn't share a budget. The counters are in memory, which is why the API runs as one process.
- **An always-on VM instead of a free PaaS.** Free tiers sleep, and the first request then takes about a minute. The cost is running the box myself, and the origin secret makes sure the API can only be reached through the frontend.
- **No streaming.** A reply arrives whole behind a typing indicator, which keeps the API plain request/response. SSE is the natural next step.

## Known limitations and what I'd do next

- Free OpenRouter models are occasionally rate-limited upstream. The API retries once, then the user sees "Couldn't reply" with their message kept. A paid model or a fallback model list would fix this.
- Stream replies with server-sent events, and add a "regenerate reply" endpoint for unanswered messages.
- Playwright end-to-end tests (signup → chat → history) as a CI job.
- Cursor pagination for long histories; the indexes already support it.
- Redis-backed rate limits, so the API can run several instances and deploy without downtime.
- Automatic deploys gated on CI, plus uptime checks, log shipping and alerts.
- Session revocation, password reset and account deletion.
- Ground answers in real help-centre content (retrieval) and hand off to a human when the bot is unsure.

## Credits

The visual design is adapted from the "Twijfels? Vraag het Square." section of [squared-media.nl](https://www.squared-media.nl/check). Its colours, typography and motion were rebuilt in CSS; no artwork, logo, copy or code from that site is used. "Acme" is a fictional company.

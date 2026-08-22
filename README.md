# LinkedConnect

LinkedConnect is a LinkedIn publishing studio: connect a LinkedIn account,
compose and schedule posts (with an optional image), track their status,
and optionally let AI generate and queue posts automatically.

## Features

- Email/password auth with JWT sessions (httpOnly cookie), email
  verification, password reset, and authenticated password change.
- LinkedIn OAuth 2.0 (OpenID Connect) connect/disconnect, with automatic
  access-token refresh.
- Compose, save as draft, schedule, publish immediately, edit, cancel, and
  retry-on-failure for posts (text + one optional image).
- A per-user AI auto-post pipeline: generates candidate posts from real
  news via an LLM, deduplicates by source URL, and queues them on the same
  scheduler that publishes user-scheduled posts.
- Web push notifications for publish/failure events.

## Tech stack

- **Frontend:** React + Vite + Tailwind CSS + React Router + Axios
- **Backend:** Node.js + Express
- **Database:** MongoDB via Mongoose
- **Auth:** bcrypt + JWT, with a `token_version` field for server-side
  session invalidation (logout / password change / password reset)
- **Scheduling:** `node-cron`
- **Logging:** `pino`
- **Tests:** Jest + Supertest (server)

```
linkedconnect/
├── server/     # Express API — routes / controllers / services / middleware / models / config
├── client/     # React (Vite) frontend
└── .github/workflows/ci.yml
```

---

## 1. Prerequisites

- Node.js **22.5+** — check with `node -v`.
- A MongoDB instance (local `mongod`, or a free hosted cluster such as
  MongoDB Atlas).
- A free LinkedIn Developer account, to create an OAuth app.
- Optional, for full functionality: a Gemini and/or Groq API key (AI
  auto-post), a Resend API key (transactional email — falls back to
  console-logging emails in development if omitted), and a VAPID key pair
  (web push).

---

## 2. Create a LinkedIn OAuth app

1. Go to https://www.linkedin.com/developers/apps and click **Create app**.
2. Fill in the required fields (app name, LinkedIn Page, logo, etc.).
3. Open the **Products** tab and add:
   - **"Sign In with LinkedIn using OpenID Connect"** — grants `openid`,
     `profile`, `email`.
   - **"Share on LinkedIn"** — grants `w_member_social`, required to
     publish/schedule posts on the member's behalf.
4. Open the **Auth** tab, copy the **Client ID** and **Client Secret**, and
   under **Authorized redirect URLs** add:
   ```
   http://localhost:5000/api/linkedin/callback
   ```

> If an account was connected before "Share on LinkedIn" was added,
> disconnect and reconnect it from the Dashboard so the new
> `w_member_social` scope is included in the access token.

---

## 3. Backend setup

```bash
cd server
cp .env.example .env
npm install
```

Fill in `server/.env` — see the comments in `.env.example` for what each
variable does. At minimum, for the app to start at all:

```env
JWT_SECRET=              # 32+ random chars — node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
MONGODB_URI=
ENCRYPTION_KEY=          # 64 hex chars (32 bytes) — node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
EMAIL_TOKEN_SECRET=      # 32+ random chars, separate from JWT_SECRET
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
LINKEDIN_REDIRECT_URI=http://localhost:5000/api/linkedin/callback
```

Startup validates these and refuses to boot with a clear message if any are
missing or left as placeholder values (`server/config/env.js`).

```bash
npm run dev     # nodemon, auto-restarts on changes
# or
npm start
npm test        # Jest — no live MongoDB required, models are mocked
```

The API runs at `http://localhost:5000`.

---

## 4. Frontend setup

In a second terminal:

```bash
cd client
cp .env.example .env   # defaults already point at http://localhost:5000/api
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

---

## 5. Try it out

1. Open `http://localhost:5173` → **Sign up** → create an account. A
   verification email is sent (or logged to the server console if
   `EMAIL_API_KEY` isn't set).
2. From the Dashboard, click **Connect LinkedIn** → log in → **Allow**.
3. Compose a post from **Compose**, save it as a draft, schedule it, or
   publish immediately.
4. Visit **Settings** to change your password, disconnect LinkedIn, or
   enable AI auto-post.

---

## How the LinkedIn OAuth flow works

```
[Dashboard] "Connect LinkedIn" click
      │  GET /api/linkedin/connect  (authenticated → LinkedIn auth URL + one-time state)
      ▼
Browser redirected to LinkedIn → user logs in & grants permission
      ▼
LinkedIn redirects to  GET /api/linkedin/callback?code=...&state=...
      │  server verifies state, exchanges code for tokens, fetches profile,
      │  saves the encrypted tokens + profile to the user's document
      ▼
Server redirects to  {CLIENT_URL}/dashboard?linkedin_success=1
```

The `state` parameter is a random, single-use value stored server-side and
tied to the logged-in user (CSRF protection; LinkedIn's redirect carries no
app session of its own). Access/refresh tokens are encrypted at rest
(AES-256-GCM, `server/utils/crypto.util.js`) and never leave the server —
the frontend never sees them.

Near-expiry access tokens are refreshed automatically before a publish
attempt (`services/linkedin.service.js refreshAccessToken`,
`services/post.service.js doPublish`); if refresh fails (or no refresh
token is available), the post is marked `failed` with a message prompting
reconnection.

---

## API endpoints

### Auth (`/api/auth`)

| Method | Endpoint                | Auth | Description                                  |
|--------|--------------------------|------|-----------------------------------------------|
| POST   | `/register`              | No   | Create an account, sends a verification email |
| POST   | `/login`                 | No   | Log in                                        |
| POST   | `/logout`                | No*  | Invalidates the current session server-side   |
| GET    | `/me`                    | Yes  | Get the current user                          |
| POST   | `/forgot-password`       | No   | Request a password reset email                |
| POST   | `/reset-password`        | No   | Reset password with an emailed token          |
| GET    | `/verify-email`          | No   | Consumes an emailed verification link         |
| POST   | `/resend-verification`   | Yes  | Resend the verification email                 |
| PATCH  | `/change-password`       | Yes  | Change password (requires current password)   |

\* `/logout` doesn't require a valid session — it invalidates one if present, clears the cookie either way.

### LinkedIn (`/api/linkedin`)

| Method | Endpoint       | Auth          | Description                        |
|--------|-----------------|---------------|-------------------------------------|
| GET    | `/connect`      | Yes           | Get the LinkedIn authorization URL |
| GET    | `/callback`     | No (LinkedIn) | OAuth callback, hit by LinkedIn    |
| POST   | `/disconnect`   | Yes           | Remove the stored LinkedIn connection |

### Posts (`/api/posts`) — all require auth

| Method | Endpoint            | Description                                            |
|--------|----------------------|------------------------------------------------------------|
| GET    | `/`                 | List the current user's posts                            |
| POST   | `/generate`         | AI-generate draft content from a prompt                  |
| POST   | `/publish`          | Publish a new post immediately                            |
| POST   | `/schedule`         | Create a new scheduled post                               |
| POST   | `/save-draft`       | Create a new draft (never contacts LinkedIn)               |
| GET    | `/:id`              | Get a single post                                          |
| PUT    | `/:id`               | Update content/image/schedule of a draft/scheduled/failed post |
| DELETE | `/:id`               | Delete a draft or failed post                              |
| POST   | `/:id/publish`      | Publish an existing draft/scheduled/failed post now         |
| POST   | `/:id/cancel`       | Scheduled → draft, clears the schedule                      |
| POST   | `/:id/approve`      | Approve an AI-drafted post pending review                    |
| POST   | `/:id/retry`        | Retry a failed post                                          |

### Automation (`/api/automation`) — all require auth

| Method | Endpoint     | Description                                  |
|--------|---------------|-----------------------------------------------|
| GET    | `/`          | Get the current user's automation config       |
| PUT    | `/settings`  | Update automation config (topics, frequency, posting window, etc.) |
| POST   | `/enable`    | Turn AI auto-post on                            |
| POST   | `/pause`     | Pause without turning off                       |
| POST   | `/resume`    | Resume from paused                              |
| POST   | `/disable`   | Turn AI auto-post off                           |
| GET    | `/queue`     | List the current AI-generated post queue        |

### Dev-only (`/api/dev`, never mounted when `NODE_ENV=production`)

| Method | Endpoint          | Description                                    |
|--------|---------------------|--------------------------------------------------|
| POST   | `/generate-now`   | Run one generate → dedupe → queue cycle immediately |
| POST   | `/publish-now`    | Publish the oldest queued AI post immediately        |

---

## Data model

`User` (`server/models/User.js`): auth fields (email, hashed password,
`token_version`, `email_verified` + verification/reset token hashes),
encrypted LinkedIn tokens + profile, and an embedded `automation` config.

`Post` (`server/models/Post.js`): content, optional image, status
(`draft`/`scheduled`/`publishing`/`published`/`failed`), `origin`
(`user`/`ai`), and `source_url` for AI-originated posts.

`OAuthState`: short-lived, single-use CSRF state during the OAuth
handshake.

`ContentHash`: `SHA256(url)` per user, used to deduplicate AI-generated
post candidates.

---

## AI auto-post pipeline

1. **Generate** — `services/ai.service.js` asks an LLM (Gemini, with Groq
   as a cooldown-aware fallback — see `services/aiGateway.service.js`) for
   a batch of recent, real news-based post drafts in one call.
2. **Dedupe** — `services/mongo.service.js` hashes each candidate's source
   URL; a duplicate for that user is skipped.
3. **Queue** — new candidates become ordinary `scheduled` posts
   (`origin='ai'`), spaced `PUBLISH_INTERVAL_MINUTES` apart.
4. **Publish** — the same cron scheduler that publishes user-scheduled
   posts (`services/scheduler.service.js`) publishes these; no separate
   publish path exists for AI posts.

`services/aiScheduler.service.js` runs every 5 minutes and triggers a new
generate cycle per opted-in user when their AI queue depth drops below
`QUEUE_THRESHOLD`. Set `AUTO_START=false` to disable this and use the dev
endpoints above instead.

---

## Security notes

- LinkedIn access/refresh tokens are encrypted at rest (AES-256-GCM).
- Passwords are hashed with bcrypt; password-reset and email-verification
  links use single-use, hashed, time-limited tokens — the raw token is
  only ever in the emailed link, never stored.
- Every session-issuing action (login, register) embeds a `token_version`
  in the JWT; logout, password change, and password reset all bump the
  stored version, invalidating previously-issued tokens server-side rather
  than relying on cookie deletion alone.
- CORS is a single allow-listed origin (`CLIENT_URL`); state-changing
  endpoints are JSON-only, which blocks classic HTML-form CSRF.
- Rate limiting is applied per-route (`server/middleware/rateLimit.middleware.js`):
  stricter on auth/email-sending endpoints, generous elsewhere.
- `server/.env.example` must only ever contain placeholder values — it is
  intentionally tracked in git (see `.gitignore`), while every real `.env`
  file is not.

---

## Testing & CI

```bash
cd server && npm test
```

Tests mock the `User` model rather than requiring a live MongoDB, so they
run anywhere. `.github/workflows/ci.yml` runs the server test suite and a
client production build on every push/PR to `main`.

---

## Deployment notes

- `GET /api/health` reports `200` only when MongoDB is actually connected
  (checks `mongoose.connection.readyState`) — point uptime monitors/load
  balancers at it.
- The server handles `SIGTERM`/`SIGINT` gracefully: stops accepting new
  connections, lets in-flight requests finish, then closes the MongoDB
  connection before exiting.
- Set `NODE_ENV=production` — this enables secure/`SameSite=None` cookies
  (required for a cross-site frontend/backend deployment) and unmounts the
  `/api/dev/*` routes entirely.

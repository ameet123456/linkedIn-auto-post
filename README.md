# LinkedConnect — Phase 1 + Phase 2

**Phase 1:** Sign up, log in, connect your LinkedIn account via OAuth 2.0, view your connected profile, disconnect/reconnect.

**Phase 2 — LinkedIn Publishing Studio:** Compose a post (text + one optional image), preview it, publish immediately or schedule it for later, and track all posts (published/scheduled/failed) with retry support.

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS + React Router + Axios
- **Backend:** Node.js + Express.js
- **Database:** MongoDB via Mongoose (migrated off SQLite — see
  `server/models/` and `server/database/db.js`)
- **Auth:** Email/password with bcrypt + JWT (httpOnly cookie), LinkedIn
  OAuth 2.0 (OpenID Connect)
- **Phase 2 additions:** `multer` (local image uploads), `node-cron`
  (every-minute scheduler)

```
linkedin-connect-app/
├── server/     # Express API (routes/controllers/services/middleware/database/config)
└── client/     # React (Vite) frontend
```

---

## 1. Prerequisites

- Node.js **22.5+**. Check with `node -v`.
- A MongoDB instance (local `mongod`, or a free hosted cluster like MongoDB
  Atlas) — set its connection string as `MONGODB_URI` in `server/.env`.
- A free LinkedIn Developer account to create an OAuth app.

---

## 2. Create a LinkedIn OAuth App

1. Go to https://www.linkedin.com/developers/apps and click **Create app**.
2. Fill in the required fields (app name, LinkedIn Page, logo, etc.).
3. Once created, open the **Products** tab and add:
   - **"Sign In with LinkedIn using OpenID Connect"** — grants `openid`,
     `profile`, `email` (used for login/connect in Phase 1).
   - **"Share on LinkedIn"** — grants `w_member_social`, required for Phase 2
     to actually publish/schedule posts on the member's behalf.
4. Open the **Auth** tab:
   - Copy the **Client ID** and **Client Secret**.
   - Under **Authorized redirect URLs for your app**, add:
     ```
     http://localhost:5000/api/linkedin/callback
     ```

> **If you already connected LinkedIn under Phase 1** before adding "Share
> on LinkedIn", you must **disconnect and reconnect** your LinkedIn account
> from the Dashboard so the new `w_member_social` scope is included in your
> access token — otherwise publishing will fail with a permissions error.

---

## 3. Backend Setup

```bash
cd server
cp .env.example .env
npm install
```

Edit `server/.env` and fill in:

```env
JWT_SECRET=some_long_random_string
LINKEDIN_CLIENT_ID=your_linkedin_client_id
LINKEDIN_CLIENT_SECRET=your_linkedin_client_secret
LINKEDIN_REDIRECT_URI=http://localhost:5000/api/linkedin/callback
```

Run it:

```bash
npm run dev     # with nodemon, auto-restarts on changes
# or
npm start
```

The API runs at `http://localhost:5000`. On first run it automatically
creates `server/database/app.db` and the required tables — no manual
migration step needed.

---

## 4. Frontend Setup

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

1. Open `http://localhost:5173` → **Sign up** → create an account.
2. You're redirected to the **Dashboard**.
3. Click **Connect LinkedIn** → log in to LinkedIn → **Allow**.
4. You're redirected back to the Dashboard, now showing your LinkedIn name,
   photo, and connection status as **Connected**.
5. Visit **Profile** to see the full connected LinkedIn profile.
6. Visit **Settings** (or the Dashboard) and click **Disconnect LinkedIn** to
   remove the connection — the button flips back to **Connect LinkedIn**, so
   you can reconnect at any time.

---

## How the LinkedIn OAuth flow works

```
[Dashboard] "Connect LinkedIn" click
      │  GET /api/linkedin/connect  (authenticated, returns LinkedIn auth URL + one-time state)
      ▼
Browser redirected to LinkedIn → user logs in & grants permission
      ▼
LinkedIn redirects to  GET /api/linkedin/callback?code=...&state=...
      │  server verifies state, exchanges code for access token,
      │  fetches profile from LinkedIn's OpenID userinfo endpoint,
      │  saves linkedin_id/name/email/picture/tokens to the user's row
      ▼
Server redirects browser to  http://localhost:5173/dashboard?linkedin_success=1
```

The `state` parameter is a random, single-use value stored server-side and
tied to the logged-in user, which prevents CSRF and lets the callback know
which app user to attach the LinkedIn profile to (LinkedIn's redirect
carries no app session/cookie of its own).

---

## API Endpoints

| Method | Endpoint                    | Auth required | Description                          |
|--------|------------------------------|---------------|---------------------------------------|
| POST   | `/api/auth/register`         | No            | Create an account                     |
| POST   | `/api/auth/login`             | No            | Log in                                |
| POST   | `/api/auth/logout`            | Yes           | Log out (clears cookie)               |
| GET    | `/api/auth/me`                | Yes           | Get current user                      |
| GET    | `/api/linkedin/connect`       | Yes           | Get LinkedIn authorization URL        |
| GET    | `/api/linkedin/callback`      | No (LinkedIn) | OAuth callback, hit by LinkedIn       |
| POST   | `/api/linkedin/disconnect`    | Yes           | Remove stored LinkedIn connection     |

---

## Database (Phase 1)

Single `User` collection (see `server/models/User.js`):

`id, name, email, password, linkedin_id, linkedin_name, linkedin_email,
linkedin_picture, access_token, refresh_token, token_expiry,
linkedin_connected, created_at`

(`linkedin_email`/`linkedin_picture` were added because LinkedIn's OpenID
userinfo response includes them — useful for showing a real profile card —
but the schema otherwise matches the Phase 1 spec.)

A small `OAuthState` collection (`server/models/OAuthState.js`) is also used
to hold short-lived, single-use CSRF state tokens during the OAuth
handshake — rows are deleted as soon as they're consumed.

---

## Notes on production hardening (not required for Phase 1, good to know)

- Access/refresh tokens are stored in plaintext in this Phase 1 build for
  simplicity — before going further, encrypt them at rest.
- Cookies are set with `secure: true` automatically once `NODE_ENV=production`
  — serve over HTTPS in production.
- LinkedIn access tokens are long-lived (~60 days) and the OpenID product
  does not issue refresh tokens by default; token refresh/re-auth handling
  can be added in a later phase.

---

# Phase 2 — LinkedIn Publishing Studio

## What's new

- **Compose** page: plain-text post editor, one optional image (JPG/PNG,
  ≤5MB), in-app preview, **Publish Now** or **Schedule**.
- **My Posts** page: every post you've created, filterable by status, with
  **View on LinkedIn** for published posts and **Retry** for failed ones.
- A **single publishing function** (`server/services/post.service.js` →
  `publishPost(postId)`) is called by both the "Publish Now" endpoint and
  the scheduler — publishing logic exists in exactly one place, as required.
- A `node-cron` job checks every minute for posts where
  `status = 'scheduled' AND scheduled_for <= now`, and publishes each one
  through that same function.

## LinkedIn API used

This build targets LinkedIn's **current** Posts API (the old `/v2/ugcPosts`
and `/v2/shares` endpoints are deprecated):

- `POST /rest/images?action=initializeUpload` + a binary `PUT` to the
  returned `uploadUrl` — registers and uploads an optional image.
- `POST /rest/posts` — creates the actual post (text, or text + image).

Both require the `w_member_social` scope and the **Share on LinkedIn**
product on your LinkedIn app (see the setup section above). Every `/rest/*`
call also requires a `Linkedin-Version: YYYYMM` header — configurable via
`LINKEDIN_API_VERSION` in `server/.env` (defaults to `202505`; bump it if
LinkedIn deprecates that version).

## New Database Collection: `Post`

```
id, user_id, linkedin_post_id, content, image_url, status,
scheduled_for, published_at, error_message, created_at, updated_at,
origin, source_url
```

`status` is one of: `draft`, `scheduled`, `publishing`, `published`,
`failed`. (`error_message` is one small addition beyond the original spec —
it's what lets the My Posts page show *why* a post failed, and is shown
only on failed posts.)

## New API Endpoints

| Method | Endpoint                 | Description                                    |
|--------|---------------------------|-------------------------------------------------|
| POST   | `/api/posts/publish`      | Publish a post to LinkedIn immediately          |
| POST   | `/api/posts/schedule`     | Save a post as `scheduled` for a future time    |
| GET    | `/api/posts`              | List the logged-in user's posts                 |
| POST   | `/api/posts/:id/retry`    | Re-attempt a `failed` post via the same publish function |

`publish` and `schedule` accept `multipart/form-data` with fields `content`,
optional `image` (file), and (for schedule) `scheduled_for` (ISO datetime).

## Validation & error handling

- Empty content is rejected (400).
- Only one image, JPG/JPEG/PNG only, size-limited (`MAX_IMAGE_SIZE_MB` in
  `.env`, default 5MB) — enforced both client-side (fast feedback) and
  server-side via `multer` (authoritative).
- Publishing/scheduling is blocked until LinkedIn is connected (400).
- Scheduled time must be in the future (400).
- Expired LinkedIn tokens, LinkedIn API failures (401/403/429/etc.), missing
  images on disk, and unexpected scheduler errors are all caught and turn
  the post into `failed` with a readable `error_message`, rather than
  crashing the request or the scheduler loop.

## Local image storage

Uploaded images are saved to `server/uploads/` and served statically at
`http://localhost:5000/uploads/<filename>`. This directory is gitignored;
only `.gitkeep` is tracked. Swapping this for Cloudinary/S3/etc. later only
means changing `middleware/upload.middleware.js` and how `image_url` is
built — nothing else in the app needs to change.

## Testing note

LinkedIn's publishing endpoints (`api.linkedin.com`) could not be exercised
against the *live* LinkedIn API from the sandbox this was built in (network
egress there is allowlisted to package registries only). Everything up to
and including the LinkedIn HTTP call was tested end-to-end — auth, uploads,
validation, DB writes, the scheduler firing on due posts, retry — using a
simulated LinkedIn connection. Once you add your real `LINKEDIN_CLIENT_ID` /
`LINKEDIN_CLIENT_SECRET` and run this locally (which has normal internet
access), the `publishToLinkedIn()` calls in
`server/services/linkedin.service.js` will reach the real API. If LinkedIn
has changed its API shape since this was written, that's the one file to
check first.

---

# Phase 2.5 — Professional Publishing Experience

Builds on Phase 2 without touching OAuth, `publishToLinkedIn()`, or the
scheduler's core loop. `postService.publishPost()` is still the *only*
function that ever talks to LinkedIn — every new action below (Publish Now
on an existing post, Retry) calls into it rather than duplicating logic.

## What's new

- **Draft system** — Save Draft, Edit Draft, Publish Draft, Schedule Draft,
  Delete Draft. A draft never contacts LinkedIn.
- **Edit scheduled posts** — the Compose page is reused for both create and
  edit (`/compose` vs `/compose/:id`); content, image, and schedule
  date/time are all editable, with an **Update Schedule** button.
- **Publish Now** on scheduled/draft/failed posts — `POST /api/posts/:id/publish`,
  reusing `publishPost()`.
- **Cancel Schedule** — moves a scheduled post back to `draft` and clears
  `scheduled_for`. Never deletes it.
- **Retry Failed** — unchanged endpoint, still calls `publishPost()`.
- **Richer Compose page** — color-coded character counter (green → amber →
  red), image thumbnail with Replace/Remove, and a live LinkedIn-style
  preview that updates as you type.
- **Richer post cards** — status-specific icon, actions, and timing label
  per status (draft/scheduled/published/failed), matching the spec's
  mockups.
- **My Posts upgrades** — a Drafts tab, live search over post content
  (including hashtags, since they're just text), status-appropriate sorting
  (scheduled → soonest first, drafts/failed → most recently touched,
  published → newest first), and empty states with an icon + a "create
  your first one" call to action.
- **Relative time** — via `date-fns` (`timeAgo`, `scheduleLabel` in
  `client/src/utils/time.js`): "2 minutes ago", "Publishes in 18 minutes",
  "Tomorrow 9:00 AM", falling back to an absolute date further out.
- **Toasts & confirmations** — a lightweight `ToastContext` for
  success/failure notifications, and a `ConfirmDialog` used before Publish,
  Publish Now, Delete, and Cancel Schedule.
- **Loading states** — every action button swaps its own label
  ("Publishing...", "Scheduling...", "Saving...", "Retrying...") and
  disables itself for the duration, so double-clicks can't fire the same
  action twice.

## New/changed database

No new tables. `draft` was already part of the `posts.status` CHECK
constraint from Phase 2, so no migration is needed — Phase 2.5 just starts
using it.

## New API Endpoints

| Method | Endpoint                  | Description                                                   |
|--------|----------------------------|----------------------------------------------------------------|
| GET    | `/api/posts/:id`          | Get a single post (for prefilling the edit Compose page)       |
| PUT    | `/api/posts/:id`          | Update content / image / schedule of a draft, scheduled, or failed post |
| DELETE | `/api/posts/:id`          | Delete a draft or failed post (blocked for published/publishing) |
| POST   | `/api/posts/save-draft`   | Create a new draft (local only, no LinkedIn call)               |
| POST   | `/api/posts/:id/publish`  | Publish an existing draft/scheduled/failed post now, via `publishPost()` |
| POST   | `/api/posts/:id/cancel`   | Scheduled → Draft. Clears `scheduled_for`, keeps the post       |
| POST   | `/api/posts/:id/retry`    | Unchanged from Phase 2 — retry a failed post via `publishPost()`|

One behavior worth knowing: editing the content/image of a `failed` post
(via `PUT /api/posts/:id`) automatically drops it back to `draft` and clears
its old error message — the idea being that once you've changed it, it's a
fresh attempt rather than the same failure. Adding a `scheduled_for` in that
same edit moves it straight to `scheduled` instead.

## Frontend structure added

```
components/ImageUploader.jsx    (rewritten: thumbnail + replace/remove, works for new & existing images)
components/ComposeEditor.jsx    (rewritten: color-coded character counter)
components/PostPreview.jsx      (extended: can preview an already-uploaded image too)
components/PostCard.jsx         (rewritten: per-status icon/actions/timing + confirm dialogs)
components/ConfirmDialog.jsx    (new)
context/ToastContext.jsx        (new)
utils/time.js                   (new: timeAgo / friendlyDateTime / scheduleLabel)
pages/Compose.jsx               (rewritten: dual create/edit mode via /compose and /compose/:id)
pages/MyPosts.jsx               (rewritten: Drafts tab, search, sorting, empty states)
```

No new pages were created for editing — per the spec, `/compose/:id` reuses
the same `Compose.jsx` as `/compose`.

---

# Phase 2.6 — AI Content Automation

Extends Phase 2.5 with fully automated, education-focused LinkedIn content
generation. Nothing about OAuth, `publishToLinkedIn()`, the scheduler's core
loop, or `postService.publishPost()` changes — AI-generated posts are just
ordinary rows in the existing `posts` table (`status='scheduled'` →
`published`/`failed`), so the exact same node-cron scheduler that already
publishes user-scheduled posts also publishes these, with no changes to
`services/scheduler.service.js` at all.

## How it works

1. **Generate** — `services/ai.service.js` makes exactly **one** Gemini API
   call (`generateContent`, with the `google_search` grounding tool
   enabled) asking for up to `GENERATE_COUNT` (default 15) recent,
   real, education-related news stories, each turned into a ready-to-post
   LinkedIn draft. No agents, no multi-step chains, no ranking — one
   prompt, one JSON array back.
2. **Dedupe** — for each candidate, `services/mongo.service.js` computes
   `SHA256(url)` and creates a `ContentHash` document (unique index on that
   hash). If the hash already exists, the candidate is skipped as a
   duplicate; otherwise it's recorded and treated as new.
3. **Queue (FIFO)** — `services/aiQueue.service.js` inserts each new
   candidate via the existing `postService.createPost()` as a `scheduled`
   post, owned by whichever user `AI_PUBLISHER_EMAIL` points at. Each new
   post's `scheduled_for` is set to `PUBLISH_INTERVAL_MINUTES` (default 45)
   after the previous AI post's slot, so they publish out in the exact
   order they were generated. Two new columns on `posts` — `origin`
   (`'user'` or `'ai'`) and `source_url` — tag these rows and link back to
   the source article; every pre-existing post keeps `origin='user'`
   automatically.
4. **Publish** — unchanged. The existing scheduler polls
   `status='scheduled' AND scheduled_for <= now` every minute and calls
   `publishPost()`, exactly as it already did for user-scheduled posts.

## Automation (production)

`services/aiScheduler.service.js` runs a separate, lightweight cron job
every 5 minutes: if the number of queued AI posts
(`origin='ai' AND status='scheduled'`) is below `QUEUE_THRESHOLD` (default
10), it triggers one generate → dedupe → queue cycle. This is intentionally
a second, small cron job — it only decides *when to generate*; it never
publishes anything itself.

## Development mode

Set `AUTO_START=false` to disable the automatic 5-minute check. Two
developer-only endpoints (same auth as the rest of the API; return 403 if
`NODE_ENV=production`) let you test immediately:

| Method | Endpoint                     | Description                                              |
|--------|-------------------------------|------------------------------------------------------------|
| POST   | `/api/dev/generate-now`       | Runs one generate → dedupe → queue cycle immediately        |
| POST   | `/api/dev/publish-now`        | Publishes the single oldest queued AI post right now, via the same `publishPost()` |

## New environment variables

See `server/.env.example` for the full list: `GEMINI_API_KEY`,
`GEMINI_MODEL`, `MONGODB_URI`, `MONGODB_DB_NAME`, `AI_PUBLISHER_EMAIL`,
`QUEUE_THRESHOLD`, `GENERATE_COUNT`, `PUBLISH_INTERVAL_MINUTES`,
`AUTO_START`.

`AI_PUBLISHER_EMAIL` must match a registered LinkedConnect user (sign up
normally, connect LinkedIn from the Dashboard as in Phase 1) — that user's
stored LinkedIn access token is what the automation publishes through.

## New database

No changes to the `User` schema. `Post` gains two fields —
`origin` and `source_url`:

```
origin TEXT NOT NULL DEFAULT 'user'   -- 'user' | 'ai'
source_url TEXT                        -- set only for origin='ai'
```

Duplicate detection uses its own `ContentHash` collection
(`server/models/ContentHash.js`) on the same MongoDB connection as
everything else in the app.

## Note on `imagePrompt`

Gemini's response includes an `imagePrompt` field per candidate, but no
image is actually generated from it — doing so would require a second AI
call, which the "exactly one Gemini API call" requirement rules out.
AI-published posts are text-only for now; `imagePrompt` is discarded.

## What was *not* touched

OAuth/LinkedIn connect-disconnect flow, `linkedin.service.js`,
`scheduler.service.js`'s core loop, `postService.publishPost()`,
retry logic, all Phase 1/2/2.5 routes and controllers, and the entire
`client/` app (no UI changes — this phase is backend automation only, per
the PRD's Definition of Done).

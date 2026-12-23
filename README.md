# CivicPulse

**Neighborhood issues in. Prioritized action out.**

CivicPulse is a mobile-first, low-bandwidth community issue triage hub built for **EvoHacks 2** (Nov 21–22, 2026). Residents flag a local problem in under 30 seconds with no account. AI (or a deterministic fallback) turns messy text into a clean headline, an urgency score, and a one-sentence reason. Duplicates merge into one ticket. Coordinators work a ranked board, and every fix is published in a public impact log with the note that proves it.

- **Live demo:** _add deployment URL before submission_
- **Repo:** this repository
- **Demo video:** _add 3-minute walkthrough link before submission_

## Why it exists

Low-connectivity neighborhoods report the same pothole, water outage, or blocked ramp many times. Paper forms and chat groups bury the signal, and residents never see whether anything happened. CivicPulse keeps the intake tiny, makes the prioritization transparent, and closes the loop in public.

## What judges can do

Public reporting, tracking, SMS, impact, and digest need no account. Coordinator actions are protected by a signed session.

**Coordinator sign-in:** open `/login` and use `coordinator` / `civicpulse` (or the values of `CIVICPULSE_AUTH_USER` / `CIVICPULSE_AUTH_PASSWORD`). You land on `/dashboard`, then open `/board` or `/activity`. Without a session, those pages redirect to the sign-in page, and ticket mutations or dispatch requests return `401`.

1. **Report** an issue from `/` — pick a category, zone, and landmark; type or dictate a 280-character description; optionally attach a photo that is compressed on-device to under 100 KB.
2. **Watch triage** — the ticket saves immediately, then AI (or rules) cleans the title, scores urgency, and merges duplicates into an existing open ticket with an incremented neighbor count.
3. **Text it in** at `/text` — no smartphone app and no data plan: type a plain message in the SMS simulator or simulate a WhatsApp/Twilio webhook and watch category, zone, and ticket ref get detected from the words alone.
4. **Track a ticket** at `/track` — enter a ref like `CP-2001` (or just `2001`) and see status, SLA clock, the promised follow-up date, prior fixes when the issue is a repeat, before/after photos, neighbor confirmations, and the full history; merged refs forward to the surviving ticket.
5. **Sign in and check the dashboard** at `/login` → `/dashboard` — welcome header with the signed-in identity, active/overdue/critical counts, resolution rate, a **shift briefing** with the next three moves, a seven-day submitted/resolved chart, the priority queue with SLA chips, zone workload bars, a **team load** card with per-member active/critical/fixed counts and unassigned work, a **follow-ups** card with overdue/today/upcoming promises, a **recurring issues** card that names active tickets on a spot already fixed in the last 60 days, recently fixed tickets, and quick links to every tool (the **Extend** chip renews the session).
6. **Work the board** at `/board` — tap the inline SVG zone map, filter by status, zone, category, overdue, due follow-ups, or search; sort by urgency × neighbors; claim, assign or reassign to anyone on the theme roster, promise a follow-up date, resolve with a required note and optional proof photo, or reopen; cards on a repeat issue carry a **Recurring** badge.
7. **Dispatch the fix** — open any active ticket’s **Dispatch packet** for a ready-to-send agency brief plus a three-bullet volunteer micro-brief (AI-written when a key exists, template otherwise).
8. **Talk back to neighbors** — post a **Public update** on any ticket, or override the AI priority with a written reason; both appear in the public ticket history.
9. **Check the map and data budget** — the live zone schematic renders in under 8 KB with no map tiles; **Lite mode** hides photos until tapped, and the footer reports the exact board payload.
10. **Export the queue** — **Export CSV** downloads every non-merged ticket as an injection-safe spreadsheet.
11. **Verify the outcome** at `/impact` — resolved tickets, response and resolution times, SLA performance, category coverage, and the public before/after proof. Every resolution has a shareable **Proof card** (1200×630 SVG).
12. **Read the week** at `/digest` — a public seven-day digest of new reports, closures, average time to fix, response-target attainment, busiest zone/category, repeat issues, and the oldest tickets still open.
13. **Check a neighborhood** at `/zones` — a report card per zone with its active queue, critical count, resolution rate, response record, category mix, and the latest fixes; every card opens a detail page and is linked from the impact log, the board map, and the footer.
14. **Try offline mode** — turn off the network and submit; the report is queued in `localStorage`, shown as “Saved offline,” and syncs automatically when the connection returns. After one online visit, the app shell itself reloads offline too.
15. **Switch workspaces** — use the **Demo / Live** control in the header (or the footer and dashboard card) to move between the seeded showcase and a clean live store. Reset sample data from the dashboard without touching live reports.

## Features

### Demo and live workspaces
- A signed cookie (`civicpulse_mode`) selects the workspace for every page and API request. The default is demo; set `CIVICPULSE_MODE=live` to change it for new visitors.
- **Demo** loads the seeded sample tickets; **Live** loads real submissions only. The stores are separate — `.data/reports.json` vs `.data/reports.live.json`, or the Supabase `workspace` column — so switching never mixes data.
- The dashboard mode card shows the active workspace, its store file, and the ticket count. **Reset sample data** (signed in, demo only) clears and reseeds the samples in one click; `POST /api/demo/reset` returns `401` without a session and `409` in live mode.
- Live mode never seeds. If the default demo credentials are still active, `/login` warns you to set `CIVICPULSE_AUTH_USER` / `CIVICPULSE_AUTH_PASSWORD`.
- Mode is a data-isolation switch, not an authorization boundary: coordinator actions still require the signed session in both modes.

### Frictionless intake
- Single-screen form, no account, five icon category cards, zone select with landmark hint.
- 280-character limit with live counter, browser voice-to-text, and example prompts.
- **Voice-first multilingual mode:** switch the field to Kiswahili and the mic requests `sw-KE` dictation. The original phrasing is stored and badged on the board, while AI/rules normalize the headline to English for coordinators.
- Photo picker with canvas compression (max 1280 px edge, target ≤100 KB, WebP with JPEG fallback). Photos are stripped from list payloads and served lazily from `/api/reports/[id]/photo`.
- localStorage offline queue (max 8, sequential flush, retriable vs rejected semantics) with visible pending/offline/synced states. Channel and language travel with queued reports.
- Reports are written to storage **before** triage runs, so a slow or missing AI can never lose a submission.
- **Per-network intake limit:** `POST /api/reports` and `POST /api/sms` allow 20 attempts per IP per ten minutes and then return `429` with a `Retry-After` header and a JSON hint. The guard is in-memory and per process, so it resets on restart and is best-effort behind a proxy (the proxy must forward `X-Forwarded-For`). The offline queue treats `429` as retriable, so a throttled replay stays saved instead of being discarded.

### Offline app shell
- A production-only service worker (`public/sw.js`) precaches `/`, the icon, and the manifest, then serves static `/_next/static/` chunks cache-first.
- Navigations are network-first: online users always get a fresh page, and offline users get the cached reporter shell for `/` and for deep links. API routes are never cached, so ticket data cannot go stale.
- Registration runs after page load and only when `NODE_ENV=production`; development and `npm run dev` are untouched. Bump `CACHE_VERSION` in `sw.js` when the shell changes, and the activate step removes older caches.
- Service worker + localStorage queue together mean the reporter form opens, fills, and saves without a connection; the queue flushes when the server returns.

### Text-in intake (SMS simulator + zero-app webhook)
- `/text` renders a phone-style composer: no app install, no data plan, one text box and a send button.
- Category and zone are inferred from the message text with theme-driven keywords, inflection-aware word boundaries (`flooded` → flood, `helmet` does not match `elm`), and length-weighted scoring; the composer shows the detected matches live.
- `POST /api/sms` submits the same validated report with `channel: "sms"`, so nothing downstream knows or cares where it came from.
- **Inbound bridge:** `POST /api/webhooks/inbound-message` accepts the JSON body (`{ text, from, channel }`) or Twilio/WhatsApp form fields (`Body`, `From`), routes the message, dedupes it, creates the ticket, and returns an auto-reply with the `CP-…` tracking code. Add `?format=twiml` (or `Accept: text/xml`) for TwiML. A resident can reply `TRACK CP-…` to get the current status.
- The reply echoes the ticket ref and the `TRACK CP-…` command, and the ticket carries SMS/WhatsApp and **Kiswahili · original** badges on the board, tracker, and impact log.
- **Localized receipts:** when the incoming text is detected as Kiswahili, the SMS/webhook auto-reply switches to Swahili (`imepokelewa`, `Fuatilia`, `Jibu TRACK …`), and `TRACK` replies follow the original ticket language.

### AI dispatch and escalation packets
- Every active ticket has a **Dispatch packet** action that produces two outputs from the ticket alone:
  - an agency/utility incident brief (priority, location, category, age, aggregated neighbors, channel, resident words, severity rationale, evidence, requested action), ready to paste into a municipal portal or email;
  - a three-bullet volunteer micro-brief sized for WhatsApp/Telegram: how many volunteers, what to bring, the safe action, and an urgency-specific safety line.
- Copy buttons on both blocks. The deterministic template ships instantly; if Gemini/OpenAI is configured, the model rewrites both outputs under a strict Zod schema and any failure keeps the template (`source: "rules"` is surfaced in the dialog).

### Community corroboration
- `/track` includes a one-tap **Neighbor check**: “Still happening” or “Looks fixed,” rate-limited per browser token (`localStorage`, no account).
- “Still happening” bumps the ticket’s freshness in board sorting; three distinct “Looks fixed” confirmations set `communityVerifiedAt` and flag the ticket for rapid closure with a timeline event.
- Counts are exposed publicly; raw verifier tokens are stripped from every `ReportView`. Resolved tickets show the proof instead of the buttons.

### Data budget and lite mode
- **Inline SVG zone schematic** on `/board` (under 8 KB of markup, no map tiles or external requests) shows active and critical counts per zone, pulses critical zones, and filters the board on tap or keyboard activation.
- **Lite mode** persists in `localStorage` and hides photo thumbnails behind a “tap to load” control, so a coordinator on 2G can work the queue without downloading images.
- A footer telemetry pill reports the actual JSON payload size of the current board plus the offline-ready state.

### Systemic pattern alerts
- `findPatterns()` groups active tickets by zone × category inside a rolling 48-hour window.
- Two or more matching tickets raise a **Systemic pattern detected** banner above the queue with the count, refs, highest urgency, and a category-specific recommendation (batch one drainage/lighting crew, coordinate a utility inspection, etc.).
- “Show these tickets” filters the board to the exact cluster, turning a list of duplicates into one dispatch decision.

### AI triage with an honest fallback
- Normalizes the title, assigns Critical / High / Medium / Low, writes a one-sentence rationale, and detects duplicates against open tickets in the same zone.
- Strict JSON output validated with Zod; 4-second timeout; any failure falls back to deterministic keyword rules and conservative lexical dedupe (Jaccard ≥ 0.55).
- The UI labels every ticket as “AI triaged” or “Rule-based triage,” including fallback warnings in the server log.
- Supported providers: Google Gemini (`gemini-2.5-flash` default) and OpenAI (`gpt-4o-mini` default). No key means rules-only, which is the default demo experience.

### Coordinator board
- Ranked by urgency weight × neighborhood weight (capped so one noisy cluster cannot dominate); “still happening” confirmations break ties toward fresher reports.
- Inline SVG zone map with active/critical counts and one-tap filtering, then status tabs, zone/category filters, search, and priority/newest sort.
- Claim → In Progress → Resolved, with a resolution note required to close, and reopen for regressions.
- **Assign / Reassign:** pick any name from the theme roster in a dialog. Assigning an open ticket moves it to in progress, records the first response, and writes an `assigned` event that is visible on the public timeline; the same assignee twice is rejected.
- **Public updates:** any card opens a dialog to post a 10–280 character update. It is timestamped in the ticket history, shown as “Latest update” on `/track`, and counts as a first response.
- **Follow-up promise:** schedule today or a later date from any active card. The card shows “Follow-up due today,” “in N days,” or “overdue by N days,” and the **follow-ups due** chip filters the board to promises that are due or late.
- **Recurring badge:** when a resolved ticket in the same zone and category was closed before this report (within 60 days), the card shows “Recurring · N earlier fixes,” so a repeat does not get dispatched as if it were new.
- **Human priority override:** choose a new urgency and write the reason. The triage rationale is replaced with the documented reason, an `urgency_changed` event records the old → new level, and the board re-ranks immediately.
- Resolving accepts an optional **after photo** that sits beside the original as before/after proof (served lazily via `?variant=after`).
- Dispatch packets and systemic-pattern alerts live on the same page, so the board ends in an action rather than a list.
- 15-second polling with a visibility check, manual refresh, a signed-in identity chip with sign-out, and a session countdown with one-tap **Extend**.
- **Mine filter:** one tap narrows the queue to open tickets assigned to the signed-in coordinator, with a live count on the chip.
- Photos, duplicate clusters, triage source, rationale, assignee, community chips, and resolution proof on each card.

### Team roster and workload
- The theme owns a `team` array of names and roles. Zod rejects duplicate names and seed tickets assigned to someone outside the roster, so a theme swap cannot silently leave orphaned work.
- The dashboard **Team load** card counts assigned active tickets, critical items, and resolved fixes per member, names the busiest coordinator, and surfaces unassigned work plus assignments made to names outside the roster.
- The board’s **Mine** chip and the roster assignment use the same display name as the signed-in coordinator, so a shift handoff is one dialog away.

### Follow-up promises
- Coordinators can schedule a **follow-up date** on any open or in-progress ticket, or clear it in the same dialog. Dates are UTC day keys, so a promise cannot drift across time zones, and past dates are rejected.
- The board and dashboard compare promises against today: overdue, due today, or upcoming. The **follow-ups due** chip narrows the queue to late and same-day promises, and the dashboard card lists the nearest four with an owner and zone.
- `follow_up_set` and `follow_up_cleared` events appear in the public timeline and the activity log, and resolving a ticket clears its promise automatically.
- The public tracker shows the promised date with resident-readable context (“late on its promise,” “due today,” “in 3 days”), and the read-aloud text includes it. Seeds can carry `followUpInDays` (including a negative value to demo an overdue promise).

### Recurring issues
- `findRecurrences` compares every open or in-progress ticket against resolved tickets in the same zone and category, looking back 60 days and only counting fixes closed **before** the new report arrived.
- The board card shows a **Recurring · N earlier fixes** chip; the dashboard lists the repeats (busiest first, then most recent) with the prior-fix count and how many days before this report the last fix landed.
- The public tracker opens with “This issue came back” and links every prior fix, so residents and crews see the same history instead of re-explaining it.
- The weekly digest counts repeat issues with the same rule, so a fix that did not hold shows up in the public numbers.

### Coordinator authentication and dashboard
- **Designed sign-in** at `/login`: split brand panel, password visibility toggle, inline error and busy states, safe `next` redirect, and a one-tap **Fill demo credentials** button when the demo account is active.
- Credentials come from `CIVICPULSE_AUTH_USER`, `CIVICPULSE_AUTH_PASSWORD`, and `CIVICPULSE_AUTH_NAME`. The repo falls back to a demo account (`coordinator` / `civicpulse`) and logs a production warning until a secret is set.
- Sessions are stateless **HMAC-SHA256** tokens in an **HttpOnly, SameSite=Lax** cookie (Secure in production) with an **8-hour** expiry, signed by `CIVICPULSE_SESSION_SECRET`. Password and username checks hash both sides and use `timingSafeEqual`.
- Five failed attempts per IP + username trigger a ten-minute in-memory lockout, and successful sign-in clears the counters.
- Cookie-only guardrails run server-side: `/board`, `/dashboard`, and `/activity` redirect to `/login?next=…`, while `PATCH /api/reports/[id]` and `POST /api/reports/[id]/dispatch` return `401`. Public intake, tracking, impact, digest, SMS, webhook, verification, photos, cards, and CSV stay open.
- **Session renewal:** any signed-in screen shows the remaining time and an **Extend** button that re-issues the token through `POST /api/auth/refresh` for another eight hours without a re-login.
- **Operations dashboard** at `/dashboard`: active/overdue/critical counts, resolution rate, neighbor and response-time chips, a **shift briefing** that names the next three moves (ready to close, critical and overdue, unassigned high-priority), a **last-7-days** submitted/resolved bar chart, a ranked priority queue with SLA status, zone workload bars, a **team load** card, a **follow-ups** card with overdue/today/upcoming promises, a **recurring issues** card that names active tickets repeating an earlier fix, recently fixed tickets with proof links, and quick actions for the board, digest, impact log, tracker, SMS simulator, activity log, and CSV export.

### Coordinator activity log
- `/activity` is a protected, read-only audit trail built from each ticket’s timeline: submissions, triage, duplicate merges, claims, assignments, follow-up scheduling and clearing, public updates, reopenings, resolutions, urgency overrides, and neighbor confirmations.
- Entries are grouped by **Today / Yesterday / date**, show the actor and note, and link straight to the public tracker.
- Filter chips (All / Intake / Responses / Resolutions / Priority / Neighbors) carry live counts, and search matches refs, titles, coordinators, notes, and event types.

### SLA and overdue signals
- Each urgency tier carries a first-response window from the theme (`responseMinutes`: 60 / 240 / 2880 / 10080).
- Every card shows a live SLA chip: “Due in 3h”, “Due soon”, “Overdue by 2d”, “Responded in 45 min”, or “Responded in … · late”.
- The header counts currently overdue open tickets, and one tap filters the board to just those — so the demo proves prioritization, not just sorting.
- The public tracker and impact log show the same clock, so residents see the promise and the outcome side by side.

### Public ticket tracker
- `/track` is a no-login lookup by ref (`CP-2001`, `2001`, or `#2001`); refs are normalized server-side.
- Shows status steps (Submitted → In progress → Resolved), urgency, neighbor count, zone/landmark, SLA status, the promised follow-up date, before/after photos, resolution note, community confirmations, and the full timeline.
- A promised follow-up is stated in plain language — “late on its promise,” “due today,” or “in 3 days” — and disappears once the ticket is resolved.
- Active repeats are called out: when an active ticket lands on a zone and category that was already fixed in the last 60 days, `/track` names the earlier fixes with dates and links so the root cause is visible, not just the symptom.
- Duplicate refs forward to the surviving ticket and list the merged refs, so an old SMS link still resolves to the real work item.
- **Duplicate-cluster transparency:** when copies were merged, the ticket shows how many were grouped, which channels they came from, the languages received, and when the copies arrived. Duplicate text stays private — only the shared status, timeline, and proof are public.

### Community Impact Log
- Public metrics: resolved, neighbors reporting, average first response, average time to fix, resolution rate.
- Category coverage bars plus open / in-progress / critical-open strip.
- Resolution feed with the original report next to the coordinator’s note, the proof photo, elapsed time, SLA result, and a link back to the ticket.
- Every resolved entry links to a **shareable proof card**: a 1200×630 SVG rendered from live data, with the headline, resolution note, neighbors, time-to-fix, zone, and the after photo embedded when one exists. It opens directly in a browser tab for screenshots or sharing.

### Public zone report cards
- `/zones` renders one public card per neighborhood: active and critical counts, resolution rate, neighbors reporting, response-target attainment, and time since last activity.
- `/zones/[zoneId]` is the detail page: active/critical/resolved metrics, average first response and time to fix, response-target coverage, the ranked open queue with live SLA chips, fixes with resolution notes and proof-card links, and a category mix with resolved share.
- Labels, hints, and zones come straight from `themeConfig.json`, so a theme swap produces a complete new set of public cards. Unknown zone ids return `404`.
- Entry points: the **Zone report cards** strip on `/impact`, the selected-zone **Public card** link under the board schematic, and the site footer.

### Weekly public digest
- `/digest` (also in the header) computes the last seven days from the same ticket store: new reports, neighbors, closures, resolution rate, average time to fix, critical-open count, and **response-target attainment** for the tickets closed in the window.
- Highlights the busiest zone and category, week-over-week volume trend, the fixes closed this week (with track and proof-card links), open **repeat issues**, and the oldest unresolved tickets.
- The digest is server-rendered on every request, so judges see it change after they claim, update, resolve, or submit a ticket.

### CSV export
- `GET /api/export` streams an RFC-4180 CSV of every non-merged ticket with status, urgency, labels, channel, language, timestamps, the promised follow-up date, resolution note, and community counts.
- Cells that begin with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with `'` so exported reports cannot execute spreadsheet formulas.
- The board toolbar includes a one-click **Export CSV** button for offline analysis.

### Accessibility
- Semantic landmarks, skip link, native radio inputs and native `<dialog>` (Esc/backdrop close, focus handling).
- WCAG AA+ contrast tokens, 48×48 px controls, status conveyed by icon + text (never color alone).
- Visible `:focus-visible` rings, `aria-live` queues and results, `aria-pressed` tabs, reduced-motion support.
- Read-aloud: per-card speech buttons plus a persisted “read aloud mode” that speaks new triage results.

## Tech stack

- **Next.js 16** App Router + Turbopack, **React 19**, **TypeScript 7**
- **Tailwind CSS 4** with CSS-variable theme tokens and dark mode
- **Zod 4** for report validation and strict theme/AI schemas
- **lucide-react** icons, **Vitest 5** tests
- Storage: atomic JSON file store by default; optional Supabase PostgREST adapter (plain `fetch`, no SDK)

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # 225 unit tests
npm run typecheck
npm run build && npm start
```

No environment variables are required. The **demo workspace** seeds eleven sample tickets into `.data/reports.json`; the **live workspace** writes real reports to `.data/reports.live.json` and starts empty. Switch modes with the Demo/Live control in the header, footer, or dashboard. The coordinator demo sign-in is `coordinator` / `civicpulse`; override it with the auth variables below before deploying.

To restore the sample set, use **Reset sample data** on the dashboard (or `POST /api/demo/reset` while signed in). Live reports are never touched. `CIVICPULSE_MODE=live` makes live the default for new visitors.

### Optional environment

Copy `.env.example` to `.env.local` and fill what you need:

| Variable | Purpose |
| --- | --- |
| `CIVICPULSE_AUTH_USER` | Coordinator username (default `coordinator`) |
| `CIVICPULSE_AUTH_PASSWORD` | Coordinator password (default `civicpulse`) |
| `CIVICPULSE_AUTH_NAME` | Display name recorded on ticket actions |
| `CIVICPULSE_SESSION_SECRET` | Signs the HttpOnly session cookie — set a long random value in production |
| `GEMINI_API_KEY` | Enables Gemini triage |
| `OPENAI_API_KEY` | Enables OpenAI triage |
| `AI_PROVIDER` | `auto` (default), `gemini`, `openai`, or `disabled` |
| `GEMINI_MODEL` / `OPENAI_MODEL` | Override the default model |
| `TRIAGE_TIMEOUT_MS` | AI budget in ms (default 4000, minimum 500) |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Switch persistence to Supabase |
| `CIVICPULSE_DATA_DIR` | Override the JSON data directory |
| `CIVICPULSE_MODE` | Default workspace when no mode cookie is set: `demo` (default) or `live` |

## Theme swap in under 30 minutes

Everything that is theme-specific lives in **`src/config/themeConfig.json`**:

- app name, tagline, hero copy, impact copy, locale
- zones and category taxonomy (labels, icons, descriptions, SMS routing keywords)
- team roster (names and roles) used for assignment and the dashboard workload card
- urgency labels, descriptions, response targets, and first-response minutes (SLA windows)
- deterministic keyword rules and duplicate threshold
- AI persona, normalization/urgency/dedupe guidance, candidate cap
- eleven seed tickets with realistic timelines (including a WhatsApp report, a Kiswahili original, and community confirmations) and optional `followUpInDays` promises on active seeds

Edit the file and restart. Zod validation (`src/lib/theme/schema.ts`) rejects duplicate ids or team names, unknown seed references or assignees, impossible timestamps, and incomplete resolved/in-progress seeds before the app boots. The client imports only a validated, seed-free slice (`src/lib/theme/client.ts`), so the taxonomy swap stays stateless and instant.

Suggested swap checklist:

1. Replace `app`, `zones`, `categories`, `team`, and `urgency` copy.
2. Update keyword lists for the new domain.
3. Replace `seed` tickets (refs like `CP-1234`, minutes-ago offsets, valid category/zone ids, assignees from the team roster, optional `followUpInDays` on active seeds only).
4. Update the AI persona and guides.
5. Run `npm test` (theme schema tests catch reference mistakes) and restart.

## Architecture

```
src/
  app/                     routes: reporter, login, dashboard, board, activity, impact, zones, digest, track, text, API, errors
  components/              header, auth, activity, reporter, board, track, sms, badges, service-worker registration
  config/themeConfig.json  the single theme source of truth
  hooks/                   online status, speech recognition, offline queue
  lib/
    api/                   JSON error mapping, no-store headers, intake rate limit and 429 helper
    audit/                 coordinator activity feed built from ticket timelines
    auth/                  signed sessions, env credentials, login rate limit, guards
    client/                compression, speech, queue, reporter id, verifier token
    dispatch/              deterministic packet + optional AI rewrite
    domain/                types, priority, validation, SLA, follow-up dates, time helpers
    export/                injection-safe CSV serialization
    insights/              weekly digest, zone report cards, team workload, follow-up queue, recurrence watchdog, systemic patterns, shift briefing, daily volume
    intake/                inbound message parsing, language hints, receipts, TwiML
    mode/                  demo/live workspace resolution, cookie, file names, labels
    reports/               mode-aware repository + service (track/act/verify) + seed + adapters
    share/                 shareable proof-card SVG
    theme/                 validated server theme and client-safe slice
    triage/                similarity, keyword routing inference, rules, prompt, LLM, runner
tests/                     Vitest suites for every core package
public/sw.js               production app-shell service worker (precache, offline navigation, static caching)
supabase/schema.sql        optional durable storage schema
```

Request flow: form → `POST /api/reports` → Zod validation → draft persisted → triage (AI with 4s budget, rules fallback) → mutex finalize (merge or update) → `ReportView` response without photo bytes.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Verify coordinator credentials, apply the rate limit, and set the signed HttpOnly session cookie |
| `POST` | `/api/auth/logout` | Clear the session cookie |
| `POST` | `/api/auth/refresh` | Re-issue the session cookie for another eight hours (`401` when absent) |
| `GET` | `/api/auth/session` | Current signed-in coordinator (`401` when absent) |
| `POST` | `/api/mode` | Set the workspace cookie (`demo` / `live`) and redirect back (`400` for an unknown mode) |
| `POST` | `/api/demo/reset` | **Coordinator session required.** Clear and reseed the demo store; `409` in live mode |
| `GET` | `/api/reports` | Visible, ranked tickets (`ReportView[]`, no photo bytes) |
| `POST` | `/api/reports` | Validate, save, triage, and optionally merge a report (`429` over the intake limit) |
| `PATCH` | `/api/reports/[id]` | **Coordinator session required.** Claim, assign to a roster member, schedule or clear a follow-up date, resolve with note + optional after photo, reopen, post a public update, or override urgency with a reason |
| `GET` | `/api/reports/[id]/photo` | Decoded attachment (`?variant=after` for proof) with immutable caching |
| `GET` | `/api/reports/[id]/card` | Shareable 1200×630 SVG resolution proof card (409 until resolved) |
| `GET` | `/api/export` | Injection-safe CSV of every non-merged ticket |
| `POST` | `/api/sms` | SMS-style text: infer category/zone, submit with `channel: "sms"`, return the ref (`429` over the intake limit) |
| `POST` | `/api/webhooks/inbound-message` | Twilio/WhatsApp/SMS gateway: parse, route, dedupe, submit, and auto-reply (`?format=twiml` for TwiML); `TRACK CP-…` returns status |
| `POST` | `/api/reports/[id]/verify` | One-tap neighbor confirmation (`still` / `fixed`) with a browser token; returns counts and the rapid-closure flag |
| `POST` | `/api/reports/[id]/dispatch` | **Coordinator session required.** Build the agency brief + volunteer micro-brief (AI with template fallback) |
| `GET` | `/api/impact` | Public impact statistics and resolved feed |
| `GET` | `/api/health` | Storage backend, AI configuration, server time |

## Data storage and deployment

- **Default:** two JSON files with snapshot + atomic rename writes, serialized in-process — `.data/reports.json` for the demo workspace and `.data/reports.live.json` for live reports. Live is created on the first real submission; it is never seeded. Transient Windows file locks are retried, and one failed write no longer blocks the queue — the next save retries the full snapshot.
- **Vercel:** the filesystem is ephemeral, so the JSON store uses `/tmp/civicpulse` (both workspace files). The demo reseeds on cold starts. For a durable submission, configure Supabase.
- **Supabase:** run `supabase/schema.sql`, then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The adapter uses PostgREST directly; every query is scoped by the `workspace` column (`demo` / `live`), service-role writes bypass RLS, and anonymous reads are allowed for the public log. For an existing table, re-run the `alter table … add column if not exists workspace` statement in the schema file.

Deploy with any Node host that supports Next.js, or `vercel`. Set the environment variables above in the host dashboard, then replace the demo URL at the top of this README.

## Tests

```bash
npm test
```

Covers theme validation, rule urgency and duplicate detection, lexical similarity, LLM parsing/timeouts/fallbacks, runner candidate scoping, service submit/merge/claim/resolve/reopen, public updates and urgency overrides with audit trails, ref normalization and merged-ticket tracking, after-photo persistence, neighbor verification counts/flags/idempotency, inbound gateway parsing and receipts/TwiML, English and Swahili receipts, language detection, dispatch packets (template and AI) and fallbacks, weekly digest windows and rankings, systemic pattern detection, CSV quoting and formula-injection defense, proof-card wrapping/escaping, SMS keyword routing (word boundaries and inflections), SLA state transitions, impact aggregation, priority sorting with freshness tiebreaks, report/action/verify validation, queue persistence and flush semantics, JSON repository round-trips and write-queue recovery after a failed persist, seed integrity, time formatting, the report view DTO, session token round-trips/tampering/expiry, safe post-login redirects, timing-safe credential checks, auth config overrides, login rate-limit locking/reset, intake rate-limit budgets, IP key resolution and 429 headers, activity feed filtering/counts/actor attribution, shift-briefing prioritization plus seven-day volume buckets, zone report counts/category mix/response-SLA attainment, digest response-target coverage, recurrence lookback/ordering/window rules, workspace mode normalization/cookie/redirect guards and per-mode file paths, roster assignment/reassignment transitions and guards, team workload counts, and merged-cluster summaries. The service worker is verified in a production browser run rather than in Vitest.

## Three-minute demo outline

1. **0:00–0:25 — Problem.** Residents report the same issue repeatedly; coordinators cannot rank or prove progress.
2. **0:25–1:15 — Intake.** Submit one report with a photo and voice/text. Show the saved-before-AI message and the normalized ticket.
3. **1:15–1:45 — Duplicates + fallback.** Submit a near-duplicate; show the neighbor count rise. Point out the “Rule-based triage” label: the demo works with no AI key.
4. **1:45–2:10 — No-app channel.** Send “water point at northgate is empty” in `/text`; then simulate a WhatsApp webhook and show the auto-reply with the ref. Switch the reporter to Kiswahili and dictate/type one line to show the original wording badge.
5. **2:10–2:35 — Coordinator access + triage board.** Open `/login`, tap **Fill demo credentials**, sign in, show the shift briefing and seven-day chart, then open the board. Point out the **Demo / Live** switch and the dashboard mode card, then use the demo board: zone schematic, the “Systemic pattern detected” banner, the **Recurring** chip on repeat tickets, and **Lite mode** with the payload pill. Show the overdue counter; post a **Public update**, override a priority with a reason, then **Assign** a ticket to a teammate, claim another, and tap the **mine** chip to narrow the queue. Open `/activity` to show the audited trail, resolve with a note and an after photo, and mention that a signed-out mutation returns `401`.
6. **2:35–2:50 — Dispatch + verification.** Open **Dispatch packet**, copy the agency brief and volunteer callout. On `/track`, show the latest update, tap **Looks fixed** twice from two profiles to show the confidence count and timeline.
7. **2:50–3:00 — Tracker, digest, impact, proof.** Paste the ref into `/track` and show status, SLA, and before/after; open **Proof card**, then `/zones` for a neighborhood report card, `/digest` for the week, and the public impact log entry. Flip to **Live** to show an empty workspace and back to **Demo** to reset the samples. Close on theme swap and accessibility (one JSON file, read-aloud, 48 px targets, offline queue and cached app shell).

## Pre-existing work disclosure

All application code in `src/` and `tests/` was written for CivicPulse during the hackathon. The following pre-existing open-source libraries are used:

| Library | Use |
| --- | --- |
| Next.js, React, React DOM | app framework and UI runtime |
| Tailwind CSS + `@tailwindcss/postcss` | styling and design tokens |
| Zod | input, theme, and AI-response validation |
| lucide-react | icons |
| TypeScript, Vitest | type checking and tests |

No UI templates, boilerplate generators, or paid services were used. The demo ships with seeded tickets authored for this project.

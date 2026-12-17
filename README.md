# Personal Hub

<p align="center">
  <img src="public/logo.png" alt="Personal Hub logo" width="96" height="96">
</p>

A **local-first** personal toolkit for learning and career work. Capture project questions, content ideas, weekly tasks, daily logs, and your job search — all stored in your browser. Nothing is sent to a server.

Installable as a Progressive Web App (PWA) and usable offline after the app shell has been cached.

**Live:** [hub.lakshaymahajan.com](https://hub.lakshaymahajan.com) · **Source:** [github.com/lakshay2425/personal-hub](https://github.com/lakshay2425/personal-hub)

## Features

| Tool | What it does |
|------|----------------|
| **Projects** | Inbox for questions; organize them into projects with titled answers. Sub-question hierarchy (up to 3 levels), drag-and-drop reorder, move between projects/inbox. Per-project **Features** tab to track product features by version (Idea / Planned / In Progress / Done / Dropped). JSON export/import. |
| **Content Ideas** | Capture ideas standalone or per-project; sub-ideas (up to 3 levels), status (Draft / Ready / Published), publish links, list/table/card views. Drag-and-drop, reparent, activity log. **Content Calendar** to schedule publish dates (month/week views). Included in Projects export. |
| **Planner** | Monday-based weekly task planner with Today / Backlog / Upcoming tabs. Sub-tasks (up to 3 levels), drag-and-drop reorder, edit/delete via overflow menu, read-only notes viewer, priority badges, and backlog with "Move to This Week". Parent tasks show sub-task progress; completing a leaf or sub-task auto-creates a Logger entry. JSON export/import from Planner settings; tasks are also included in Projects JSON export. |
| **Logger** | Timestamped daily entries — log multiple times per day. Dashboard view to filter and review entries by date. Future dates blocked on add/edit. JSON export/import. |
| **Job Search Tracker** | A local-first job outreach workspace for target companies, professional contacts, networking history, follow-ups, commitments, and applications. Includes company and lead management, touchpoints, talking points, shared actions, an outreach queue, templates, achievements, dashboard and weekly targets, and reviewed JSON backups. Install the separate Job Search PWA on Android to capture a shared company or social profile directly from the Android share sheet. |

### Job Search Tracker: purpose and workflow

The Job Search Tracker exists to make relationship-based job outreach
manageable: keep **the people and companies you are pursuing, your interaction
history, promises you have made, follow-ups to do, and applications** connected
in one place. It reduces reliance on memory and scattered notes while keeping
the user in control of outreach. It does not send messages or automatically
infer activity from social networks.

#### Companies and leads

- **Companies** are the organization records that leads and applications
  belong to. Keep a company name, sector, website, and notes, then review its
  LinkedIn company page and associated leads and applications from the company
  detail page. Company cards show the sector as a pill and provide direct
  website and LinkedIn links when present.
- **Leads** represent people you may contact. Every lead belongs to a company
  and can include a role, email, phone number, LinkedIn and X profile URLs,
  channel, status, notes, alumni marker, and follow-up settings. Lead lists
  support search, company and alumni filters, bulk entry, and views by lead or
  touchpoint.
- **Lead details** keep related information together in Information,
  Touchpoints, Talking points, and Actions tabs. Talking points are manually
  maintained conversation topics to review before outreach; they are not
  generated messages or interaction history.
- **Android share-sheet capture** exists to remove the friction of copying a
  profile or company URL, opening Job Search, navigating to a list, and
  starting a form. With the Job Search PWA installed on a supported Android
  browser, share a LinkedIn profile, X profile, LinkedIn company page, or
  company website to Personal Hub. The capture screen always lets the user
  choose **Add a company** or **Add a lead**. It uses shared title, text, and
  URL to suggest editable values; it never saves without confirmation.
  Company capture puts ordinary website URLs in the website field and
  LinkedIn company URLs in the dedicated LinkedIn field. Lead capture suggests
  a name and LinkedIn or X profile URL, then requires the user to select or add
  the associated company.
  Profile URL slugs and handles are only suggestions and may not identify a
  person's actual display name. iOS share-sheet integration is not supported
  by this web app. Install the separate Job Search icon from Job Search
  Settings or Chrome's install menu; the target is available only in browsers
  that support installed web-app share targets.

#### Outreach history and follow-through

- **Touchpoints** record messages and interactions that were drafted or
  occurred, including channel, type, status, response status, date, template,
  and context. They keep the communication history distinct from tasks and
  commitments.
- **Outreach** provides LinkedIn and X channel-focused views, quick
  touchpoint actions, bulk lead actions, and a queue for reviewing follow-ups.
  Follow-up dates are tracked in the app; the tracker does not deliver push
  reminders or send messages.
- **Snoozing and scheduling** let users postpone leads or set follow-up dates.
  Configurable lead statuses, touchpoint statuses and types, response
  statuses, follow-up delay defaults, and snooze presets support the user's
  workflow.
- **Actions** are commitments or work still to do, not messages. Create a
  shared task once and link it to one or more leads. Each task-to-lead link
  has its own status and optional due date, and can refer to the touchpoint
  where the commitment was made. Completing an action does not alter
  touchpoints or outreach scheduling.

#### Applications and reusable material

- **Applications** track roles, job links, portals, applied dates, and
  application status independently from networking activity.
- **Templates** store reusable drafts for cold email, LinkedIn messages, X
  DMs, and follow-ups. They support composing outreach but do not send it.
- **Achievements** store concise and detailed examples of work that can be
  reused when preparing applications or conversations.

#### Review, goals, and data portability

- **Dashboard** summarizes job-search activity, applications, touchpoints,
  and follow-ups. **Weekly targets** provide optional goals for applications,
  emails, LinkedIn messages, and LinkedIn connections.
- **Backup and import** provide JSON export and an additive review-before-
  applying import. The current backup format is v10: new records can be
  added, equivalent records skipped, and differences reviewed before changes
  are applied. Import does not silently replace existing records or import
  backup settings over local settings; supported older backups remain
  importable.
- **Job Search settings** include backup/import, list and follow-up
  configuration, weekly targets, snooze presets, and visibility preferences.

Shared across tools: light/dark theme (system default, persisted in localStorage), toast notifications, and responsive sidebar layout.

All feature data lives in **IndexedDB** (via [Dexie](https://dexie.org)). Three databases: projects, content ideas, planner tasks, and project features/versions share one; logger and job search each have their own. See [DATA.md](DATA.md) for schemas, migrations, and export formats.

## Routes

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/projects` | Project list + question inbox |
| `/projects/[projectId]` | Project detail — Questions, Content Ideas, and Features tabs |
| `/content-ideas` | Standalone content ideas (not tied to a project) |
| `/content-ideas/calendar` | Content calendar — schedule ideas by date (planning only, no auto-posting) |
| `/planner` | Weekly task planner — sub-tasks, drag reorder, backlog, Logger integration on complete |
| `/logger` | Log entries (chronological) |
| `/logger/dashboard` | Filter and review entries by date |
| `/job-search` | Dashboard — stats, recent activity, follow-ups |
| `/job-search/companies` | Company list |
| `/job-search/companies/[id]` | Company detail |
| `/job-search/leads` | Leads across channels — bulk add, alumni filter, touchpoint filters, social profile links, copy email, and company actions |
| `/job-search/share` | Android PWA share-target capture — choose Add a company or Add a lead, review editable prefilled details, and confirm |
| `/job-search/actions` | Shared commitments — one task can link to multiple leads, with status tracked separately for each |
| `/job-search/outreach` | LinkedIn and X outreach — channel-specific quick touchpoints, bulk lead actions, and follow-up queue |
| `/job-search/applications` | Applications |
| `/job-search/cold-emails` | Legacy redirect to Email touchpoints on the Leads page |
| `/job-search/templates` | Outreach message library (cold email, LinkedIn, X DM, follow-up) |
| `/job-search/achievements` | Reusable concise and detailed work examples |
| `/job-search/settings` | Job Search data backup and feature settings |

Legacy redirect: `/questions` → `/projects`.

## Tech stack

| Area | Details |
|------|---------|
| **Framework** | [Next.js 16](https://nextjs.org) (App Router) + [React 19](https://react.dev) |
| **Language** | TypeScript (strict) |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com) |
| **Local storage** | IndexedDB via [Dexie](https://dexie.org) |
| **Drag-and-drop** | [@dnd-kit](https://dndkit.com) |
| **Forms / validation** | [react-hook-form](https://react-hook-form.com) + [Zod](https://zod.dev) |
| **PWA / offline** | [Serwist](https://serwist.pages.dev) (`@serwist/turbopack`) |
| **Notifications** | [react-hot-toast](https://react-hot-toast.com) |
| **Git hooks** | [Husky](https://typicode.github.io/husky/) — lint and all feature tests on commit, build on push |
| **CI** | GitHub Actions — lint + build on PRs / pushes to `master` |
| **Containerization** | Multi-stage Dockerfile with Next.js `output: "standalone"` |

- **Runtime:** Node.js 24  
- **Package manager:** [pnpm](https://pnpm.io) 10.x  

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

> Service worker registration is disabled in development to avoid stale caches. Test install / offline behavior with a production build (`pnpm build` then `pnpm start`). HTTPS (or `localhost`) is required for PWA features.

## Available scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run all feature test suites |
| `pnpm run test:<feature>` | Run one feature suite, e.g. `pnpm run test:job-search` or `pnpm run test:questions` |

## Project structure

```
app/                       # App Router pages, layouts, PWA glue
├── page.tsx               # Landing
├── projects/              # Projects + inbox UI (content ideas per project)
├── content-ideas/         # Standalone content ideas + calendar
├── planner/               # Weekly task planner
├── logger/                # Daily logger + dashboard
├── job-search/            # Job search tracker routes
├── providers/             # Theme + Serwist providers
├── manifest.ts            # Web app manifest
├── robots.ts              # Crawler rules
├── sitemap.ts             # Public route sitemap
├── sw.ts                  # Service worker (runtime cache + offline fallback)
├── serwist/[path]/        # Serves /serwist/sw.js
└── ~offline/              # Offline navigation fallback
components/                # App shell, sidebar, shared UI (export/import buttons)
features/
├── questions/             # Projects / questions / answers (Dexie)
├── content-ideas/         # Content ideas UI + repo (shared question-hub-db)
├── planner/               # Weekly task planner — sub-tasks, reorder (shared question-hub-db)
├── project-features/      # Per-project features + versions (shared question-hub-db)
├── logger/                # Log entries (Dexie)
└── job-search/            # Companies, leads, touchpoints, talking points, actions, applications, templates, achievements, settings, and share capture (Dexie v18; backup v10)
lib/
├── site.ts                # Site name, description, keywords, URLs
└── export/                # Shared JSON download / validation helpers
public/
├── icons/                 # Install / maskable / Apple touch icons
├── llms.txt               # AI/crawler context (see /llms.txt in production)
├── logo.png               # App logo
└── opengraph-image.png    # Open Graph image
scripts/generate-icons.mjs # PWA icon generation
```

## Privacy & data

- Data never leaves the device for storage or sync.
- Confirmed Job Search records, including records created through share capture,
  are stored in the browser's local IndexedDB. Incoming share title, text, and
  URL are supplied in the Job Search launch request to prefill the form; the
  app does not save that payload to a server-side database. Hosting providers
  may retain request URLs in server logs according to their own configuration.
- Clearing site data / IndexedDB in the browser deletes your local records.
- There is no background sync or centralized database for Job Search data.
- The app's HTTP routes deliver pages and infrastructure; they do not sync
  local records to a centralized database.
- For IndexedDB schemas, field types, and export formats, see [DATA.md](DATA.md).
For the test suite, feature-specific commands, and documented coverage, see
[test-cases.md](test-cases.md).

## PWA overview

1. **HTTPS** — required for service workers (`localhost` is fine for local testing).
2. **Web app manifests** — [`app/manifest.ts`](app/manifest.ts) for the main app and [`public/job-search.webmanifest`](public/job-search.webmanifest) for the separate Job Search PWA. The Job Search manifest registers the Android share target for `/job-search/share`.
3. **Service worker** — Serwist builds and serves `/serwist/sw.js` from [`app/serwist/[path]/route.ts`](app/serwist/[path]/route.ts) + [`app/sw.ts`](app/sw.ts).

The service worker caches the app shell and static assets so the UI can load offline. It does **not** sync IndexedDB data anywhere.

### Offline behavior

- Visit key routes once while online so runtime caching can store them.
- After that, reloads and navigation between previously visited routes work offline.
- Uncached navigations fall back to [`app/~offline/page.tsx`](app/~offline/page.tsx).
- IndexedDB create / edit / delete continues to work offline once the JS shell is available.

### Architecture notes

**Runtime caching** (Serwist `defaultCache`) plus a small precache entry for `/~offline`, instead of full precaching of every hashed Next.js asset. Low install cost; routes become offline after first visit. A true cold start offline only guarantees the `/~offline` fallback.

**Per-build `randomUUID()`** for the offline fallback revision (instead of `git rev-parse HEAD`) so Docker Alpine builds do not need `git` installed. Each deploy still cache-busts that entry.

## Docker

```bash
docker build -t personal-hub .
docker run -p 3000:3000 personal-hub
```

The image includes a health check against `/api/health`. Serve behind HTTPS in production so install prompts and the service worker work on real devices.

## Contributing

Contributions are welcome — bug reports, docs, and pull requests. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, guidelines, and the PR process.

## License

This project is licensed under the [MIT License](LICENSE.txt).

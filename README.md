# Inkloom

[![CI](https://github.com/alisabondar/inkloom/actions/workflows/ci.yml/badge.svg)](https://github.com/alisabondar/inkloom/actions/workflows/ci.yml)

**[Live demo → inkloom.vercel.app](https://inkloom.vercel.app)**: choose **Try it as a guest** to make a template without signing up.

![Inkloom demo: an embroidery idea becomes four concepts, then a tunable template with DMC threads, size-based time, and a copyable plan](docs/demo.gif)

Inkloom is a template studio for artists. Describe an idea (or upload a reference photo), pick one of four AI color concepts, and Inkloom turns it into a working template: fine line art to draw over, a value study, a grid, a named paint palette, and a step-by-step plan for your medium. Everything after the concept is computed in the browser, so every slider redraws instantly without another AI call.

## Features

- **Create:** choose a medium (pencil, watercolor, acrylic, paint by number, embroidery, tattoo flash), describe the idea with one-tap detail chips, and get four concepts painted in the background. Or use your own photo as the concept.
- **Workspace (`/t/[id]`):**
  - **Starting points:** pick Simple, Balanced or Detailed. Each card shows a live preview of this template's line art at that level.
  - **Layers:** toggle line art, values, grid and the color reference.
  - **Fine-tune:** adjust line detail, shading tones, paint count and grid size.
  - **Shopping list:** embroidery colors are matched to the closest DMC floss numbers, and paints show the pigment code printed on the tube. Each color links to a Michaels search, and a dominant background is treated as fabric, not a thread to buy.
  - **Paint by number:** the picture is split into numbered areas that are big enough to paint, with fewer or more areas to choose from. The key gives each number a mix made from ten common tubes, and prints first in the pack.
  - **Plan:** read a generated project plan with materials, steps and a time estimate that scales with the finished size (hoop or canvas).
  - **Autosave:** every change is saved to the template as you go.
- **Export:** download a PNG of the visible layers, or print a pack with the template, palette sheet, value scale and plan. The template prints on one page, or at its real size across several sheets with marks for joining them.
- **Gallery and My projects:** browse public templates by medium and difficulty, and keep your own public or private.
- **Accounts:** Supabase Auth with email confirmation, password reset, profile and avatar, password change, JSON data export, and account deletion.
- **Guest demo:** visitors can try it without signing up. Each one gets a private temporary account, so guests never see each other's work. Guests can't publish to the gallery or change profile details, and they lose access to their work when they sign out.
- **Look:** paper, washi tape and hand-written notes, from the [Studio Table design system](#design-system).

## Privacy

The full [Privacy page](https://inkloom.vercel.app/privacy) and [Terms](https://inkloom.vercel.app/terms) are on the site. In short:

- **Private by default.** Other people can't open your templates or concepts unless you make a template public. Pictures sit in private storage and open through links that expire after an hour.
- **Photos are cleaned first.** The place, time and camera details saved inside a photo are removed before it's stored.
- **The AI sees only your idea and style.** Your name, email and photos are never sent to it.
- **No ads, analytics or tracking.** The only cookies keep you signed in and count a guest's hourly limit.
- **Your data is yours.** Export it or delete your account in Settings. Guest accounts and everything in them are deleted about 30 days after the last visit.
- **AI pictures are labeled** in the gallery, in My projects and on template pages.

Running your own copy? `node --env-file=.env.local scripts/clean-stored-photos.mjs` counts the photos stored before cleaning was added. Add `--apply` to clean them, which can't be undone.

## Design system

**[See it live → inkloom.vercel.app/studio](https://inkloom.vercel.app/studio)**

Every screen is made from Studio Table 1.1: 21 React components, and named values for color, type, spacing and shadow. Its page shows each component working, with when to use it, when not to, and how it behaves with a keyboard and a screen reader.

| In the code | Before | Now |
|---|---|---|
| Hard-coded colors | 87 | 0 |
| Fixed font sizes | 89 | 0 |
| One-off form controls | 16 | 0 |

The exceptions, such as artwork colors, are marked in the code with a reason. CI fails on any other hard-coded color, font size or form control, on text contrast below 4.5:1, on an accessibility violation on the public pages that need no saved data, and on a component without docs and a live demo. The [contributor guide](src/components/studio/README.md) and [changelog](src/components/studio/CHANGELOG.md) are with the code.

## How it works

```mermaid
flowchart LR
  idea[Idea + medium] --> action[Server Action<br/>validate, rate limit,<br/>insert 4 jobs]
  action --> jobs[Background jobs<br/>FLUX.2 klein → FLUX.1 schnell]
  jobs --> storage[(Supabase Storage<br/>+ generations table)]
  storage -->|polled via<br/>/api/generations/id| pick[Pick a concept]
  photo[Reference photo] --> storage
  pick --> worker[Web Worker<br/>image processing]
  worker --> sheet[Layers, palette, plan]
  sheet -->|debounced| save[(templates.settings)]
```

1. **Concepts are background jobs.** A Server Action checks the hourly limit, builds four prompt variations for the medium, inserts four `generations` rows and responds straight away. The jobs run after the response (Next.js `after()`). The concepts page polls a small status endpoint, so the user can leave and come back.
2. **Models fail over.** Pictures come from FLUX.2 klein on Cloudflare Workers AI. If it's busy, hangs for 10 seconds or errors, FLUX.1 schnell is asked instead, and both are tried again for up to a minute. A spent daily allowance fails at once, because the models share it.
3. **Templates are computed in the browser.** The chosen image is processed in a Web Worker (falling back to the main thread), and the newest request wins, so dragging a slider never queues stale work. All processing is pure, deterministic TypeScript in `src/lib/processing`:
   - **Line art:** Gaussian blur, then Sobel edges, then a percentile threshold. The threshold makes "detail" mean the same thing on low- and high-contrast images. Edges are then thinned to 1px centrelines with Zhang–Suen, and short specks are dropped. For real-size prints, those centrelines are traced into smooth vector paths, so lines stay sharp on a 36″ canvas.
   - **Values:** posterized greyscale with 2–9 evenly spaced tones.
   - **Palette:** seeded k-means++ over a pixel sample, with each color named after the nearest paint in Lab space (CIE76).
   - **Numbered areas (paint by number):** the picture is flattened with a Kuwahara filter and reduced to 6–24 colors, then areas too narrow for a brush or a number at the chosen canvas size join a neighbor. Borders are traced along pixel corners, so every outline is closed, and each number sits at its area's roomiest spot. Mixes are estimated with the Kubelka–Munk model.
   - **Threads and paints:** each color is matched to the nearest of about 270 DMC floss colors (also CIE76), and colors that land on the same thread or paint are merged so nothing is listed twice.
   - **Plan:** steps and time estimates built from the medium, the palette, the number of tones and how many distinct regions the image has. Each step is tagged as fixed, line or surface work, so its time grows with the finished size by 1, size or size^1.6.

## Engineering decisions

- **Row Level Security everywhere.** Pages and actions use a client scoped to the signed-in user, so Postgres enforces ownership. The service-role key is read in exactly one module (`src/lib/supabase/admin.ts`). It is used only for work a user's own client can't do: background jobs with no request attached, signing image URLs, username lookups, counting concepts across guest accounts for the hourly limit, and Auth admin calls (changing a password or email, deleting an account), always for the signed-in user.
- **Storage is fenced per user.** Bucket policies only allow writes inside a folder named with the user's id. Concept images are served through short-lived signed URLs.
- **The rate limit lives in the database.** It counts the user's generations from the last hour, so it holds across serverless instances without Redis. Reference photos make no AI call, so they don't count.
- **Photos are stored once.** An uploaded photo is named by its SHA-256 content hash, so uploading it again reuses the stored file.
- **Photos lose their hidden details.** Uploads are redrawn from their pixels with sharp, so anything not copied across is gone. A photo that can't be redrawn is refused, not stored as it was.
- **Sessions are refreshed before render.** `src/proxy.ts` refreshes an expiring access token before the page renders, so Server Components always see a valid session.
- **Guests are real, separate users.** The guest button creates an anonymous Supabase account, so the same Row Level Security that protects members keeps guests apart. The hourly allowance follows the browser as well as the account, so starting a new guest session doesn't reset it. Server Actions refuse publishing, account deletion, and email, password, profile and avatar changes for guests.
- **Old guests are deleted by their last visit, not their age.** Each visit renews a guest's 30-day sign-in, so once 30 days pass without one, nobody can open that work again. A daily job then deletes the files first and the account second, so a failure never leaves files with no owner. It checks each guest again just before deleting, and never touches members.
- **Local work without email loops.** `DEV_AUTH_BYPASS` signs every request in as a real, confirmed Supabase user, so Row Level Security still applies. It is ignored in production.

## Quality

- **Unit and component tests (Vitest, React Testing Library):** validation, every processing step, provider ordering and fallback, the rate limit, the plan builder, the create flow, the concepts page and the workspace.
- **End-to-end smoke tests (Playwright):** run against a production build with no backend, covering the home page, the signed-out create flow, protected routes and 404s.
- **CI (GitHub Actions):** lint, a check for hard-coded styling, type check, unit tests, then a production build with the end-to-end tests, an accessibility scan of the public pages, and a comparison of the public pages with approved screenshots, on every push and pull request. No secrets are needed. To approve a visual change, run the "Update screenshots" workflow on your branch, look at the images and commit them to `e2e/__screenshots__/`.
- **Lighthouse** (live site, December 2026; mobile is the lowest of three runs):

  | Home page | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | Desktop | 100 | 100 | 100 | 100 |
  | Mobile | 98 | 100 | 100 | 100 |

## Tech stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions, `after()`, `proxy.ts`)
- **UI:** React 19, CSS Modules, the Studio Table design system
- **Database, Auth, Storage:** Supabase, with Row Level Security on every table
- **AI image generation:** Cloudflare Workers AI (FLUX.2 klein, with FLUX.1 schnell as the fallback)
- **Image processing:** TypeScript in a Web Worker
- **Testing:** Vitest, React Testing Library, Playwright, GitHub Actions
- **Language:** TypeScript

## Running locally

```bash
git clone https://github.com/alisabondar/inkloom.git
cd inkloom
npm install
```

Create `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# AI concepts
CLOUDFLARE_ACCOUNT_ID=your-cloudflare-account-id
CLOUDFLARE_API_TOKEN=your-workers-ai-token
```

Optional:

```bash
GENERATE_RATE_LIMIT_PER_HOUR=10      # AI concepts per user per hour (each idea uses 4)
```

Local testing without signing in (ignored when `NODE_ENV=production`): every request is signed in as a confirmed dev account (`dev@inkloom.test`, created on first use).

```bash
DEV_AUTH_BYPASS=true
DEV_USER_EMAIL=dev@inkloom.test        # optional
DEV_USER_PASSWORD=choose-a-local-one   # optional
```

Optional guest demo (shows a **Try it as a guest** button on sign-in and create). First turn on **Allow anonymous sign-ins** in Supabase under **Authentication → Sign In / Providers**. Supabase limits anonymous sign-ins per IP address, and here they all come from your server, so raise that limit under **Authentication → Rate Limits** if you expect many guests.

```bash
GUEST_DEMO=true
GUEST_RATE_LIMIT_PER_HOUR=8            # AI concepts per guest visitor (each browser) per hour
GUEST_TOTAL_RATE_LIMIT_PER_HOUR=80     # AI concepts for all guests together per hour
CRON_SECRET=a-long-random-string       # lets Vercel run the daily guest cleanup
```

On Vercel, `vercel.json` calls `/api/cron/old-guests` once a day. It refuses to run until `CRON_SECRET` is set (16 or more letters and numbers, for example from `openssl rand -hex 32`), and a new value only takes effect on the next deployment. Elsewhere, call that address daily yourself with the header `Authorization: Bearer <CRON_SECRET>`.

If you ran an earlier version with a shared guest account, keep `DEMO_USER_EMAIL` set until you've deleted that account in Supabase: it signs out any sessions still open on it. `DEMO_USER_PASSWORD` is no longer used.

Then run `npm run dev` and open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev                  # dev server (Turbopack)
npm run build && npm start   # production build
npm run lint
npm run check:studio         # fails on hard-coded colors, font sizes or raw controls
npm run typecheck            # generates Next's route and image types, then tsc
npm test -- --run            # unit and component tests
npm run test:e2e             # builds, starts on :3100 and runs the Playwright tests (set E2E_PORT if 3100 is taken)
npm run test:coverage
node scripts/record-demo.mjs # records docs/demo.mp4 (see the script for Screen Studio mode)
```

`scripts/record-demo.mjs` clicks through the whole flow against the dev server. By default it records a headless take into `docs/demo.mp4`. With `--present`, it drives the real pointer for screen recorders such as Screen Studio. `--offline` uses a reference photo instead of AI concepts.

## Supabase setup

### New project

Run `supabase/migrations/0004_v3_schema.sql` in the SQL Editor. It creates:

- `profiles`: one per Auth user, created automatically by a trigger on sign-up
- `templates`: owned by a profile, with the workspace `settings` (jsonb) and `is_public`
- `generations`: background image jobs (`queued` → `running` → `succeeded` / `failed`)
- the private `avatars` and `templates` storage buckets, with policies that only let users write inside their own folder
- Row Level Security: owners have full access to their rows, and anyone can read public templates

In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your production URL) to the redirect URLs. Confirmation and reset emails work with Supabase's default templates. If you switch the templates to `{{ .TokenHash }}` links pointing at `/auth/callback?token_hash={{ .TokenHash }}&type=…`, the callback verifies those too.

### Upgrading a V1/V2 database

Apply in this order:

1. `supabase/migrations/0001_link_user_to_auth.sql`
2. `node --env-file=.env.local scripts/migrate-users-to-auth.mjs --dry-run`, then without `--dry-run`. This creates or links a Supabase Auth user for each legacy `user` row.
3. `supabase/migrations/0002_enable_rls.sql`
4. `supabase/migrations/0004_v3_schema.sql`. It copies legacy profiles and templates into the new tables and leaves the legacy tables in place, unused. V2 saved every template under a placeholder owner, so legacy templates go to the earliest-created account; set `legacy_owner_email` near the bottom of the file first to choose a different owner.

## Project structure

```
src/
  app/
    actions/           Server Actions (auth, profile, templates, generations, uploads)
    api/generations/   generation status endpoint, polled by the concepts page
    auth/callback/     email-link handler
    create/            medium → idea → concepts flow
    t/[id]/            workspace (processing runs in a Web Worker)
    gallery/ projects/ settings/ signin/ signup/ reset/
  components/studio/   design system
  components/site/     header, footer, template grid, forms
  lib/
    supabase/          session-bound server client, admin client (the only reader of the service-role key)
    ai/                providers, prompt builder, background jobs, rate limit
    processing/        deterministic image processing
    plan.ts            mediums and project plans
    validation.ts      Server Action input validators
  proxy.ts             refreshes expired sessions before pages render
e2e/                   Playwright smoke tests
scripts/               demo recorder, V2 user migration, stored photo cleanup
supabase/migrations/   schema and Row Level Security
docs/history/          design plans and audits from earlier versions
```

## Notes

- **AI images.** Concepts are generated by FLUX.2 klein (or FLUX.1 schnell when it's busy) through Cloudflare Workers AI. The live demo runs on my own free-tier keys with hourly limits, so it can say it's busy. To use Inkloom freely, run it locally with your own keys (see [Running locally](#running-locally)). Generated images can be imperfect; pick the concept that suits you or edit the idea.
- **Not affiliated.** Inkloom isn't affiliated with or endorsed by DMC or Michaels. DMC numbers are the closest match to an on-screen color, so check skeins against the real thing; pigment codes are the Color Index names printed on tubes. Shop links are ordinary searches.
- **Time estimates** are a planning aid, not a promise: everyone stitches and paints at their own pace.
- **The gallery is public.** Anything published there can be seen by anyone, and there is no moderation yet. Guests can't publish.

## License

[MIT](LICENSE)

## Roadmap

- SVG export
- Refining a chosen concept ("simpler", "more like this")
- Remixing gallery templates and a progress journal

# 🐻 BearParts

Part queue for an FRC machine shop. Designers drop DXFs in, machinists pull them up
on their phones at the mill.

**What it does**

- Upload a DXF → instant viewer + machining analysis (hole sizes, tap/clearance/bearing
  matches, max endmill for pockets, sharp-corner warnings, unit detection)
- Queue parts or assign them to a teammate; claim, start, finish from any device
- Live queue via Supabase Realtime; push notifications (new part, assigned to you, done)
- Cut list (scissors in the top bar, on every page): pick parts and quantities, then open them in BearTools' nesting
  tool to lay them out on a sheet for the laser or CNC
- Installable PWA — works on Chrome and iOS home screen
- `/inspect` — public, login-free DXF checker that never uploads anything

## Stack

Next.js (App Router) · Supabase (Postgres, Auth, Storage, Realtime) · shadcn/ui ·
custom SVG DXF viewer · web-push. Architecture notes live in `.claude/skills/`.

## Roles

| Role    | Can                                       |
| ------- | ----------------------------------------- |
| Pending | Check approval status and sign out        |
| Student | Add and edit parts, orders                |
| Lead    | Everything a student can + delete/archive |
| Admin   | Everything a lead can + change roles      |

New sign-ups start as **Pending**. In Settings → Users (`/users`), verify the
email and choose Student, Lead or Admin to grant access. Choose Pending to revoke
access. There must always be at least one admin.

Migration 0029 preserves existing roles. Apply it before deploying the app.
New team tables need the same restrictive approval policy. Run
`scripts/test-approval.sql` on a disposable migrated database to check the flow.

## Connected apps

People can sign in to Claude's connector for BearTools with their BearParts account.
Supabase gives such an app the person's full access, so migration 0031 closes every
table and file to it, except for asking who the person is. To turn it on, in this order:

1. Apply migration 0031 (`npx supabase db push`) and deploy this app.
2. Supabase Dashboard → Authentication → OAuth Server: enable it, set the
   authorization path to `/oauth/consent`, and allow dynamic client registration.
   The Site URL must be this site; it redirects that path to BearTools, whose page
   only approves Claude.

To let apps read a table later, change that table's restrictive policy on purpose, and
update `scripts/test-connected-apps.sql`, which checks that all of them are closed.

The cut list is kept in the browser, not the database. **Open in nesting tool** puts the
part ids and quantities in a link to `https://beartools.fly.dev/apps/nesting`. BearTools
then asks `/api/cut-list` for the names, materials and signed file links, using the
person's own sign-in. That half is in the BearTools repo, in `src/app/apps/nesting/`.

## Local dev

```bash
npm install
cp .env.example .env.local   # fill in values (see below)
npm run dev
```

- Supabase project: **BearParts** (`lrufhxysqcrmthqzyqwq`). Schema changes go in
  `supabase/migrations/` and apply with `npx supabase db push`.
- Tests: `npx vitest run` (DXF analysis engine).
- Sample parts to play with: `samples/*.dxf` (regenerate via `node scripts/generate-samples.mjs`).
- Dev sign-in without Google: `node scripts/create-test-users.mjs`, then POST
  `{email, password}` to `/api/dev-login` (disabled in production).

## One-time setup still needed

**Google OAuth** (the only manual step):

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → create
   OAuth client (Web application).
2. Authorized redirect URI: `https://lrufhxysqcrmthqzyqwq.supabase.co/auth/v1/callback`
3. [Supabase Dashboard → Auth → Providers → Google](https://supabase.com/dashboard/project/lrufhxysqcrmthqzyqwq/auth/providers)
   → enable, paste client ID + secret.
4. Supabase Dashboard → Auth → URL Configuration → add your prod URL
   (e.g. `https://bearparts.fly.dev`) to Redirect URLs.

## Deploy (Fly.io)

`fly.toml` + `Dockerfile` are ready. Using the
[Fly GitHub app](https://fly.io/docs/launch/continuous-deployment-with-github-actions/):
connect the repo, then set server secrets once:

```bash
fly secrets set SUPABASE_SERVICE_ROLE_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
```

Public keys (Supabase URL/anon, VAPID public) are baked in as build args in `fly.toml`.

## Hole standards

Classification table (`src/services/dxf/machining-standards.ts`): 10-32 tap/close/free,
1/4-20 tap/close/free, 1.125" + 0.875" bearing bores, 1/2" + 3/8" shaft clearance.
Match tolerance ±0.005". Add rows there to teach it new hardware.

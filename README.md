# Bright Onboarding HQ

The app that runs Bright Onboarding: leads, proposals, price book, client lockers, projects & logins, support promises, time, billing (including Billing with Ryan), templates and settings.

One codebase serves three versions:

| Version | Who | What they see |
|---|---|---|
| Desktop web app | Cedric | Everything, with the left-hand menu |
| Phone app | Cedric | Same app below 860 px wide: Today, Leads, Support, Files, Logins tabs and a quick-add button |
| Phone app | Ryan | Signs in as the partner: Home, his Deals, shared client Files, Billing with Cedric |

It's an installable web app (PWA). On iPhone, open it in Safari, tap Share › Add to Home Screen. On Android, Chrome offers Install app.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Where things stand

- **Data:** runs on sample data saved in the browser (`src/data/seed.ts`, `src/data/store.tsx`). Client names are real; amounts, dates and file sizes are placeholders. Settings › Data can export or reset it.
- **Sign-in:** a sample picker (Cedric or Ryan) until Supabase Auth is connected.
- **Files:** uploads work for the current session; they are stored for real once Supabase Storage is connected.

## Connecting Supabase (next step)

1. Move Supabase and Netlify to **cedric@brightonboarding.ca** (they're on the MindWave Gmail today).
2. Create a Supabase project and run `supabase/migrations/0001_init.sql`. It creates every table, a private `lockers` storage bucket (one folder per client), and row-level security:
   - `owner` (Cedric) can read and write everything.
   - `partner` (Ryan) can see only clients marked *shared with partner*, their files, his own deals, and the partner billing tables. He can't see invoices, expenses, prices or other clients.
3. Invite Cedric and Ryan in Supabase Auth and add a row for each to `profiles` (`role` = `owner` / `partner`).
4. Replace `load`/`save` in `src/data/store.tsx` with Supabase queries. Screens only use `db` and `update`, so no screen changes are needed.

## Deploy

Netlify: connect this repo; `netlify.toml` builds `dist/` and `public/_redirects` handles page routes.

## Rules baked in

- Passwords are never stored. Projects & logins only records which account to sign in with.
- Coral (Spark) marks clients only; mint is for marks and lines, never text.
- Billing with Ryan is only for who invoices whom on shared Bright Onboarding deals: profit = collected − costs, each owes the other half, one invoice settles both sides whenever it suits.

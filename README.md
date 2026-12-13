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

## How it's connected

- **Database:** Supabase project in the *Bright Onboarding HQ* organization (cedric@brightonboarding.ca). Every item is a row in `records` (collection + id + data). `supabase/migrations/0001_init.sql` is the exact schema that was applied.
- **Who sees what** is enforced by the database, not the app:
  - Cedric (`owner`) — everything.
  - Ryan (`partner`) — clients marked *Ryan can see this* and their files, his own deals, and the Billing with Cedric tables. No invoices, expenses, prices or other clients.
  - Anyone else who signs in sees nothing.
- **Sign-in:** a one-time code sent by email (works inside the home-screen app), no passwords. The Supabase "Magic Link" and "Confirm signup" email templates must include `{{ .Token }}`. Only emails in the `members` table get in. Add Ryan's email in Settings › Partner access.
- **Files:** uploaded to the private `lockers` storage bucket, one folder per client. Links to open them expire after 10 minutes.
- **Sample mode:** build with `VITE_LOCAL_ONLY=1` to run on sample data in the browser with no cloud (handy for demos).

## Deploy

Netlify: connect this repo; `netlify.toml` builds `dist/` and `public/_redirects` handles page routes.

## Rules baked in

- Passwords are never stored. Projects & logins only records which account to sign in with.
- Coral (Spark) marks clients only; mint is for marks and lines, never text.
- Billing with Ryan is only for who invoices whom on shared Bright Onboarding deals: profit = collected − costs, each owes the other half, one invoice settles both sides whenever it suits.

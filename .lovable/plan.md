
# Plan: Port UNISTAY to a Cloud-free Lovable project

Target Supabase: `https://lwvnfpvigmnuzmfyfkas.supabase.co` (anon key already provided).
Scope: schema + RLS + storage buckets only (no row data).

## 1. New project bootstrap (you do this once)

1. Create a new Lovable project. Do **not** enable Lovable Cloud.
2. Use the Supabase native integration in that new project and connect it to `lwvnfpvigmnuzmfyfkas`.
3. Drop in the ported source bundle I generate (step 4).

## 2. SQL to run in Supabase (single file)

I'll regenerate the consolidated export, this time stripped of any Lovable-Cloud-only assumptions:

- All 42 existing migrations in order
- `pgcrypto` extension
- 5 storage buckets via `INSERT ... ON CONFLICT DO NOTHING` on `storage.buckets` (`avatars`, `hostel-photos` public; `verifications`, `landlord-ids`, `hostel-media` private)
- Storage `objects` RLS policies for each bucket (owner-scoped for private, public read for public)
- `handle_new_user` trigger wired to `auth.users` — included as SQL you run in the Supabase SQL editor (works there because the editor runs as superuser)
- `enforce_review_on_approved_hostel`, `sync_hostels_public`, `sync_roommate_profile_card` triggers re-attached explicitly (the current DB shows them missing from `pg_trigger` — I'll add the `CREATE TRIGGER` statements so the new project is consistent)

You'll paste it into the Supabase SQL editor for `lwvnfpvigmnuzmfyfkas` and run once.

## 3. Code changes for the Cloud-free version

Files to rewrite in the port:

- `src/integrations/lovable/index.ts` → **delete**. Lovable AI Gateway and the `lovable.auth.signInWithOAuth` helper don't exist outside Lovable Cloud.
- `src/pages/Auth.tsx` → replace `lovable.auth.signInWithOAuth("google", ...)` with `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: \`${window.location.origin}/auth\` } })`. No other behavior changes.
- `.env` (in the new project) → set:
  ```
  VITE_SUPABASE_URL=https://lwvnfpvigmnuzmfyfkas.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=<the anon key you provided>
  VITE_SUPABASE_PROJECT_ID=lwvnfpvigmnuzmfyfkas
  ```
- `src/integrations/supabase/client.ts` and `types.ts` → in a Supabase-connected (non-Cloud) Lovable project these are auto-regenerated against the connected project, so no manual edits.
- Search for any remaining `@/integrations/lovable` imports and remove them. Current scan: only `Auth.tsx` uses it.
- Edge functions: none exist in `supabase/functions/` in this project, so nothing to port. If you later need server-side logic (e.g. the Google client secret), create standard Supabase Edge Functions in the new project.

## 4. Google OAuth setup (manual, one-time)

Standard Supabase Google auth needs you to:
1. Create OAuth credentials in Google Cloud Console.
2. In Supabase dashboard → Authentication → Providers → Google: paste client ID + secret and enable.
3. Add `https://lwvnfpvigmnuzmfyfkas.supabase.co/auth/v1/callback` as an authorized redirect URI in Google.

Without this, the Google button will return `provider is not enabled`.

## 5. Deliverables I'll produce in build mode

- `/mnt/documents/staymaseno_portable_export.sql` — consolidated SQL (supersedes the previous export; includes the missing trigger attachments and storage.objects policies).
- `/mnt/documents/PORTING_README.md` — step-by-step checklist (new project, connect Supabase, paste env, run SQL, enable Google).
- Patched `src/pages/Auth.tsx` content shown inline in the README so you can paste it into the new project after Supabase regenerates `client.ts`/`types.ts`.

## What's explicitly NOT in scope

- Row data migration (you chose schema-only).
- Disconnecting the current project from Lovable Cloud (not possible — the port runs in a brand-new Lovable project).
- Rewriting edge functions (none exist).
- Re-issuing Supabase API keys.

## Technical notes

- `handle_new_user` is defined as `SECURITY DEFINER` on `auth.users`. The Supabase SQL editor can create the trigger on `auth.users`; the migration tool in a connected project may refuse — that's why it lives in the SQL file you paste in the dashboard.
- All `public.*` tables in the export already include the required `GRANT` blocks from the current migrations.
- Storage RLS: current project relies mostly on default storage policies plus bucket public/private flags. I'll add explicit `storage.objects` policies in the export so private buckets (`verifications`, `landlord-ids`, `hostel-media`) only allow the owning user to read/write their own folder (`auth.uid()::text = (storage.foldername(name))[1]`), matching how `HostelPhoto.tsx` and the landlord onboarding code use these paths.

Approve and I'll generate the SQL file, the README, and the patched `Auth.tsx`.

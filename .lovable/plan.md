# Implementation plan

This is a large change (5 areas, schema migration, RLS, new pages, EXIF, maps, CSV). I'll build it in the order below and ship each area in its own commit so you can preview/revert.

## Decisions I'm making (tell me if you want different)

1. **Match threshold:** you wrote "75%" in section 1 but the current app already uses **70%**. I'll switch everything (UI gate, RLS, copy) to **75%**.
2. **`phone` column:** `roommate_profiles` already has a `whatsapp` column. I'll **add `phone`** (required, not null) and keep `whatsapp` as a separate field, exactly per your spec.
3. **Match storage:** I'll persist `roommate_matches` on profile save/update (recompute the row's matches against all active profiles for the same campus). Phone RLS reads from that table.
4. **Onboarding maps/EXIF:** `exifr` for EXIF GPS, **Leaflet + OpenStreetMap tiles** for the admin evidence map (no Google Maps key needed). If you want Google Static Maps later, that's a 1-line swap.
5. **Live-capture enforcement:** mobile uses `capture="environment"`; desktop falls back to the in-page MediaRecorder/`getUserMedia` camera that already exists in `LandlordDashboard`, plus the `lastModified < 60s` check you specified for any `<input>` path.
6. **Reports CSV:** generated client-side (no edge function needed).
7. **Emails on admin approve/reject:** I'll wire the actions and write a stub edge function `notify-landlord` — you'll need to confirm whether to use **Resend** (needs `RESEND_API_KEY`) or skip emails for v1.

## Order of work

### 1. Database migration (one migration, must be approved first)

- `roommate_profiles`: add `phone text` (nullable initially, backfilled from `whatsapp`, then set NOT NULL).
- `roommate_matches` table + GRANTs + RLS (each side can read their own match rows).
- Update `roommate_profile_cards` view/table + `sync_roommate_profile_card` trigger so `phone` is NOT exposed there.
- `profiles`: add `flagged`, `banned`, `onboarding_complete` (booleans, default false).
- `hostel_media` table + GRANTs + RLS (landlord owns rows for their hostels; admins read all; public reads media of approved hostels).
- New RPC `get_roommate_phone(_target_user_id uuid)` — security-definer, returns phone only if a stored `roommate_matches.match_score >= 75` exists between caller and target. Mirrors the existing `get_roommate_whatsapp` pattern (RLS-on-base-table approach in your spec doesn't compose with the public card view, so an RPC is the safer fit; behavior is identical for the user).
- New RPC `upsert_roommate_matches(_user_id uuid)` — recomputes all matches for one user against active profiles. Called from client after profile save.
- Storage: rename target to **`hostel-media`** bucket (keep existing `hostel-photos` for back-compat); add RLS so only the owning landlord + admins can write, public can read media tied to approved hostels.

### 2. Roommates page — 75% phone gate

- `MatchCard` shows the percentage badge (already does).
- Below 75%: blurred placeholder `+254 *** *** ***` with a tooltip "Match at 75%+ to reveal contact".
- At 75%+: two side-by-side buttons — **Call** (`tel:`) and **WhatsApp** (`wa.me`), lucide icons.
- Profile-save handler calls `upsert_roommate_matches` so the gate is based on persisted scores (not just client math).
- Add a required `phone` input to `RoommateForm`.

### 3. Landlord route guard + dashboard rebuild

- New `STUDENT_ONLY_ROUTES = ["/roommates", "/hostels/:id" (read), …]` guard inside `RequireAuth` (or a new `RoleGuard`) that redirects landlords back to `/landlord/dashboard`.
- `/landlord/dashboard` rebuilt with:
  - Sidebar: My Listings · Add New Listing · Profile · Notifications.
  - Header with name + Verified/Pending badge from `landlord_verifications.status`.
  - Stat cards: Total listings · Pending · Approved · Avg rating (from `hostel_reviews`).
  - Listings table with status chips.

### 4. Landlord onboarding wizard

Triggered when `profiles.onboarding_complete = false` AND no hostels exist. Full-screen modal blocking `/landlord/dashboard`.

- Step 1 — geolocation permission (block on denial).
- Step 2 — haversine check against the 3 campuses; if outside, set `profiles.flagged = true` and route to a "Pending Review" screen, block everything else.
- Step 3 — 3+ live photos, `capture="environment"`, `exifr` GPS verification within 500 m of granted location, plus the `lastModified < 60s` desktop fallback.
- Step 4 — optional walkthrough video (≤60 s, ≤50 MB).
- Step 5 — property details form (existing fields + Google Maps link + number of rooms).
- Step 6 — upload to `hostel-media`, insert `hostels` row with `approval_status = 'pending'` and any media rows; flip `onboarding_complete = true`; success screen.

### 5. Admin dashboard rebuild

`/admin/dashboard` with top-tabs:

- **Flagged Landlords** — table + Approve / Reject & Ban / View Evidence (modal with media + Leaflet pins).
- **Pending Hostels** — Approve / Reject (reason) / View Listing.
- **All Hostels** — filter chips + inline status change.
- **All Users** — role filter + Suspend (sets `banned`) / Delete.
- **Reports** — analytics cards + per-table CSV export (client-side blob download).

### 6. Packages

`bun add exifr leaflet react-leaflet @types/leaflet`.

## Things I'll NOT do unless you say so

- Send real emails (need to confirm Resend vs. skip; everything else works without it — admin actions still flip DB state).
- Remove the existing `whatsapp` field or the existing `get_roommate_whatsapp` RPC. Both will keep working; the new `phone` + Call CTA is additive.
- Touch the existing approved hostels' data.

## Open questions — please answer before I start

1. **Match threshold final answer: 75% (your spec) or keep 70%?** I'll use 75% unless you say otherwise.
2. **Emails on admin approve/reject — Resend now, or skip and just update DB state?**
3. **`phone` column on existing rows** — there are currently roommate profiles in the DB with no `phone`. Options: (a) backfill `phone = whatsapp` for existing rows then enforce NOT NULL, or (b) leave nullable and require it only on next save. I'll go with (a) unless you prefer (b).

Reply with answers to 1–3 (or "go with your defaults") and I'll start with the migration.

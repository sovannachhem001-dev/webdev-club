# WebDev Club

WebDev Club is a React and Vite website backed by Supabase.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using your Supabase project API settings.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev`.

## Test the Supabase API

Run the public API checks with:

```bash
npm run test:api
```

This verifies the configured Supabase connection, public members and storage
buckets, and that contact-message reads are protected by RLS.

To also test admin sign-in and admin-only data reads, set temporary
`TEST_ADMIN_EMAIL` and `TEST_ADMIN_PASSWORD` variables in `.env`, then run the
same command. Never commit real admin credentials.

## Deploying on Vercel

In the Vercel project, open **Settings → Environment Variables** and add:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use the values from the Supabase project API settings. Apply them to Production (and Preview/Development if needed), then redeploy the latest commit. Vite embeds these variables during the build, so changing them requires a new deployment.

`vercel.json` includes a single-page-app rewrite so direct navigation and refreshes on routes such as `/admin/gallery` resolve to the React app.

## Member profile photos

To enable member photo uploads, run `src/supabase/member-photos.sql` in the Supabase SQL Editor. This adds the `photo_path` column, creates the public `member-photos` bucket, and restricts uploads and deletions to admins. In **Admin → Members**, edit or add a member and choose a JPG, PNG, or WebP photo (up to 5 MB).

## Member generations

Run `src/supabase/member-generations.sql` in the Supabase SQL Editor to enable generation assignment and management for an existing project. It seeds Generations 2026 and 2027, sets 2027 as the default, and preserves valid generation years already assigned to members. Admins can add, rename, and set a default year from the main Admin Dashboard; the selected default is active on the public Members page. Empty non-default generations can be deleted, while generations with members cannot.

If the base generation setup is already applied, run `src/supabase/member-generation-settings.sql` in the Supabase SQL Editor to add the saved default, rename action, and updated delete permissions.

# PulseWorks deployment

The app uses Supabase Auth and Postgres. The Express API uses the Supabase
service-role key and must be deployed to a Node.js host; the React/Vite app is
static and must be deployed to a static host. Supabase does not run this
long-lived Express API or serve the Vite app.

## Supabase setup

1. Create a Supabase project.
2. Apply `database.sql` in the
   Supabase SQL Editor.
3. Copy the project URL, publishable/anon key, and service-role/secret key
   from the project API settings. Keep the service-role key private.
4. Configure the API host with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `FRONTEND_URL` (the deployed frontend origin), and `PORT` if required.
5. Configure the frontend build with `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` (the deployed API URL followed
   by `/api`).
6. Run `npm run seed:admin` from `backend` with `ADMIN_EMAIL`, `ADMIN_NAME`,
   and `ADMIN_PASSWORD` set to create the first administrator.

For example, deploy `backend` as a Node web service (`npm ci` / `npm start`)
and `frontend` as a static Vite site (`npm ci` / `npm run build`, output
directory `dist`). Set the frontend variables at build time and set the API's
`FRONTEND_URL` to the final frontend origin.

For local development, create `backend/.env` from `backend/.env.example` and
`frontend/.env` from `frontend/.env.example`. The root `.env.example` is for
the optional Docker Compose setup, which builds the frontend and API locally
while connecting to your Supabase project.

The schema is kept in the root `database.sql` file; there is no `supabase/` directory. To deploy, use Render for the Node API and Vercel for the Vite frontend. Render needs `SUPABASE_URL`, the private `SUPABASE_SERVICE_ROLE_KEY`, and the Vercel origin in `FRONTEND_URL`. Vercel needs `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` ending in `/api`.

## GitHub Actions

The workflow in `.github/workflows/deploy.yml` runs the backend Jest API tests
with coverage and builds the frontend on pushes and pull requests targeting
`main`. A successful push to `main` also deploys the frontend to Vercel and
triggers the Render API deploy hook. Either deployment is skipped with a
workflow notice until its required secrets are present.

Add these repository Actions secrets before enabling production deployments:

- `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` (the
  deployed Render API URL ending in `/api`)
- `RENDER_DEPLOY_HOOK_URL` (the deploy hook URL for the Render API service)

Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRONTEND_URL` in the
Render service's environment settings as described above. Configure the Vercel
project to use `frontend` as its root directory. If Render auto-deploys from
GitHub, disable it to avoid duplicate deployments; this workflow triggers the
deploy hook only after tests and the frontend build pass. The Jest coverage
report is available as the `backend-jest-coverage` workflow artifact.

To run backend tests locally, run `npm ci` and then `npm run test:coverage` from
`backend`. The API tests mock Supabase and do not require a live project.

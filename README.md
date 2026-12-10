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

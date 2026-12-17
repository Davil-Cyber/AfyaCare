# Afya Care

Afya Care is a patient-centred digital health management platform for medications, vital signs, symptoms, medical records, health goals, appointments, BMI, analytics, nearby facilities, and an educational AI assistant.

## Run locally

```bash
npm install
npm run dev
```

Without Supabase settings, the app runs in local demo mode and stores sample data in the browser. Demo mode is not suitable for real personal health information.

## Enable Supabase authentication and patient data

1. Create a Supabase project and configure email/password sign-in under **Authentication → Providers**.
2. Apply `supabase/migrations/20261217210000_patient_auth_and_records.sql` in the Supabase SQL Editor (or with the Supabase CLI).
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project API settings. Only use the project URL and publishable/anon key in the browser; never expose a service-role key.
4. Restart the Vite development server. New users can register, sign in, and request a password reset from the sign-in screen.
5. Deploy `supabase/functions/health-assistant` and set its `OPENAI_API_KEY`, optional `OPENAI_MODEL`/`OPENAI_API_URL`, and exact comma-separated `ALLOWED_ORIGINS` Supabase secrets.

The migration creates patient-scoped RLS, typed health tables, audit logs, authorized clinician access, realtime publication, and private medical storage. Read [backend architecture and security](docs/backend.md) for table relationships, policies, setup, backups, and the RLS test. Demo mode is not suitable for real personal health information.

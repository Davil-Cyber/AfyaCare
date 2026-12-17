# Backend architecture and security

## Tables and relationships

All application tables use UUID primary keys except the append-only audit log. Patient-owned tables reference `profiles.id`, whose primary key is also the Supabase Auth user ID.

| Table | Purpose and relationships |
|---|---|
| `profiles` | Patient, clinician, or admin identity; one-to-one with `auth.users`. Signup trigger creates a patient profile. |
| `authorized_patient_access` | Patient-to-clinician access grants, expiration, and revocation. A patient can grant access only to an account already provisioned with the clinician role. |
| `patient_records` | Canonical timestamped record envelope and JSON content used by the current UI. `record_type` constrains the domain category. Database trigger projects typed records into the normalized tables below. |
| `vital_signs` | Typed blood pressure, heart rate, temperature, SpO2, and weight values; one-to-one with a `patient_records` row. |
| `medications` | Typed medication name, dosage, frequency, schedule, dates, and status; one-to-one with a `patient_records` row. |
| `medication_logs` | Taken, missed, or skipped medication events; references both `medications` and the owning patient. |
| `symptoms` | Symptom, 1–10 severity, observation, trigger, and time; one-to-one with a `patient_records` row. |
| `appointments` | Scheduled clinician visits, status, location, and preparation questions; one-to-one with a `patient_records` row. |
| `consultations` | Consultation notes, clinician, appointment, occurrence, and follow-up; one-to-one with a `patient_records` row. |
| `medical_documents` | Private file metadata, owner, uploader, MIME type, size, category, and storage path. |
| `health_goals` | Goal, current/target values, target date, and status; one-to-one with a `patient_records` row. |
| `notifications` | Patient-scoped notifications and read state. |
| `audit_logs` | Append-only audit events for sensitive data changes. Logs record entity/action identifiers, not medical content. |

`patient_records.patient_id` is the canonical owner. The normalized child records repeat the patient ID for indexed RLS queries and reference their parent record. Deleting a canonical record cascades to its projection. Current CRUD flows insert through `patient_records`; database triggers create the normalized row in the same transaction. The app reads canonical records so older UI components remain compatible.

## Roles and access policies

- Every table holding patient data has RLS enabled. `anon` has no table grants. `authenticated` receives only the table/column grants required by the client, followed by RLS checks.
- New accounts always receive the `patient` role from a database trigger; client-supplied user metadata cannot assign roles. The client can update only `profiles.full_name`.
- A clinician role must be provisioned by a trusted operator after credential verification. A patient grants/revokes clinician access through `authorized_patient_access`; expired or revoked grants stop working immediately.
- `can_access_patient` permits the owning patient or a clinician with a current grant. This helper is `SECURITY DEFINER`, has an empty search path, and is used by row policies; it exposes no data itself.
- `admin` is not an RLS bypass. Admin accounts receive no cross-patient policies. Administrative database access must use a separately secured operator process, never a browser key.
- Patients can read and write their own records. Authorized clinicians can read and create records only for patients who granted access. Normalized projection tables are client read-only; triggers perform their writes.
- Patients can read/mark their own notifications. The audit table has read-only policies; its trigger is the only application write path.
- Storage buckets `medical-records` and `consultation-files` are private. Objects must be stored under the patient's UUID folder. Storage policies apply the same patient/authorized-clinician check. The application opens files only with a 60-second signed URL.

## Realtime

Patient record hooks subscribe to `patient_records` changes for the selected record category. The notifications hook subscribes to the signed-in patient's notification rows. Both channels are subject to database RLS; publication membership is added by the migration.

## Edge Function

`health-assistant` requires a valid user JWT (`verify_jwt = true`) and verifies the user again with Supabase Auth. It supports:

- `health_summary`: requires affirmative consent and sends the user's recent RLS-filtered records plus the prompt to the configured AI provider. The response is constrained to educational summaries, not diagnoses or prescriptions.
- `generate_report`: returns the authenticated user's own records.
- `process_notification`: creates a notification for the authenticated patient.

The function uses the public/anon Supabase key with the caller's bearer token, so database RLS remains active. It never uses a service-role key. Configure `OPENAI_API_KEY`, optional `OPENAI_MODEL` and `OPENAI_API_URL`, and a comma-separated exact `ALLOWED_ORIGINS` list with Supabase function secrets. AI processing sends health data to the configured provider only after explicit user consent.

## Setup and operations

1. Apply `supabase/migrations/20261217210000_patient_auth_and_records.sql` to a Supabase project.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`; these are browser-safe public credentials. Never put a service-role key or AI key in a `VITE_` variable.
3. Configure Auth email confirmation, password policy (minimum 8 characters), redirect URLs, and MFA for clinician/operator accounts in Supabase.
4. Deploy `health-assistant` and configure the secrets listed above. Include the app's exact production and development origins in `ALLOWED_ORIGINS`.
5. Enable and periodically test Supabase backups/PITR for the project plan. Supabase supplies transport TLS and managed at-rest encryption; this application does not implement field-level encryption.
6. Run `supabase test db` to execute `supabase/tests/rls.sql` against a local Supabase database. The test verifies owner-only patient reads, rejected cross-patient writes, and granted-vs-unassigned clinician access.

The SQL and UI implementation are not a compliance certification. Production use requires a configured project, tested backups, an operational access-review process, clinician identity verification, legal review, and jurisdiction-specific privacy/security assessment. Do not enter real health information while the app is in local demo mode.

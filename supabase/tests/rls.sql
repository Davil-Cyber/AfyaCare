begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(5);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-patient-a@example.test', '', now(), '{"full_name":"RLS Patient A"}', now(), now()),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-patient-b@example.test', '', now(), '{"full_name":"RLS Patient B"}', now(), now()),
  ('00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'rls-clinician@example.test', '', now(), '{"full_name":"RLS Clinician"}', now(), now())
on conflict (id) do nothing;

update public.profiles
set role = 'clinician'
where id = '00000000-0000-4000-8000-000000000003';

insert into public.patient_records (patient_id, created_by, record_type, content)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'other', '{"label":"patient-a"}'),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'other', '{"label":"patient-b"}');

insert into public.authorized_patient_access (patient_id, clinician_id, granted_by)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select is(
  (select count(*) from public.patient_records)::integer,
  1,
  'patient can read only their own rows'
);
select is(
  (select count(*) from public.patient_records where patient_id = '00000000-0000-4000-8000-000000000002')::integer,
  0,
  'patient cannot read another patient row'
);
select throws_ok(
  $$insert into public.patient_records (patient_id, created_by, record_type, content)
    values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'other', '{"label":"cross-patient"}')$$,
  '42501',
  null,
  'patient cannot insert a row for another patient'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
select is(
  (select count(*) from public.patient_records)::integer,
  1,
  'clinician can read records for a patient who granted access'
);
select is(
  (select count(*) from public.patient_records where patient_id = '00000000-0000-4000-8000-000000000002')::integer,
  0,
  'clinician cannot read records for an unassigned patient'
);

select * from finish();
rollback;

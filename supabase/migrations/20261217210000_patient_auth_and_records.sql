create type public.profile_role as enum ('patient', 'clinician', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.profile_role not null default 'patient',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.create_patient_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'patient');
  return new;
end;
$$;

create trigger on_auth_user_created_create_patient_profile
  after insert on auth.users
  for each row execute procedure public.create_patient_profile();

create table public.authorized_patient_access (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  clinician_id uuid not null references public.profiles (id) on delete cascade,
  granted_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  constraint authorized_patient_access_distinct_users check (patient_id <> clinician_id)
);

create unique index authorized_patient_access_active_idx
  on public.authorized_patient_access (patient_id, clinician_id)
  where revoked_at is null;
create index authorized_patient_access_clinician_idx
  on public.authorized_patient_access (clinician_id, patient_id)
  where revoked_at is null;

create function public.is_healthcare_professional()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'clinician'
  );
$$;

create function public.is_clinician(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target_user_id and p.role = 'clinician'
  );
$$;

create function public.can_access_patient(target_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_patient_id = (select auth.uid())
    or (
      public.is_healthcare_professional()
      and exists (
        select 1 from public.authorized_patient_access a
        where a.patient_id = target_patient_id
          and a.clinician_id = (select auth.uid())
          and a.revoked_at is null
          and (a.expires_at is null or a.expires_at > now())
      )
    );
$$;

create function public.can_access_patient_folder(folder_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_patient_id uuid;
begin
  target_patient_id := folder_name::uuid;
  return public.can_access_patient(target_patient_id);
exception
  when invalid_text_representation then return false;
end;
$$;

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table public.patient_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id),
  record_type text not null check (record_type in (
    'medication', 'vital', 'symptom', 'goal', 'appointment',
    'consultation', 'medical_document', 'other'
  )),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index patient_records_owner_type_created_idx
  on public.patient_records (patient_id, record_type, created_at desc);

create table public.vital_signs (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  systolic integer check (systolic between 50 and 300),
  diastolic integer check (diastolic between 20 and 200),
  heart_rate integer check (heart_rate between 20 and 300),
  temperature_c numeric(4, 1) check (temperature_c between 25 and 50),
  spo2_percent numeric(5, 2) check (spo2_percent between 0 and 100),
  weight_kg numeric(6, 2) check (weight_kg between 0 and 1000),
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint vital_signs_has_measurement check (
    systolic is not null or diastolic is not null or heart_rate is not null
    or temperature_c is not null or spo2_percent is not null or weight_kg is not null
  ),
  constraint vital_signs_blood_pressure_pair check ((systolic is null) = (diastolic is null))
);
create index vital_signs_patient_measured_idx on public.vital_signs (patient_id, measured_at desc);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  dosage text not null default '',
  frequency text not null default '',
  schedule_times text[] not null default '{}',
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'discontinued')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint medication_end_after_start check (end_date is null or start_date is null or end_date >= start_date)
);
create index medications_patient_status_idx on public.medications (patient_id, status);

create table public.medication_logs (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('taken', 'missed', 'skipped')),
  recorded_at timestamptz not null default now(),
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index medication_logs_patient_recorded_idx on public.medication_logs (patient_id, recorded_at desc);
create index medication_logs_medication_recorded_idx on public.medication_logs (medication_id, recorded_at desc);

create table public.symptoms (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  severity smallint not null check (severity between 1 and 10),
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 0),
  observations text not null default '',
  possible_triggers text[] not null default '{}',
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index symptoms_patient_observed_idx on public.symptoms (patient_id, observed_at desc);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  clinician_id uuid references public.profiles (id) on delete set null,
  clinician_name text not null default '',
  specialty text not null default '',
  scheduled_at timestamptz not null,
  location text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  preparation_questions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index appointments_patient_scheduled_idx on public.appointments (patient_id, scheduled_at desc);
create index appointments_clinician_scheduled_idx on public.appointments (clinician_id, scheduled_at desc);

create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  clinician_id uuid references public.profiles (id) on delete set null,
  appointment_id uuid references public.appointments (id) on delete set null,
  clinician_name text not null default '',
  notes text not null default '',
  follow_up_at timestamptz,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index consultations_patient_occurred_idx on public.consultations (patient_id, occurred_at desc);

create table public.medical_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  uploaded_by uuid not null default auth.uid() references public.profiles (id),
  object_path text not null unique,
  title text not null check (length(title) between 1 and 255),
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes bigint check (file_size_bytes between 1 and 10485760),
  category text not null default 'other' check (category in (
    'laboratory', 'prescription', 'certificate', 'consultation', 'imaging', 'other'
  )),
  created_at timestamptz not null default now(),
  constraint medical_document_path_belongs_to_patient check (
    (storage.foldername(object_path))[1] = patient_id::text
  )
);
create index medical_documents_patient_created_idx on public.medical_documents (patient_id, created_at desc);

create table public.health_goals (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null unique references public.patient_records (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  target_value numeric(12, 3),
  current_value numeric(12, 3) not null default 0,
  target_unit text not null default '',
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'paused', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_goals_patient_status_idx on public.health_goals (patient_id, status, target_date);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  body text not null default '' check (length(body) <= 2000),
  category text not null default 'general' check (category in ('general', 'medication', 'appointment', 'health_alert')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_patient_unread_idx on public.notifications (patient_id, created_at desc) where read_at is null;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  entity text not null,
  entity_id text not null,
  occurred_at timestamptz not null default now()
);
create index audit_logs_patient_occurred_idx on public.audit_logs (patient_id, occurred_at desc);

create function public.project_patient_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  record_content jsonb := new.content;
  scheduled_time timestamptz;
  severity_value smallint;
begin
  if tg_op = 'UPDATE' then
    delete from public.vital_signs where record_id = new.id;
    delete from public.medications where record_id = new.id;
    delete from public.symptoms where record_id = new.id;
    delete from public.appointments where record_id = new.id;
    delete from public.consultations where record_id = new.id;
    delete from public.health_goals where record_id = new.id;
  end if;
  if new.record_type = 'vital' then
    insert into public.vital_signs (
      record_id, patient_id, systolic, diastolic, heart_rate,
      temperature_c, spo2_percent, weight_kg, measured_at
    ) values (
      new.id, new.patient_id,
      nullif(record_content ->> 'systolic', '')::integer,
      nullif(record_content ->> 'diastolic', '')::integer,
      nullif(record_content ->> 'heart', '')::integer,
      nullif(record_content ->> 'temperature', '')::numeric,
      nullif(record_content ->> 'oxygen', '')::numeric,
      nullif(record_content ->> 'weight_kg', '')::numeric,
      coalesce(nullif(record_content ->> 'recorded_at', '')::timestamptz, new.created_at)
    );
  elsif new.record_type = 'medication' then
    insert into public.medications (
      record_id, patient_id, name, dosage, frequency, schedule_times, status, start_date, end_date
    ) values (
      new.id, new.patient_id,
      coalesce(nullif(record_content ->> 'name', ''), 'Medication'),
      coalesce(record_content ->> 'dose', ''),
      coalesce(record_content ->> 'schedule', ''),
      string_to_array(coalesce(record_content ->> 'time', ''), ' · '),
      coalesce(nullif(lower(record_content ->> 'status'), ''), 'active'),
      nullif(record_content ->> 'start_date', '')::date,
      nullif(record_content ->> 'end_date', '')::date
    );
  elsif new.record_type = 'symptom' then
    severity_value := coalesce(nullif(substring(record_content ->> 'severity' from '^[0-9]+'), '')::smallint, 1);
    insert into public.symptoms (
      record_id, patient_id, name, severity, observations, possible_triggers, observed_at
    ) values (
      new.id, new.patient_id,
      coalesce(nullif(record_content ->> 'name', ''), 'Symptom'),
      severity_value,
      coalesce(record_content ->> 'notes', ''),
      case when nullif(record_content ->> 'trigger', '') is null then '{}'::text[] else array[record_content ->> 'trigger'] end,
      coalesce(nullif(record_content ->> 'recorded_at', '')::timestamptz, new.created_at)
    );
  elsif new.record_type = 'appointment' then
    scheduled_time := coalesce(
      nullif(record_content ->> 'scheduled_at', '')::timestamptz,
      ((record_content ->> 'date') || ' ' || coalesce(nullif(record_content ->> 'time', ''), '00:00'))::timestamp at time zone 'UTC'
    );
    insert into public.appointments (
      record_id, patient_id, clinician_name, specialty, scheduled_at, location, status
    ) values (
      new.id, new.patient_id,
      coalesce(record_content ->> 'doctor', ''),
      coalesce(record_content ->> 'specialty', ''),
      scheduled_time,
      coalesce(record_content ->> 'location', ''),
      'scheduled'
    );
  elsif new.record_type = 'goal' then
    insert into public.health_goals (
      record_id, patient_id, title, current_value, target_date, status
    ) values (
      new.id, new.patient_id,
      coalesce(nullif(record_content ->> 'title', ''), 'Health goal'),
      coalesce(nullif(record_content ->> 'progress', '')::numeric, 0),
      nullif(record_content ->> 'target', '')::date,
      case when coalesce(nullif(record_content ->> 'progress', '')::numeric, 0) >= 100 then 'completed' else 'active' end
    );
  elsif new.record_type = 'consultation' then
    insert into public.consultations (
      record_id, patient_id, clinician_name, notes, occurred_at, follow_up_at
    ) values (
      new.id, new.patient_id,
      coalesce(record_content ->> 'doctor', ''),
      coalesce(record_content ->> 'notes', ''),
      coalesce(nullif(record_content ->> 'occurred_at', '')::timestamptz, new.created_at),
      nullif(record_content ->> 'follow_up_at', '')::timestamptz
    );
  end if;
  return new;
end;
$$;

create trigger project_patient_record_after_insert
  after insert or update on public.patient_records
  for each row execute procedure public.project_patient_record();

create function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  target_patient_id uuid;
  target_record_id text;
begin
  row_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  target_patient_id := coalesce(nullif(row_data ->> 'patient_id', '')::uuid, nullif(row_data ->> 'id', '')::uuid);
  target_record_id := coalesce(row_data ->> 'id', '');
  if target_patient_id is not null then
    insert into public.audit_logs (patient_id, actor_id, action, entity, entity_id)
    values (target_patient_id, (select auth.uid()), tg_op, tg_table_name, target_record_id);
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger audit_patient_records
  after insert or update or delete on public.patient_records
  for each row execute procedure public.write_audit_log();
create trigger audit_patient_profiles
  after update on public.profiles
  for each row execute procedure public.write_audit_log();
create trigger audit_authorized_patient_access
  after insert or update or delete on public.authorized_patient_access
  for each row execute procedure public.write_audit_log();
create trigger audit_medication_logs
  after insert or update or delete on public.medication_logs
  for each row execute procedure public.write_audit_log();
create trigger audit_medical_documents
  after insert or delete on public.medical_documents
  for each row execute procedure public.write_audit_log();
create trigger audit_notifications
  after insert or update or delete on public.notifications
  for each row execute procedure public.write_audit_log();

create trigger touch_profiles_updated_at before update on public.profiles
  for each row execute procedure public.touch_updated_at();
create trigger touch_patient_records_updated_at before update on public.patient_records
  for each row execute procedure public.touch_updated_at();
create trigger touch_medications_updated_at before update on public.medications
  for each row execute procedure public.touch_updated_at();
create trigger touch_appointments_updated_at before update on public.appointments
  for each row execute procedure public.touch_updated_at();
create trigger touch_health_goals_updated_at before update on public.health_goals
  for each row execute procedure public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.authorized_patient_access enable row level security;
alter table public.patient_records enable row level security;
alter table public.vital_signs enable row level security;
alter table public.medications enable row level security;
alter table public.medication_logs enable row level security;
alter table public.symptoms enable row level security;
alter table public.appointments enable row level security;
alter table public.consultations enable row level security;
alter table public.medical_documents enable row level security;
alter table public.health_goals enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

create policy "Profiles are visible to self and authorized clinicians"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.can_access_patient(id));
create policy "Patients can update their profile details"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Patients and clinicians can read their access grants"
  on public.authorized_patient_access for select to authenticated
  using (patient_id = (select auth.uid()) or clinician_id = (select auth.uid()));
create policy "Patients may grant access to clinicians"
  on public.authorized_patient_access for insert to authenticated
  with check (
    patient_id = (select auth.uid())
    and granted_by = (select auth.uid())
    and public.is_clinician(clinician_id)
  );
create policy "Patients may revoke their grants"
  on public.authorized_patient_access for update to authenticated
  using (patient_id = (select auth.uid()))
  with check (patient_id = (select auth.uid()));
create policy "Patients may remove their grants"
  on public.authorized_patient_access for delete to authenticated
  using (patient_id = (select auth.uid()));

create policy "Authorized users can read patient records"
  on public.patient_records for select to authenticated
  using (public.can_access_patient(patient_id));
create policy "Patients and authorized clinicians can create patient records"
  on public.patient_records for insert to authenticated
  with check (public.can_access_patient(patient_id) and created_by = (select auth.uid()));
create policy "Authorized users can update patient records"
  on public.patient_records for update to authenticated
  using (public.can_access_patient(patient_id))
  with check (public.can_access_patient(patient_id));
create policy "Authorized users can delete patient records"
  on public.patient_records for delete to authenticated
  using (public.can_access_patient(patient_id));

create policy "Authorized users can read vital signs"
  on public.vital_signs for select to authenticated using (public.can_access_patient(patient_id));
create policy "Authorized users can read medications"
  on public.medications for select to authenticated using (public.can_access_patient(patient_id));
create policy "Authorized users can read medication logs"
  on public.medication_logs for select to authenticated using (public.can_access_patient(patient_id));
create policy "Patients and authorized clinicians can record medication doses"
  on public.medication_logs for insert to authenticated
  with check (
    public.can_access_patient(patient_id)
    and exists (select 1 from public.medications m where m.id = medication_id and m.patient_id = patient_id)
  );
create policy "Patients can correct their medication logs"
  on public.medication_logs for update to authenticated
  using (patient_id = (select auth.uid()))
  with check (patient_id = (select auth.uid()));
create policy "Patients can remove their medication logs"
  on public.medication_logs for delete to authenticated
  using (patient_id = (select auth.uid()));
create policy "Authorized users can read symptoms"
  on public.symptoms for select to authenticated using (public.can_access_patient(patient_id));
create policy "Authorized users can read appointments"
  on public.appointments for select to authenticated using (public.can_access_patient(patient_id));
create policy "Authorized users can read consultations"
  on public.consultations for select to authenticated using (public.can_access_patient(patient_id));
create policy "Authorized users can read private document metadata"
  on public.medical_documents for select to authenticated using (public.can_access_patient(patient_id));
create policy "Patients and authorized clinicians can add private documents"
  on public.medical_documents for insert to authenticated
  with check (
    public.can_access_patient(patient_id)
    and uploaded_by = (select auth.uid())
    and (storage.foldername(object_path))[1] = patient_id::text
  );
create policy "Patients can remove their documents"
  on public.medical_documents for delete to authenticated
  using (patient_id = (select auth.uid()));
create policy "Authorized users can read health goals"
  on public.health_goals for select to authenticated using (public.can_access_patient(patient_id));

create policy "Patients can read their notifications"
  on public.notifications for select to authenticated using (patient_id = (select auth.uid()));
create policy "Patients and authorized clinicians can create notifications"
  on public.notifications for insert to authenticated
  with check (public.can_access_patient(patient_id) and created_by = (select auth.uid()));
create policy "Patients can mark their notifications read"
  on public.notifications for update to authenticated
  using (patient_id = (select auth.uid()))
  with check (patient_id = (select auth.uid()));
create policy "Patients can read their audit history"
  on public.audit_logs for select to authenticated using (patient_id = (select auth.uid()));

revoke all on table public.profiles, public.authorized_patient_access,
  public.patient_records, public.vital_signs, public.medications,
  public.medication_logs, public.symptoms, public.appointments,
  public.consultations, public.medical_documents, public.health_goals,
  public.notifications, public.audit_logs
  from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, updated_at) on public.profiles to authenticated;
grant select, insert, delete on public.authorized_patient_access to authenticated;
grant update (revoked_at, expires_at) on public.authorized_patient_access to authenticated;
grant select, insert, delete on public.patient_records to authenticated;
grant update (content) on public.patient_records to authenticated;
grant select on public.vital_signs, public.medications, public.symptoms,
  public.appointments, public.consultations, public.health_goals to authenticated;
grant select, insert, update, delete on public.medication_logs to authenticated;
grant select, insert, delete on public.medical_documents to authenticated;
grant select, insert, update on public.notifications to authenticated;
grant select on public.audit_logs to authenticated;

revoke all on function public.create_patient_profile() from public, anon, authenticated;
revoke all on function public.project_patient_record() from public, anon, authenticated;
revoke all on function public.write_audit_log() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.is_healthcare_professional() from public, anon;
revoke all on function public.is_clinician(uuid) from public, anon;
revoke all on function public.can_access_patient(uuid) from public, anon;
revoke all on function public.can_access_patient_folder(text) from public, anon;
grant execute on function public.is_healthcare_professional() to authenticated;
grant execute on function public.is_clinician(uuid) to authenticated;
grant execute on function public.can_access_patient(uuid) to authenticated;
grant execute on function public.can_access_patient_folder(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('medical-records', 'medical-records', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']),
  ('consultation-files', 'consultation-files', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Authorized care team can read private medical files"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('medical-records', 'consultation-files')
    and public.can_access_patient_folder((storage.foldername(name))[1])
  );
create policy "Authorized care team can upload private medical files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('medical-records', 'consultation-files')
    and public.can_access_patient_folder((storage.foldername(name))[1])
  );
create policy "Patients can delete their private medical files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('medical-records', 'consultation-files')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter table public.patient_records replica identity full;
alter table public.notifications replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'patient_records') then
      execute 'alter publication supabase_realtime add table public.patient_records';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
      execute 'alter publication supabase_realtime add table public.notifications';
    end if;
  end if;
end;
$$;

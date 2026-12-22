-- Phase 2 schema extension: divisions, billing, meter_events, support_requests,
-- department_reports, admin_audit, profile/meter extensions, storage bucket, and
-- security-advisor hardening. Idempotent. RLS ON everywhere.

-- ---------- security advisor fix: revoke public/anon/auth execute on rls_auto_enable ----------
do $$ begin
  revoke all on function public.rls_auto_enable() from public, anon, authenticated;
exception when undefined_function then null; end $$;

-- ---------- divisions ----------
create table if not exists divisions (
  id text primary key,
  name text not null,
  region text not null default 'Bhubaneswar',
  created_at timestamptz not null default now()
);

-- ---------- profiles extensions ----------
alter table profiles add column if not exists active boolean not null default true;
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists is_test boolean not null default false;

-- ---------- meters extensions ----------
alter table meters add column if not exists registered_by uuid references profiles(id) on delete set null;
alter table meters add column if not exists registered_at timestamptz default now();
alter table meters add column if not exists category text not null default 'DOM_OTH';
alter table meters add column if not exists contract_load_kw numeric(8,2) not null default 5.00;
alter table meters add column if not exists critical_facility boolean not null default false;
alter table meters add column if not exists profile_kind text not null default 'normal_medium';
alter table meters add column if not exists registration_status text not null default 'approved';
alter table meters add column if not exists is_test boolean not null default false;

-- ---------- readings extensions (15-min kwh, voltage, current) ----------
alter table readings add column if not exists voltage numeric(7,2);
alter table readings add column if not exists current numeric(7,3);

-- ---------- tickets / notifications test-tag ----------
alter table tickets add column if not exists is_test boolean not null default false;
alter table notifications add column if not exists is_test boolean not null default false;

-- ---------- monthly_billing ----------
create table if not exists monthly_billing (
  id uuid primary key default gen_random_uuid(),
  meter_alias text not null references meters(meter_alias) on delete cascade,
  billing_month text not null,
  units_kwh numeric(10,2) not null,
  energy_charge numeric(10,2) not null,
  fixed_charge numeric(10,2) not null,
  duty numeric(10,2) not null,
  total_amount numeric(10,2) not null,
  status text not null default 'paid',
  is_synthetic boolean not null default true,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  unique (meter_alias, billing_month)
);
create index if not exists monthly_billing_meter_month on monthly_billing(meter_alias, billing_month desc);

-- ---------- meter_events ----------
create table if not exists meter_events (
  id uuid primary key default gen_random_uuid(),
  meter_alias text not null references meters(meter_alias) on delete cascade,
  event_type text not null,
  event_category text not null default 'Occurrence',
  event_time timestamptz not null,
  details text not null default '',
  is_synthetic boolean not null default true,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists meter_events_meter_time on meter_events(meter_alias, event_time desc);

-- ---------- support_requests ----------
create table if not exists support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  category text not null default 'general',
  subject text not null,
  message text not null,
  status text not null default 'open',
  response text,
  is_synthetic boolean not null default true,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_requests_user on support_requests(user_id, created_at desc);

-- ---------- department_reports ----------
create table if not exists department_reports (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references profiles(id) on delete cascade,
  ticket_id uuid references tickets(id) on delete set null,
  report_type text not null default 'field_update',
  title text not null,
  body text not null,
  division_id text,
  status text not null default 'submitted',
  is_synthetic boolean not null default true,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists department_reports_worker on department_reports(worker_id, created_at desc);

-- ---------- admin_audit ----------
create table if not exists admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  target_user_id uuid references profiles(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  is_synthetic boolean not null default false,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created on admin_audit(created_at desc);

-- ---------- private storage bucket for tier-2 work photos ----------
insert into storage.buckets (id, name, public)
values ('work-photos', 'work-photos', false)
on conflict (id) do nothing;

-- ---------- RLS on new tables ----------
alter table divisions enable row level security;
alter table monthly_billing enable row level security;
alter table meter_events enable row level security;
alter table support_requests enable row level security;
alter table department_reports enable row level security;
alter table admin_audit enable row level security;

drop policy if exists divisions_select on divisions;
create policy divisions_select on divisions for select to authenticated using (true);

drop policy if exists monthly_billing_select on monthly_billing;
create policy monthly_billing_select on monthly_billing for select to authenticated using (
  exists (select 1 from meters m where m.meter_alias = monthly_billing.meter_alias
          and (m.consumer_id = auth.uid()
               or auth_role() in ('grievance','authority','analyst')))
);

drop policy if exists meter_events_select on meter_events;
create policy meter_events_select on meter_events for select to authenticated using (
  exists (select 1 from meters m where m.meter_alias = meter_events.meter_alias
          and (m.consumer_id = auth.uid()
               or auth_role() in ('grievance','authority','analyst')))
);

drop policy if exists support_requests_select on support_requests;
create policy support_requests_select on support_requests for select to authenticated using (
  user_id = auth.uid()
  or auth_role() in ('grievance','authority','analyst')
);

drop policy if exists department_reports_select on department_reports;
create policy department_reports_select on department_reports for select to authenticated using (
  worker_id = auth.uid()
  or auth_role() in ('grievance','authority','analyst')
);

drop policy if exists admin_audit_select on admin_audit;
create policy admin_audit_select on admin_audit for select to authenticated using (
  auth_role() = 'authority'
);

-- Phase 1 schema: profiles, meters, readings, tariff_slabs, tickets,
-- ticket_events, notifications, ml_* tables. Idempotent. RLS ON everywhere.
-- Writes for authenticated users are denied; all writes go through FastAPI
-- (service role) which calls transition_ticket() for status changes.

create extension if not exists pgcrypto;

-- ---------- enums ----------
do $$ begin
  create type app_role as enum ('consumer','grievance','fieldworker','authority','analyst');
exception when duplicate_object then null; end $$;

do $$ begin
  create type ticket_status as enum
    ('pending','assigned','accepted','in_progress','unable_to_complete',
     'awaiting_consumer','awaiting_worker','solved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type ticket_priority as enum ('red','yellow','green');
exception when duplicate_object then null; end $$;

-- ---------- helpers ----------
-- Role lookup, SECURITY DEFINER so RLS policies can read profiles without
-- recursive policy evaluation. Role comes from profiles, never user metadata.
create or replace function auth_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

revoke all on function auth_role() from public;
grant execute on function auth_role() to authenticated;

create or replace function auth_division() returns text
language sql stable security definer set search_path = public as $$
  select division_id from profiles where id = auth.uid();
$$;

revoke all on function auth_division() from public;
grant execute on function auth_division() to authenticated;

-- ---------- profiles ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role app_role not null,
  full_name text not null default '',
  employee_id text,
  consumer_alias text,
  division_id text,
  language text not null default 'en',
  created_at timestamptz not null default now()
);

-- ---------- meters ----------
create table if not exists meters (
  meter_alias text primary key,
  consumer_id uuid references profiles(id) on delete set null,
  has_smart_meter boolean not null default false,
  approved boolean not null default true,
  division_id text,
  tariff text not null default 'domestic',
  lat double precision,
  lng double precision,
  is_synthetic boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- readings (15-min intervals) ----------
create table if not exists readings (
  meter_alias text not null references meters(meter_alias) on delete cascade,
  interval_end timestamptz not null,
  kwh numeric(10,4) not null check (kwh >= 0),
  is_synthetic boolean not null default true,
  primary key (meter_alias, interval_end)
);
create index if not exists readings_meter_time on readings(meter_alias, interval_end desc);

create or replace view daily_usage with (security_invoker = on) as
select meter_alias,
       date_trunc('day', interval_end) as day,
       sum(kwh) as kwh,
       count(*) as intervals
from readings
group by meter_alias, date_trunc('day', interval_end);

-- ---------- tariff slabs (ported from consumerBilling.js) ----------
create table if not exists tariff_slabs (
  tariff text not null,
  ord int not null,
  lower_kwh numeric not null,
  upper_kwh numeric,           -- null = unbounded
  rate_rs numeric(10,2) not null,
  primary key (tariff, ord)
);
insert into tariff_slabs (tariff, ord, lower_kwh, upper_kwh, rate_rs) values
  ('domestic',1,0,50,3.00),
  ('domestic',2,50,200,4.80),
  ('domestic',3,200,400,5.80),
  ('domestic',4,400,null,6.20)
on conflict do nothing;

-- ---------- tickets ----------
create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no text not null unique,          -- TKT-0001 style
  consumer_id uuid references profiles(id) on delete set null,
  meter_alias text references meters(meter_alias) on delete set null,
  channel text not null default 'web',
  subject text not null default '',
  description text not null default '',
  complaint_type text,
  predicted_type text,
  confidence numeric(5,4),
  priority ticket_priority not null default 'green',
  office text,
  predicted_hours numeric(8,2),
  critical_facility boolean not null default false,
  status ticket_status not null default 'pending',
  assigned_worker_id uuid references profiles(id) on delete set null,
  consumer_confirmed boolean not null default false,
  worker_confirmed boolean not null default false,
  model_version text,
  officer_override boolean not null default false,
  sla_due_at timestamptz,
  is_synthetic boolean not null default true,
  created_at timestamptz not null default now(),
  assigned_at timestamptz,
  solved_at timestamptz
);
create index if not exists tickets_status on tickets(status);
create index if not exists tickets_consumer on tickets(consumer_id);
create index if not exists tickets_worker on tickets(assigned_worker_id);

-- audit trail: insert only, written by transition_ticket()
create table if not exists ticket_events (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references tickets(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  from_status ticket_status,
  to_status ticket_status,
  note text,
  at timestamptz not null default now()
);
create index if not exists ticket_events_ticket on ticket_events(ticket_id, at);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  ticket_id uuid references tickets(id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user on notifications(user_id, created_at desc);

-- ---------- ml outputs ----------
create table if not exists ml_forecasts (
  meter_alias text not null references meters(meter_alias) on delete cascade,
  day date not null,
  predicted_kwh numeric(10,3) not null,
  model_version text not null,
  primary key (meter_alias, day)
);

create table if not exists ml_anomalies (
  meter_alias text not null references meters(meter_alias) on delete cascade,
  day date not null,
  score numeric(8,4) not null,
  flag boolean not null default false,
  reasons jsonb not null default '[]'::jsonb,
  model_version text not null,
  primary key (meter_alias, day)
);

create table if not exists segment_profiles (
  segment_id text primary key,
  segment_name text not null,
  profile jsonb not null default '{}'::jsonb
);

create table if not exists ml_segments (
  meter_alias text not null references meters(meter_alias) on delete cascade,
  segment_id text not null references segment_profiles(segment_id),
  segment_name text,
  model_version text,
  primary key (meter_alias)
);

-- ---------- ticket sequence ----------
create sequence if not exists ticket_no_seq start 1;

create or replace function next_ticket_no() returns text
language sql volatile security definer set search_path = public as $$
  select 'TKT-' || lpad(nextval('ticket_no_seq')::text, 4, '0');
$$;
revoke all on function next_ticket_no() from public, anon, authenticated;
grant execute on function next_ticket_no() to service_role;

-- ---------- status machine (only place transitions are enforced) ----------
create or replace function transition_ticket(
  p_ticket uuid, p_actor uuid, p_action text, p_payload jsonb default '{}'::jsonb
) returns tickets
language plpgsql security definer set search_path = public as $$
declare
  t tickets%rowtype;
  v_from_status ticket_status;
  v_actor_role app_role;
  v_worker_id uuid;
  v_worker_role app_role;
  v_note text := coalesce(p_payload->>'note','');
begin
  select * into t from tickets where id = p_ticket for update;
  if not found then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  v_from_status := t.status;
  select role into v_actor_role from profiles where id = p_actor;
  if v_actor_role is null then raise exception 'actor profile missing' using errcode='P0001'; end if;

  -- idempotent double-confirm: already in target state -> return row, no event
  if (p_action='worker-confirm' and t.worker_confirmed)
     or (p_action='consumer-confirm' and t.consumer_confirmed) then
    return t;
  end if;

  if p_action = 'assign' then
    if v_actor_role <> 'grievance' then raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status <> 'pending' then raise exception 'invalid transition % -> assigned', v_from_status using errcode='P0004'; end if;
    if nullif(p_payload->>'worker_id','') is null then raise exception 'worker_id required' using errcode='P0005'; end if;
    v_worker_id := (p_payload->>'worker_id')::uuid;
    select role into v_worker_role from profiles where id = v_worker_id;
    if v_worker_role is distinct from 'fieldworker' then raise exception 'assignee must be fieldworker' using errcode='P0003'; end if;
    update tickets set status='assigned',
      assigned_worker_id = v_worker_id,
      assigned_at = now() where id = p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'assign',v_from_status,'assigned',v_note);
    insert into notifications(user_id,title,body,ticket_id)
      values(v_worker_id,'New work assigned','Ticket '||t.ticket_no||' assigned to you',p_ticket);

  elsif p_action = 'accept' then
    if v_actor_role <> 'fieldworker' or t.assigned_worker_id is distinct from p_actor then
      raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status <> 'assigned' then raise exception 'invalid transition' using errcode='P0004'; end if;
    update tickets set status='accepted' where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'accept',v_from_status,'accepted',v_note);

  elsif p_action = 'start' then
    if v_actor_role <> 'fieldworker' or t.assigned_worker_id is distinct from p_actor then
      raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status not in ('assigned','accepted') then raise exception 'invalid transition' using errcode='P0004'; end if;
    update tickets set status='in_progress' where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'start',v_from_status,'in_progress',v_note);

  elsif p_action = 'unable' then
    if v_actor_role <> 'fieldworker' or t.assigned_worker_id is distinct from p_actor then
      raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status not in ('assigned','accepted','in_progress') then raise exception 'invalid transition' using errcode='P0004'; end if;
    if v_note = '' then raise exception 'reason required' using errcode='P0005'; end if;
    update tickets set status='unable_to_complete' where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'unable',v_from_status,'unable_to_complete',v_note);
    insert into notifications(user_id,title,body,ticket_id)
      select p.id,'Work cannot be completed','Ticket '||t.ticket_no||': '||v_note,t.id
      from profiles p where p.role='grievance';

  elsif p_action = 'reassign' then
    if v_actor_role <> 'grievance' then raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status <> 'unable_to_complete' then raise exception 'invalid transition' using errcode='P0004'; end if;
    if nullif(p_payload->>'worker_id','') is null then raise exception 'worker_id required' using errcode='P0005'; end if;
    v_worker_id := (p_payload->>'worker_id')::uuid;
    select role into v_worker_role from profiles where id = v_worker_id;
    if v_worker_role is distinct from 'fieldworker' then raise exception 'assignee must be fieldworker' using errcode='P0003'; end if;
    update tickets set status='assigned',
      assigned_worker_id=v_worker_id, assigned_at=now()
      where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'reassign',v_from_status,'assigned',v_note);
    insert into notifications(user_id,title,body,ticket_id)
      values(v_worker_id,'New work reassigned','Ticket '||t.ticket_no||' assigned to you',p_ticket);

  elsif p_action = 'worker-confirm' then
    if v_actor_role <> 'fieldworker' or t.assigned_worker_id is distinct from p_actor then
      raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status not in ('assigned','accepted','in_progress') then raise exception 'invalid transition' using errcode='P0004'; end if;
    update tickets set worker_confirmed=true,
      status = case when consumer_confirmed then 'solved'::ticket_status
                    else 'awaiting_consumer'::ticket_status end,
      solved_at = case when consumer_confirmed then now() else solved_at end
      where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'worker-confirm',v_from_status,t.status,v_note);
    if t.consumer_id is not null then
      insert into notifications(user_id,title,body,ticket_id)
        values(t.consumer_id,'Work marked done','Please confirm resolution for '||t.ticket_no,t.id);
    end if;

  elsif p_action = 'consumer-confirm' then
    if v_actor_role <> 'consumer' or t.consumer_id is distinct from p_actor then
      raise exception 'forbidden' using errcode='P0003'; end if;
    if v_from_status <> 'awaiting_consumer' then raise exception 'invalid transition' using errcode='P0004'; end if;
    update tickets set consumer_confirmed=true,
      status = case when worker_confirmed then 'solved'::ticket_status
                    else 'awaiting_worker'::ticket_status end,
      solved_at = case when worker_confirmed then now() else solved_at end
      where id=p_ticket returning * into t;
    insert into ticket_events(ticket_id,actor_id,action,from_status,to_status,note)
      values(p_ticket,p_actor,'consumer-confirm',v_from_status,t.status,v_note);

  else
    raise exception 'unknown action %', p_action using errcode='P0006';
  end if;
  return t;
end $$;

revoke all on function transition_ticket(uuid,uuid,text,jsonb) from public, anon, authenticated;
grant execute on function transition_ticket(uuid,uuid,text,jsonb) to service_role;

-- ---------- RLS ----------
alter table profiles enable row level security;
alter table meters enable row level security;
alter table readings enable row level security;
alter table tariff_slabs enable row level security;
alter table tickets enable row level security;
alter table ticket_events enable row level security;
alter table notifications enable row level security;
alter table ml_forecasts enable row level security;
alter table ml_anomalies enable row level security;
alter table ml_segments enable row level security;
alter table segment_profiles enable row level security;

-- profiles: own row, or staff roles see all
drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select to authenticated using (
  id = auth.uid()
  or auth_role() in ('grievance','authority','analyst','fieldworker')
);

-- meters: own meter (consumer), staff see all
drop policy if exists meters_select on meters;
create policy meters_select on meters for select to authenticated using (
  consumer_id = auth.uid()
  or auth_role() in ('grievance','authority','analyst','fieldworker')
);

drop policy if exists readings_select on readings;
create policy readings_select on readings for select to authenticated using (
  exists (select 1 from meters m where m.meter_alias = readings.meter_alias
          and (m.consumer_id = auth.uid()
               or auth_role() in ('grievance','authority','analyst','fieldworker')))
);

drop policy if exists tariff_slabs_select on tariff_slabs;
create policy tariff_slabs_select on tariff_slabs for select to authenticated using (true);

-- tickets: creator, assignee, own-division grievance, authority/analyst all
drop policy if exists tickets_select on tickets;
create policy tickets_select on tickets for select to authenticated using (
  consumer_id = auth.uid()
  or assigned_worker_id = auth.uid()
  or auth_role() in ('authority','analyst')
  or (auth_role() = 'grievance' and exists (
        select 1 from profiles p
        where (p.id = tickets.consumer_id or p.id = tickets.assigned_worker_id)
          and p.division_id = auth_division()))
);

drop policy if exists ticket_events_select on ticket_events;
create policy ticket_events_select on ticket_events for select to authenticated using (
  exists (select 1 from tickets t where t.id = ticket_events.ticket_id
          and (t.consumer_id = auth.uid() or t.assigned_worker_id = auth.uid()
               or auth_role() in ('authority','analyst')
               or (auth_role() = 'grievance' and exists (
                     select 1 from profiles p
                     where (p.id = t.consumer_id or p.id = t.assigned_worker_id)
                       and p.division_id = auth_division()))))
);

drop policy if exists notifications_select on notifications;
create policy notifications_select on notifications for select to authenticated using (
  user_id = auth.uid()
);

drop policy if exists ml_forecasts_select on ml_forecasts;
create policy ml_forecasts_select on ml_forecasts for select to authenticated using (
  auth_role() in ('consumer','grievance','authority','analyst')
  and exists (select 1 from meters m where m.meter_alias = ml_forecasts.meter_alias
              and (m.consumer_id = auth.uid() or auth_role() in ('grievance','authority','analyst')))
);

drop policy if exists ml_anomalies_select on ml_anomalies;
create policy ml_anomalies_select on ml_anomalies for select to authenticated using (
  auth_role() in ('consumer','grievance','authority','analyst')
  and exists (select 1 from meters m where m.meter_alias = ml_anomalies.meter_alias
              and (m.consumer_id = auth.uid() or auth_role() in ('grievance','authority','analyst')))
);

drop policy if exists ml_segments_select on ml_segments;
create policy ml_segments_select on ml_segments for select to authenticated using (
  auth_role() in ('consumer','grievance','authority','analyst')
  and exists (select 1 from meters m where m.meter_alias = ml_segments.meter_alias
              and (m.consumer_id = auth.uid() or auth_role() in ('grievance','authority','analyst')))
);

drop policy if exists segment_profiles_select on segment_profiles;
create policy segment_profiles_select on segment_profiles for select to authenticated using (
  auth_role() in ('consumer','grievance','authority','analyst')
);

-- NO insert/update/delete policies for authenticated anywhere: all writes
-- go through FastAPI with the service role.

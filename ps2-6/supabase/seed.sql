-- Synthetic demo seed. Run AFTER creating the demo auth users (see README):
-- profiles rows must already exist. Every row is is_synthetic=true.
-- Idempotent: uses ON CONFLICT / NOT EXISTS guards.

-- ---------- meters (20 synthetic, Bhubaneswar demo area) ----------
insert into meters (meter_alias, consumer_id, has_smart_meter, approved, division_id, tariff, lat, lng, is_synthetic)
select 'M' || lpad(g::text, 3, '0'),
       case when g <= 2 then (select id from profiles where consumer_alias = 'M00' || g) end,
       (g % 4) <> 0, true, 'DIV-BBSR-01', 'domestic',
       20.2961 + (random() - 0.5) * 0.08,
       85.8245 + (random() - 0.5) * 0.08,
       true
from generate_series(1, 20) g
on conflict (meter_alias) do nothing;

-- meters for the two demo consumers explicitly
update meters set consumer_id = (select id from profiles where consumer_alias='M001'),
  lat=20.2961, lng=85.8245 where meter_alias='M001' and consumer_id is null;
update meters set consumer_id = (select id from profiles where consumer_alias='M002'),
  lat=20.3010, lng=85.8300 where meter_alias='M002' and consumer_id is null;

-- ---------- readings: 7 days x 96 15-min intervals for all meters ----------
insert into readings (meter_alias, interval_end, kwh, is_synthetic)
select m.meter_alias,
       day_start + ((i * 15) || ' minutes')::interval,
       round((0.02 + random() * 0.25 +
              case when extract(hour from day_start + ((i * 15) || ' minutes')::interval) between 18 and 22
                   then 0.35 else 0 end)::numeric, 4),
       true
from meters m
cross join generate_series(0, 95) i
cross join generate_series(
  date_trunc('day', now()) - interval '7 days',
  date_trunc('day', now()) - interval '1 day',
  interval '1 day') day_start
on conflict do nothing;

-- ---------- segment profiles ----------
insert into segment_profiles (segment_id, segment_name, profile) values
  ('SEG-1','Low usage','{"avg_kwh_day":4.2}'),
  ('SEG-2','Typical residential','{"avg_kwh_day":11.8}'),
  ('SEG-3','High usage','{"avg_kwh_day":24.6}'),
  ('SEG-4','Solar assisted','{"avg_kwh_day":7.1}')
on conflict do nothing;

-- ---------- ml_* precomputed rows for demo meters ----------
insert into ml_segments (meter_alias, segment_id, segment_name, model_version)
select meter_alias,
       (array['SEG-1','SEG-2','SEG-3','SEG-4'])[1 + (row_number() over () % 4)],
       (array['Low usage','Typical residential','High usage','Solar assisted'])[1 + (row_number() over () % 4)],
       'seed-v1'
from meters
on conflict (meter_alias) do nothing;

insert into ml_anomalies (meter_alias, day, score, flag, reasons, model_version)
select meter_alias, d::date,
       round((random() * 0.9)::numeric, 4),
       random() < 0.12,
       case when random() < 0.12 then '["spike","night_usage"]'::jsonb else '[]'::jsonb end,
       'seed-v1'
from meters
cross join generate_series(current_date - 6, current_date, '1 day') d
on conflict do nothing;

insert into ml_forecasts (meter_alias, day, predicted_kwh, model_version)
select meter_alias, d::date, round((2 + random() * 20)::numeric, 3), 'seed-v1'
from meters
cross join generate_series(current_date + 1, current_date + 7, '1 day') d
on conflict do nothing;

-- ---------- example tickets (pending, assigned, solved) ----------
-- consumer M001 -> pending voltage complaint
insert into tickets (ticket_no, consumer_id, meter_alias, channel, description,
  complaint_type, predicted_type, confidence, priority, office, predicted_hours,
  critical_facility, status, model_version, is_synthetic)
select 'TKT-0001',
       (select id from profiles where consumer_alias='M001'),
       'M001','web',
       'Lights flickering in the evening since last week, voltage drops when the fridge starts.',
       'voltage','voltageFluctuation',0.87,'yellow','Cuttack North',4.0,false,
       'pending','ps6-seed-v1',true
where not exists (select 1 from tickets where ticket_no='TKT-0001');

-- M002 -> assigned to first fieldworker
insert into tickets (ticket_no, consumer_id, meter_alias, channel, description,
  complaint_type, predicted_type, confidence, priority, office, predicted_hours,
  critical_facility, status, assigned_worker_id, assigned_at, model_version, is_synthetic)
select 'TKT-0002',
       (select id from profiles where consumer_alias='M002'),
       'M002','web',
       'Meter display is blank, no readings visible since yesterday.',
       'meter','meterFault',0.91,'red','Bhubaneswar South',2.5,false,
       'assigned',
       (select id from profiles where employee_id='PM-4082'),
       now(),'ps6-seed-v1',true
where not exists (select 1 from tickets where ticket_no='TKT-0002');

-- M001 -> solved (both confirmed)
insert into tickets (ticket_no, consumer_id, meter_alias, channel, description,
  complaint_type, predicted_type, confidence, priority, office, predicted_hours,
  critical_facility, status, assigned_worker_id, consumer_confirmed, worker_confirmed,
  assigned_at, solved_at, model_version, is_synthetic)
select 'TKT-0003',
       (select id from profiles where consumer_alias='M001'),
       'M001','phone',
       'Street light near market not working for three nights.',
       'streetlight','streetLightFault',0.83,'green','Bhubaneswar North',6.0,false,
       'solved',
       (select id from profiles where employee_id='PM-4083'),
       true,true, now() - interval '2 days', now() - interval '1 day',
       'ps6-seed-v1',true
where not exists (select 1 from tickets where ticket_no='TKT-0003');

select setval('ticket_no_seq', greatest((select max(substring(ticket_no from 5)::int) from tickets),1));

insert into ticket_events (ticket_id, actor_id, action, from_status, to_status, note)
select t.id, null, 'seed', null, t.status::text::ticket_status, 'synthetic seed'
from tickets t
where not exists (select 1 from ticket_events e where e.ticket_id = t.id);

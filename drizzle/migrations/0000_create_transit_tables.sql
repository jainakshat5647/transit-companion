CREATE TABLE public.stops (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z][0-9]{1,6}$'),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  landmark TEXT NOT NULL CHECK (char_length(btrim(landmark)) BETWEEN 1 AND 60)
);
CREATE UNIQUE INDEX stops_name_lower_key ON public.stops (lower(name));

CREATE TABLE public.routes (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z][0-9]{1,6}$'),
  label TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  fare_note TEXT NOT NULL CHECK (char_length(btrim(fare_note)) BETWEEN 1 AND 120)
);

CREATE TABLE public.route_stops (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  stop_id TEXT NOT NULL REFERENCES public.stops(id) ON DELETE CASCADE,
  sequence INT NOT NULL CHECK (sequence BETWEEN 1 AND 50),
  UNIQUE (route_id, sequence),
  UNIQUE (route_id, stop_id)
);
CREATE INDEX route_stops_stop_id_idx ON public.route_stops (stop_id);

CREATE TABLE public.departures (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  weekday TEXT NOT NULL CHECK (weekday IN ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  "time" TEXT NOT NULL CHECK ("time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  UNIQUE (route_id, weekday, "time")
);

CREATE TABLE public.favourites (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL CHECK (char_length(user_id) BETWEEN 24 AND 80),
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  UNIQUE (user_id, route_id)
);
CREATE INDEX favourites_route_id_idx ON public.favourites (route_id);

-- The visitor's private key, sent by the app with every favourites request.
CREATE OR REPLACE FUNCTION public.request_user_key()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT NULLIF(current_setting('request.headers', true), '')::json ->> 'x-pth-user'
$$;
GRANT EXECUTE ON FUNCTION public.request_user_key() TO anon, authenticated, service_role;

GRANT SELECT, INSERT ON public.stops, public.routes, public.route_stops, public.departures TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.favourites TO anon, authenticated;
GRANT ALL ON public.stops, public.routes, public.route_stops, public.departures, public.favourites TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.route_stops_id_seq, public.departures_id_seq, public.favourites_id_seq TO anon, authenticated, service_role;

ALTER TABLE public.stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read stops" ON public.stops FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read routes" ON public.routes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read route stops" ON public.route_stops FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read departures" ON public.departures FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Demo admin portal can add stops" ON public.stops FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Demo admin portal can add routes" ON public.routes FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Demo admin portal can add route stops" ON public.route_stops FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Demo admin portal can add departures" ON public.departures FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Visitors read their own favourites" ON public.favourites FOR SELECT TO anon, authenticated
  USING (user_id = public.request_user_key());
CREATE POLICY "Visitors add their own favourites" ON public.favourites FOR INSERT TO anon, authenticated
  WITH CHECK (user_id = public.request_user_key());
CREATE POLICY "Visitors remove their own favourites" ON public.favourites FOR DELETE TO anon, authenticated
  USING (user_id = public.request_user_key());

INSERT INTO public.stops (id, name, landmark) VALUES
  ('s01', 'GLA University Main Gate', 'NH-19, Chaumuha'),
  ('s02', 'Chaumuha Bus Stand', 'NH-19'),
  ('s03', 'Akbarpur Crossing', 'Agra–Delhi Highway'),
  ('s04', 'Chhatikara Crossing', 'Vrindavan Turn'),
  ('s05', 'Prem Mandir Gate', 'Raman Reti'),
  ('s06', 'ISKCON Temple Gate', 'Bhaktivedanta Swami Marg'),
  ('s07', 'Akshay Patra Temple', 'Chhatikara Road'),
  ('s08', 'Highway Plaza / Mandi Chauraha', 'NH-19'),
  ('s09', 'Goverdhan Chauraha', 'Main Bus Stop'),
  ('s10', 'Bhuteshwar Railway Station', 'Station Road'),
  ('s11', 'Mathura Junction', 'Platform 1 Gate'),
  ('s12', 'Krishna Janmabhoomi Gate', 'Deeg Gate')
ON CONFLICT DO NOTHING;

INSERT INTO public.routes (id, label, fare_note) VALUES
  ('r1', 'Route 1 • GLA Campus → Mathura Junction (Station Express)', 'Shared auto/bus ₹40 per seat • Reserved auto ₹350'),
  ('r2', 'Route 2 • Mathura Junction → GLA Campus (Campus Return)', 'Shared auto/bus ₹40 per seat • Reserved auto ₹350'),
  ('r3', 'Route 3 • GLA Campus → Vrindavan (Temple Darshan)', 'Shared auto ₹30 per seat • Reserved auto ₹250'),
  ('r4', 'Route 4 • Vrindavan → GLA Campus (Evening Return)', 'Shared auto ₹30 per seat • Reserved auto ₹250'),
  ('r5', 'Route 5 • Vrindavan → Mathura City Connector', 'Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹200'),
  ('r6', 'Route 6 • Mathura City → Vrindavan Connector', 'Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹220')
ON CONFLICT DO NOTHING;

INSERT INTO public.route_stops (route_id, stop_id, sequence)
SELECT v.route_id, s.stop_id, s.seq::int
FROM (VALUES
  ('r1', ARRAY['s01','s02','s03','s04','s08','s09','s10','s11']),
  ('r2', ARRAY['s11','s10','s09','s08','s04','s03','s02','s01']),
  ('r3', ARRAY['s01','s02','s03','s04','s07','s05','s06']),
  ('r4', ARRAY['s06','s05','s07','s04','s03','s02','s01']),
  ('r5', ARRAY['s06','s05','s04','s08','s12','s10','s11']),
  ('r6', ARRAY['s11','s10','s12','s09','s08','s04','s07','s05'])
) AS v(route_id, stops)
CROSS JOIN LATERAL unnest(v.stops) WITH ORDINALITY AS s(stop_id, seq)
ON CONFLICT DO NOTHING;

INSERT INTO public.departures (route_id, weekday, "time")
SELECT v.route_id, d.weekday, t.slot
FROM (VALUES
  ('r1', false, ARRAY['06:30','07:30','08:30','10:00','12:00','14:00','16:00','17:15','18:30','20:00']),
  ('r1', true,  ARRAY['07:00','08:30','10:00','12:00','14:00','16:00','18:00','20:00']),
  ('r2', false, ARRAY['06:45','07:45','09:00','11:00','13:00','15:00','16:30','18:00','19:15','20:30']),
  ('r2', true,  ARRAY['07:15','09:00','11:00','13:00','15:00','17:00','19:00','20:30']),
  ('r3', false, ARRAY['06:30','08:00','09:30','11:00','13:00','15:00','16:30','17:45','19:00']),
  ('r3', true,  ARRAY['06:30','07:30','09:00','10:30','12:00','14:00','16:00','17:30','19:00']),
  ('r4', false, ARRAY['07:30','09:00','10:30','12:30','14:30','16:00','17:30','19:00','20:30']),
  ('r4', true,  ARRAY['07:30','09:00','11:00','13:00','15:00','17:00','18:30','20:00','20:30']),
  ('r5', false, ARRAY['06:40','08:10','09:40','11:10','13:10','15:10','17:10','18:40','20:10']),
  ('r5', true,  ARRAY['06:40','08:10','09:40','11:40','13:40','15:40','17:40','19:40']),
  ('r6', false, ARRAY['06:50','08:20','09:50','11:20','13:20','15:20','17:20','18:50','20:20']),
  ('r6', true,  ARRAY['06:50','08:20','10:20','12:20','14:20','16:20','18:20','20:20'])
) AS v(route_id, weekend, slots)
CROSS JOIN LATERAL unnest(v.slots) AS t(slot)
JOIN (VALUES ('Mon', false), ('Tue', false), ('Wed', false), ('Thu', false), ('Fri', false), ('Sat', true), ('Sun', true)) AS d(weekday, weekend)
  ON d.weekend = v.weekend
ON CONFLICT DO NOTHING;
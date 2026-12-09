-- Public Transport Helper — Complete 5-Table PostgreSQL / Supabase Setup
-- Normalized relational schema + RLS policies + Multi-city seed data
-- (Mathura-Vrindavan, Jaipur, Delhi NCR, Agra)

-- 1. Tables
CREATE TABLE IF NOT EXISTS public.stops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  landmark TEXT NOT NULL CHECK (char_length(landmark) BETWEEN 1 AND 60)
);

CREATE TABLE IF NOT EXISTS public.routes (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  fare_note TEXT NOT NULL CHECK (char_length(fare_note) >= 1)
);

CREATE TABLE IF NOT EXISTS public.route_stops (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  stop_id TEXT NOT NULL REFERENCES public.stops(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  UNIQUE (route_id, sequence),
  UNIQUE (route_id, stop_id)
);

CREATE TABLE IF NOT EXISTS public.departures (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  weekday TEXT NOT NULL CHECK (weekday IN ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  time TEXT NOT NULL CHECK (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  UNIQUE (route_id, weekday, time)
);

CREATE TABLE IF NOT EXISTS public.favourites (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL CHECK (char_length(user_id) >= 1),
  route_id TEXT NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  UNIQUE (user_id, route_id)
);

-- 2. Helper for visitor-scoped favourites header (`x-pth-user`)
CREATE OR REPLACE FUNCTION public.request_user_key()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    current_setting('request.headers', true)::json ->> 'x-pth-user',
    ''
  );
$$;

-- 3. Row Level Security (RLS)
ALTER TABLE public.stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read stops" ON public.stops;
CREATE POLICY "Public read stops" ON public.stops FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert stops" ON public.stops;
CREATE POLICY "Public insert stops" ON public.stops FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read routes" ON public.routes;
CREATE POLICY "Public read routes" ON public.routes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert routes" ON public.routes;
CREATE POLICY "Public insert routes" ON public.routes FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read route_stops" ON public.route_stops;
CREATE POLICY "Public read route_stops" ON public.route_stops FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert route_stops" ON public.route_stops;
CREATE POLICY "Public insert route_stops" ON public.route_stops FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read departures" ON public.departures;
CREATE POLICY "Public read departures" ON public.departures FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert departures" ON public.departures;
CREATE POLICY "Public insert departures" ON public.departures FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Own favourites select" ON public.favourites;
CREATE POLICY "Own favourites select" ON public.favourites
  FOR SELECT USING (user_id = public.request_user_key());

DROP POLICY IF EXISTS "Own favourites insert" ON public.favourites;
CREATE POLICY "Own favourites insert" ON public.favourites
  FOR INSERT WITH CHECK (user_id = public.request_user_key());

DROP POLICY IF EXISTS "Own favourites delete" ON public.favourites;
CREATE POLICY "Own favourites delete" ON public.favourites
  FOR DELETE USING (user_id = public.request_user_key());

-- 4. Multi-City Seed Data
INSERT INTO public.stops (id, name, landmark) VALUES
  -- Mathura-Vrindavan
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
  ('s12', 'Krishna Janmabhoomi Gate', 'Deeg Gate'),
  -- Jaipur
  ('jp_s01', 'Sindhi Camp Bus Stand', 'Station Road, Jaipur'),
  ('jp_s02', 'Jaipur Junction', 'Main Railway Entry'),
  ('jp_s03', 'MI Road / Panch Batti', 'City Centre'),
  ('jp_s04', 'Badi Chaupar Metro', 'Walled City Pink Gate'),
  ('jp_s05', 'Hawa Mahal Gate', 'Sireh Deori Bazar'),
  ('jp_s06', 'Jal Mahal', 'Amer Road'),
  ('jp_s07', 'Amber Fort', 'Suraj Pol Gate'),
  ('jp_s08', 'Bapu Nagar / University', 'JLN Marg'),
  ('jp_s09', 'Malviya Nagar / WTP', 'Gaurav Tower Marg'),
  ('jp_s10', 'Mansarovar Metro', 'New Sanganer Road'),
  -- Delhi NCR
  ('dl_s01', 'New Delhi Railway Station', 'Ajmeri Gate'),
  ('dl_s02', 'Rajiv Chowk / Connaught Place', 'Central Metro Interchange'),
  ('dl_s03', 'Kashmere Gate ISBT', 'Ring Road Terminal'),
  ('dl_s04', 'Chandni Chowk', 'Red Fort Approach'),
  ('dl_s05', 'India Gate', 'Kartavya Path Circle'),
  ('dl_s06', 'AIIMS Metro', 'Aurobindo Marg'),
  ('dl_s07', 'Hauz Khas Metro', 'Outer Ring Road'),
  ('dl_s08', 'Noida Sector 18', 'Atta Market Metro'),
  ('dl_s09', 'Anand Vihar ISBT', 'East Delhi Terminal'),
  ('dl_s10', 'Cyber City Gurugram', 'NH-48 Rapid Metro'),
  -- Agra
  ('ag_s01', 'Agra Cantt Railway Station', 'Station Road'),
  ('ag_s02', 'Idgah Bus Stand', 'Idgah Colony'),
  ('ag_s03', 'Agra Fort', 'Amar Singh Gate'),
  ('ag_s04', 'Taj Mahal East Gate', 'Shilpgram Road'),
  ('ag_s05', 'Fatehabad Road', 'Taj Nagari Metro'),
  ('ag_s06', 'Sanjay Place', 'MG Road Commercial Hub'),
  ('ag_s07', 'Raja Ki Mandi', 'MG Road Station'),
  ('ag_s08', 'Bhagwan Talkies', 'NH-19 Crossing'),
  ('ag_s09', 'Sikandra', 'Agra–Mathura NH-19')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.routes (id, label, fare_note) VALUES
  -- Mathura-Vrindavan
  ('r1', 'Route 1 • GLA Campus → Mathura Junction (Station Express)', 'Shared auto/bus ₹40 per seat • Reserved auto ₹350'),
  ('r2', 'Route 2 • Mathura Junction → GLA Campus (Campus Return)', 'Shared auto/bus ₹40 per seat • Reserved auto ₹350'),
  ('r3', 'Route 3 • GLA Campus → Vrindavan (Temple Darshan)', 'Shared auto ₹30 per seat • Reserved auto ₹250'),
  ('r4', 'Route 4 • Vrindavan → GLA Campus (Evening Return)', 'Shared auto ₹30 per seat • Reserved auto ₹250'),
  ('r5', 'Route 5 • Vrindavan → Mathura City Connector', 'Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹200'),
  ('r6', 'Route 6 • Mathura City → Vrindavan Connector', 'Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹220'),
  -- Jaipur
  ('jp_r1', 'Route J1 • Sindhi Camp → Amber Fort (Heritage AC Bus)', 'Shared bus ₹30 per seat • Reserved auto ₹280'),
  ('jp_r2', 'Route J2 • Jaipur Junction → Hawa Mahal (Pink Line Metro + Walk)', 'Shared metro ₹20 per seat • Reserved auto ₹180'),
  ('jp_r3', 'Route J3 • Jaipur Junction → Hawa Mahal (Walled City Shared Auto)', 'Shared auto ₹25 per seat • Reserved auto ₹160'),
  ('jp_r4', 'Route J4 • Jaipur Junction → Malviya Nagar WTP (JLN Express Bus)', 'Shared bus ₹25 per seat • Reserved auto ₹260'),
  ('jp_r5', 'Route J5 • Mansarovar → Badi Chaupar (Metro Corridor)', 'Shared metro ₹25 per seat • Reserved auto ₹240'),
  ('jp_r6', 'Route J6 • Hawa Mahal → Amber Fort (E-Rickshaw Heritage Loop)', 'Shared e-rickshaw ₹20 per seat • Reserved auto ₹170'),
  -- Delhi NCR
  ('dl_r1', 'Route D1 • Kashmere Gate → Hauz Khas (Yellow Line Metro)', 'Shared metro ₹40 per seat • Reserved auto ₹380'),
  ('dl_r2', 'Route D2 • New Delhi Stn → India Gate (DTC City Bus 405)', 'Shared bus ₹15 per seat • Reserved auto ₹180'),
  ('dl_r3', 'Route D3 • Rajiv Chowk → Noida Sec 18 (Blue Line Metro)', 'Shared metro ₹40 per seat • Reserved auto ₹350'),
  ('dl_r4', 'Route D4 • Hauz Khas → Cyber City Gurugram (Express Shuttle)', 'Shared bus ₹50 per seat • Reserved auto ₹420'),
  ('dl_r5', 'Route D5 • New Delhi Stn → Chandni Chowk (E-Rickshaw Feeder)', 'Shared e-rickshaw ₹20 per seat • Reserved auto ₹120'),
  ('dl_r6', 'Route D6 • Rajiv Chowk → Anand Vihar ISBT (Shared Auto / Bus)', 'Shared auto ₹35 per seat • Reserved auto ₹320'),
  -- Agra
  ('ag_r1', 'Route A1 • Agra Cantt → Taj East Gate (City Bus Loop)', 'Shared bus ₹20 per seat • Reserved auto ₹180'),
  ('ag_r2', 'Route A2 • Agra Cantt → Taj East Gate (Shared Auto Express)', 'Shared auto ₹30 per seat • Reserved auto ₹170'),
  ('ag_r3', 'Route A3 • Taj East Gate → Sikandra (Agra Metro Priority)', 'Shared metro ₹30 per seat • Reserved auto ₹300'),
  ('ag_r4', 'Route A4 • Agra Fort → Taj East Gate (E-Rickshaw Heritage)', 'Shared e-rickshaw ₹15 per seat • Reserved auto ₹100'),
  ('ag_r5', 'Route A5 • Idgah Bus Stand → Sikandra (MG Road Bus)', 'Shared bus ₹25 per seat • Reserved auto ₹240')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.route_stops (route_id, stop_id, sequence) VALUES
  ('r1', 's01', 1), ('r1', 's02', 2), ('r1', 's03', 3), ('r1', 's04', 4), ('r1', 's08', 5), ('r1', 's09', 6), ('r1', 's10', 7), ('r1', 's11', 8),
  ('r2', 's11', 1), ('r2', 's10', 2), ('r2', 's09', 3), ('r2', 's08', 4), ('r2', 's04', 5), ('r2', 's03', 6), ('r2', 's02', 7), ('r2', 's01', 8),
  ('r3', 's01', 1), ('r3', 's02', 2), ('r3', 's03', 3), ('r3', 's04', 4), ('r3', 's07', 5), ('r3', 's05', 6), ('r3', 's06', 7),
  ('r4', 's06', 1), ('r4', 's05', 2), ('r4', 's07', 3), ('r4', 's04', 4), ('r4', 's03', 5), ('r4', 's02', 6), ('r4', 's01', 7),
  ('r5', 's06', 1), ('r5', 's05', 2), ('r5', 's04', 3), ('r5', 's08', 4), ('r5', 's12', 5), ('r5', 's10', 6), ('r5', 's11', 7),
  ('r6', 's11', 1), ('r6', 's10', 2), ('r6', 's12', 3), ('r6', 's09', 4), ('r6', 's08', 5), ('r6', 's04', 6), ('r6', 's07', 7), ('r6', 's05', 8),
  ('jp_r1', 'jp_s01', 1), ('jp_r1', 'jp_s03', 2), ('jp_r1', 'jp_s04', 3), ('jp_r1', 'jp_s05', 4), ('jp_r1', 'jp_s06', 5), ('jp_r1', 'jp_s07', 6),
  ('jp_r2', 'jp_s02', 1), ('jp_r2', 'jp_s01', 2), ('jp_r2', 'jp_s04', 3), ('jp_r2', 'jp_s05', 4),
  ('jp_r3', 'jp_s02', 1), ('jp_r3', 'jp_s03', 2), ('jp_r3', 'jp_s05', 3),
  ('jp_r4', 'jp_s02', 1), ('jp_r4', 'jp_s03', 2), ('jp_r4', 'jp_s08', 3), ('jp_r4', 'jp_s09', 4),
  ('jp_r5', 'jp_s10', 1), ('jp_r5', 'jp_s02', 2), ('jp_r5', 'jp_s01', 3), ('jp_r5', 'jp_s04', 4),
  ('jp_r6', 'jp_s05', 1), ('jp_r6', 'jp_s06', 2), ('jp_r6', 'jp_s07', 3),
  ('dl_r1', 'dl_s03', 1), ('dl_r1', 'dl_s04', 2), ('dl_r1', 'dl_s01', 3), ('dl_r1', 'dl_s02', 4), ('dl_r1', 'dl_s06', 5), ('dl_r1', 'dl_s07', 6),
  ('dl_r2', 'dl_s01', 1), ('dl_r2', 'dl_s02', 2), ('dl_r2', 'dl_s05', 3), ('dl_r2', 'dl_s06', 4),
  ('dl_r3', 'dl_s02', 1), ('dl_r3', 'dl_s05', 2), ('dl_r3', 'dl_s08', 3),
  ('dl_r4', 'dl_s07', 1), ('dl_r4', 'dl_s10', 2),
  ('dl_r5', 'dl_s01', 1), ('dl_r5', 'dl_s04', 2), ('dl_r5', 'dl_s03', 3),
  ('dl_r6', 'dl_s02', 1), ('dl_r6', 'dl_s08', 2), ('dl_r6', 'dl_s09', 3),
  ('ag_r1', 'ag_s01', 1), ('ag_r1', 'ag_s02', 2), ('ag_r1', 'ag_s03', 3), ('ag_r1', 'ag_s05', 4), ('ag_r1', 'ag_s04', 5),
  ('ag_r2', 'ag_s01', 1), ('ag_r2', 'ag_s05', 2), ('ag_r2', 'ag_s04', 3),
  ('ag_r3', 'ag_s04', 1), ('ag_r3', 'ag_s05', 2), ('ag_r3', 'ag_s03', 3), ('ag_r3', 'ag_s06', 4), ('ag_r3', 'ag_s08', 5), ('ag_r3', 'ag_s09', 6),
  ('ag_r4', 'ag_s03', 1), ('ag_r4', 'ag_s04', 2),
  ('ag_r5', 'ag_s02', 1), ('ag_r5', 'ag_s07', 2), ('ag_r5', 'ag_s06', 3), ('ag_r5', 'ag_s08', 4), ('ag_r5', 'ag_s09', 5)
ON CONFLICT (route_id, sequence) DO NOTHING;

-- Sample static departures across all routes (Mon-Sun)
INSERT INTO public.departures (route_id, weekday, time)
SELECT r.id, d.weekday, t.time
FROM public.routes r
CROSS JOIN (VALUES ('Mon'), ('Tue'), ('Wed'), ('Thu'), ('Fri'), ('Sat'), ('Sun')) AS d(weekday)
CROSS JOIN (VALUES ('06:30'), ('08:00'), ('09:30'), ('11:00'), ('13:00'), ('15:00'), ('17:00'), ('19:00'), ('20:30')) AS t(time)
ON CONFLICT (route_id, weekday, time) DO NOTHING;

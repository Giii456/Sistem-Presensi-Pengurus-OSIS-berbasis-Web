ALTER TABLE public.pengurus_osis 
ADD COLUMN IF NOT EXISTS status_aktif BOOLEAN DEFAULT true NOT NULL;

UPDATE public.pengurus_osis 
SET status_aktif = true 
WHERE status_aktif IS NULL;

ALTER TABLE public.pengurus_osis ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access for pengurus_osis" ON public.pengurus_osis;
CREATE POLICY "Allow public read access for pengurus_osis"
    ON public.pengurus_osis
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow public insert access for pengurus_osis" ON public.pengurus_osis;
CREATE POLICY "Allow public insert access for pengurus_osis"
    ON public.pengurus_osis
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update access for pengurus_osis" ON public.pengurus_osis;
CREATE POLICY "Allow public update access for pengurus_osis"
    ON public.pengurus_osis
    FOR UPDATE
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.pengurus_osis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama TEXT NOT NULL,
    nis TEXT UNIQUE NOT NULL,
    jabatan TEXT NOT NULL,
    face_descriptor JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pengurus_osis_nis ON public.pengurus_osis(nis);
CREATE INDEX IF NOT EXISTS idx_pengurus_osis_created_at ON public.pengurus_osis(created_at DESC);

COMMENT ON TABLE public.pengurus_osis IS 'Menyimpan profil pengurus OSIS beserta embedding biometrik wajah 128-dimensi';
COMMENT ON COLUMN public.pengurus_osis.id IS 'Primary Key UUID unik otomatis di-generate oleh gen_random_uuid()';
COMMENT ON COLUMN public.pengurus_osis.nama IS 'Nama lengkap pengurus OSIS';
COMMENT ON COLUMN public.pengurus_osis.nis IS 'Nomor Induk Siswa unik sebagai pengenal';
COMMENT ON COLUMN public.pengurus_osis.jabatan IS 'Posisi atau jabatan pengurus dalam struktur OSIS';
COMMENT ON COLUMN public.pengurus_osis.face_descriptor IS 'Embedding vektor 128 dimensi float dari face-api.js dalam format JSONB array';
COMMENT ON COLUMN public.pengurus_osis.created_at IS 'Timestamp pendaftaran dibuat';

ALTER TABLE public.pengurus_osis ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access for pengurus_osis"
    ON public.pengurus_osis
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public insert access for pengurus_osis"
    ON public.pengurus_osis
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access for pengurus_osis"
    ON public.pengurus_osis
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public delete access for pengurus_osis"
    ON public.pengurus_osis
    FOR DELETE
    USING (true);

DO $$BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'pengurus_osis'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pengurus_osis;
  END IF;
END
$$;

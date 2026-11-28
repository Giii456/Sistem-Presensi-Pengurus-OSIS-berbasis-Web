CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.pengurus_osis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama TEXT NOT NULL,
    nis TEXT UNIQUE NOT NULL,
    jabatan TEXT NOT NULL,
    face_descriptor JSONB DEFAULT '[]'::jsonb,
    status_aktif BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

DO $$BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'pengurus_osis' AND column_name = 'status_aktif'
  ) THEN
    ALTER TABLE public.pengurus_osis ADD COLUMN status_aktif BOOLEAN DEFAULT true NOT NULL;
  END IF;

  ALTER TABLE public.pengurus_osis ALTER COLUMN face_descriptor DROP NOT NULL;
END
$$;

CREATE INDEX IF NOT EXISTS idx_pengurus_osis_nis ON public.pengurus_osis(nis);
CREATE INDEX IF NOT EXISTS idx_pengurus_osis_status_aktif ON public.pengurus_osis(status_aktif);
CREATE INDEX IF NOT EXISTS idx_pengurus_osis_created_at ON public.pengurus_osis(created_at DESC);

COMMENT ON TABLE public.pengurus_osis IS 'Tabel data identitas pengurus OSIS dan biometrik wajah 128 dimensi';

CREATE TABLE IF NOT EXISTS public.kegiatan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_kegiatan TEXT NOT NULL,
    deskripsi TEXT,
    tanggal DATE NOT NULL,
    jam_mulai TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'Akan Datang' CHECK (status IN ('Akan Datang', 'Berlangsung', 'Selesai')),
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

DO $$BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_schema = 'public' AND table_name = 'kegiatan' AND constraint_name = 'kegiatan_status_check'
  ) THEN
    ALTER TABLE public.kegiatan DROP CONSTRAINT kegiatan_status_check;
  END IF;

  ALTER TABLE public.kegiatan 
    ADD CONSTRAINT chk_kegiatan_status 
    CHECK (status IN ('Akan Datang', 'Berlangsung', 'Selesai', 'draft', 'aktif', 'selesai'));
EXCEPTION
  WHEN OTHERS THEN NULL;
END
$$;

CREATE INDEX IF NOT EXISTS idx_kegiatan_tanggal ON public.kegiatan(tanggal);
CREATE INDEX IF NOT EXISTS idx_kegiatan_status ON public.kegiatan(status);
CREATE INDEX IF NOT EXISTS idx_kegiatan_tanggal_status ON public.kegiatan(tanggal, status);

COMMENT ON TABLE public.kegiatan IS 'Tabel agenda kegiatan dan rapat OSIS untuk sesi presensi wajah';

CREATE TABLE IF NOT EXISTS public.presensi_kegiatan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kegiatan_id UUID NOT NULL REFERENCES public.kegiatan(id) ON DELETE CASCADE,
    pengurus_id UUID NOT NULL REFERENCES public.pengurus_osis(id) ON DELETE CASCADE,
    waktu_hadir TIMESTAMPTZ DEFAULT now() NOT NULL,
    status_kehadiran TEXT NOT NULL DEFAULT 'Hadir' CHECK (status_kehadiran IN ('Hadir', 'Izin', 'Alpha')),
    face_similarity FLOAT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    CONSTRAINT unique_presensi_per_kegiatan UNIQUE (kegiatan_id, pengurus_id)
);

CREATE INDEX IF NOT EXISTS idx_presensi_kegiatan_kegiatan_id ON public.presensi_kegiatan(kegiatan_id);
CREATE INDEX IF NOT EXISTS idx_presensi_kegiatan_pengurus_id ON public.presensi_kegiatan(pengurus_id);
CREATE INDEX IF NOT EXISTS idx_presensi_kegiatan_waktu_hadir ON public.presensi_kegiatan(waktu_hadir DESC);

COMMENT ON TABLE public.presensi_kegiatan IS 'Tabel rekap kehadiran pengurus per sesi kegiatan OSIS dengan akurasi wajah';

CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin')),
    is_active BOOLEAN DEFAULT true NOT NULL,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_users_email ON public.admin_users(email);

INSERT INTO public.admin_users (nama, email, password_hash, role)
VALUES (
    'Admin OSIS IP3A',
    'osisip3a@gmail.com',
    crypt('mu25aniya', gen_salt('bf')),
    'super_admin'
)
ON CONFLICT (email) 
DO UPDATE SET password_hash = crypt('mu25aniya', gen_salt('bf')), role = 'super_admin';

INSERT INTO public.admin_users (nama, email, password_hash, role)
VALUES (
    'Administrator Utama OSIS',
    'admin@osis.sch.id',
    crypt('admin123', gen_salt('bf')),
    'super_admin'
)
ON CONFLICT (email) DO NOTHING;

CREATE OR REPLACE FUNCTION public.verify_admin_credentials(p_email TEXT, p_password TEXT)
RETURNS TABLE (
    id UUID,
    nama TEXT,
    email TEXT,
    role TEXT,
    is_active BOOLEAN
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$BEGIN
    RETURN QUERY
    SELECT a.id, a.nama, a.email, a.role, a.is_active
    FROM public.admin_users a
    WHERE lower(a.email) = lower(p_email)
      AND a.is_active = true
      AND (
          a.password_hash = crypt(p_password, a.password_hash)
          OR a.password_hash = p_password
      );

    UPDATE public.admin_users
    SET last_login = now()
    WHERE lower(admin_users.email) = lower(p_email);
END;
$$;

ALTER TABLE public.pengurus_osis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presensi_kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pengurus_osis_all_access" ON public.pengurus_osis;
CREATE POLICY "pengurus_osis_all_access"
    ON public.pengurus_osis
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "kegiatan_all_access" ON public.kegiatan;
CREATE POLICY "kegiatan_all_access"
    ON public.kegiatan
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "presensi_kegiatan_all_access" ON public.presensi_kegiatan;
CREATE POLICY "presensi_kegiatan_all_access"
    ON public.presensi_kegiatan
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "admin_users_select_policy" ON public.admin_users;
CREATE POLICY "admin_users_select_policy"
    ON public.admin_users
    FOR SELECT
    USING (true);

DO $$BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'presensi_kegiatan'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.presensi_kegiatan;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'kegiatan'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kegiatan;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'pengurus_osis'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pengurus_osis;
  END IF;
EXCEPTION
  WHEN OTHERS THEN NULL;
END
$$;

INSERT INTO public.kegiatan (nama_kegiatan, deskripsi, tanggal, jam_mulai, jam_selesai, status)
SELECT 
    'Rapat Pleno Proker Dies Natalis',
    'Pembahasan rancangan anggaran, kepanitiaan, dan jadwal pelaksanaan Dies Natalis.',
    CURRENT_DATE,
    '08:00:00'::time,
    '11:30:00'::time,
    'Berlangsung'
WHERE NOT EXISTS (SELECT 1 FROM public.kegiatan LIMIT 1);

INSERT INTO public.kegiatan (nama_kegiatan, deskripsi, tanggal, jam_mulai, jam_selesai, status)
SELECT 
    'Latihan Dasar Kepemimpinan (LDKS)',
    'Pembekalan materi kepemimpinan dan manajemen organisasi bagi calon pengurus baru.',
    CURRENT_DATE + INTERVAL '3 days',
    '07:30:00'::time,
    '15:00:00'::time,
    'Akan Datang'
WHERE NOT EXISTS (SELECT 1 FROM public.kegiatan WHERE nama_kegiatan LIKE 'Latihan Dasar%');

INSERT INTO public.kegiatan (nama_kegiatan, deskripsi, tanggal, jam_mulai, jam_selesai, status)
SELECT 
    'Evaluasi Mingguan Sekbid OSIS',
    'Rekapitulasi pelaksanaan program kerja mingguan setiap seksi bidang.',
    CURRENT_DATE - INTERVAL '2 days',
    '13:30:00'::time,
    '15:30:00'::time,
    'Selesai'
WHERE NOT EXISTS (SELECT 1 FROM public.kegiatan WHERE nama_kegiatan LIKE 'Evaluasi Mingguan%');

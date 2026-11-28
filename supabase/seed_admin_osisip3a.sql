CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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

INSERT INTO public.admin_users (nama, email, password_hash, role, is_active)
VALUES (
    'Admin OSIS IP3A',
    'osisip3a@gmail.com',
    crypt('mu25aniya', gen_salt('bf')),
    'super_admin',
    true
)
ON CONFLICT (email) 
DO UPDATE SET 
    nama = 'Admin OSIS IP3A',
    password_hash = crypt('mu25aniya', gen_salt('bf')),
    role = 'super_admin',
    is_active = true;

DO $$BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_profiles') THEN
        UPDATE public.user_profiles
        SET role = 'super_admin'
        WHERE lower(email) = 'osisip3a@gmail.com';
    END IF;
END
$$;

SELECT id, nama, email, role, is_active, created_at 
FROM public.admin_users 
WHERE email = 'osisip3a@gmail.com';

-- Schéma PostgreSQL / Supabase pour MégafixaEduc Pro
-- Exécutez ce script dans l'éditeur SQL de Supabase si vous utilisez Supabase via REST API (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).
-- Si vous connectez Supabase via PostgreSQL direct (SUPABASE_PG_HOST, SUPABASE_PG_USER, SUPABASE_PG_PASSWORD, SUPABASE_PG_DB),
-- l'application applique ce schéma automatiquement au premier accès.

CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  nom TEXT,
  role TEXT DEFAULT 'admin',
  school_id INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.schools (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  code_ecole TEXT,
  email TEXT,
  telephone TEXT,
  adresse TEXT,
  pays TEXT,
  devise TEXT,
  plan_abonnement TEXT,
  statut_abonnement TEXT,
  date_fin_abonnement TEXT,
  subscription_key TEXT,
  payload_json TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.school_requests (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  nom_ecole TEXT NOT NULL,
  email_ecole TEXT,
  demandeur_nom TEXT NOT NULL,
  demandeur_email TEXT NOT NULL,
  demandeur_telephone TEXT NOT NULL,
  plan_souhaite TEXT,
  statut TEXT NOT NULL,
  school_id INTEGER,
  motif_rejet TEXT,
  payload_json TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price DOUBLE PRECISION DEFAULT 0,
  period TEXT,
  type TEXT,
  color TEXT,
  is_recommended INTEGER DEFAULT 0,
  student_limit INTEGER,
  staff_limit INTEGER,
  features_json TEXT,
  payload_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.super_admin_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.deleted_school_archives (
  id INTEGER PRIMARY KEY,
  original_school_id INTEGER,
  nom TEXT NOT NULL,
  code_ecole TEXT,
  deleted_by TEXT,
  reason TEXT,
  snapshot_json TEXT NOT NULL,
  deleted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cloud_checkpoints (
  id TEXT PRIMARY KEY,
  version BIGINT NOT NULL DEFAULT 1,
  encoding TEXT NOT NULL DEFAULT 'gzip-base64',
  checksum TEXT NOT NULL,
  payload TEXT NOT NULL,
  school_count INTEGER NOT NULL DEFAULT 0,
  non_default_school_count INTEGER NOT NULL DEFAULT 0,
  user_count INTEGER NOT NULL DEFAULT 0,
  non_test_user_count INTEGER NOT NULL DEFAULT 0,
  student_count INTEGER NOT NULL DEFAULT 0,
  request_count INTEGER NOT NULL DEFAULT 0,
  super_admin_customized BOOLEAN NOT NULL DEFAULT FALSE,
  super_admin_config_updated_at TEXT,
  has_real_data BOOLEAN NOT NULL DEFAULT FALSE,
  build_id TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cloud_backup_snapshots (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL,
  label TEXT,
  backup_type TEXT NOT NULL,
  format TEXT NOT NULL,
  checksum_sha256 TEXT,
  size_bytes INTEGER DEFAULT 0,
  payload TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_licenses (
  id INTEGER PRIMARY KEY,
  license_key TEXT NOT NULL UNIQUE,
  client_email TEXT,
  school_id INTEGER,
  plan TEXT,
  status TEXT DEFAULT 'active',
  expires_at TEXT,
  payload_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_transactions (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  email TEXT,
  school_name TEXT,
  amount DOUBLE PRECISION DEFAULT 0,
  status TEXT DEFAULT 'pending',
  operator TEXT,
  payload_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.super_admin_notifications (
  id INTEGER PRIMARY KEY,
  type TEXT,
  school_code TEXT,
  titre TEXT NOT NULL,
  message TEXT,
  lu INTEGER DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.saas_audit_logs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER,
  action TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sécurité Supabase : activer RLS sur toutes les tables (accès réservé au backend via service_role)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deleted_school_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_backup_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_audit_logs ENABLE ROW LEVEL SECURITY;

-- Autoriser explicitement le rôle serveur (service_role / clé secrète) à lire et écrire ces tables
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;


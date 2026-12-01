BEGIN;

-- =========================================================
-- 1. PENGADUAN MASYARAKAT
-- =========================================================

CREATE TABLE public.pengaduan_masyarakat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  tracking_code_hash TEXT NOT NULL UNIQUE
    CHECK (tracking_code_hash ~ '^[a-f0-9]{64}$'),

  category TEXT NOT NULL CHECK (
    category IN (
      'pelayanan_nikah',
      'pelayanan_rujuk',
      'wakaf',
      'zakat',
      'kemasjidan',
      'bimbingan_perkawinan',
      'administrasi',
      'perilaku_petugas',
      'lainnya'
    )
  ),

  subject TEXT NOT NULL
    CHECK (char_length(btrim(subject)) BETWEEN 5 AND 200),

  description TEXT NOT NULL
    CHECK (char_length(btrim(description)) BETWEEN 10 AND 10000),

  is_anonymous BOOLEAN NOT NULL DEFAULT TRUE,

  status TEXT NOT NULL DEFAULT 'diterima'
    CHECK (
      status IN (
        'diterima',
        'diverifikasi',
        'diproses',
        'selesai',
        'ditolak'
      )
    ),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pengaduan_created
ON public.pengaduan_masyarakat(created_at DESC);

CREATE INDEX idx_pengaduan_status
ON public.pengaduan_masyarakat(status, created_at DESC);

CREATE INDEX idx_pengaduan_category
ON public.pengaduan_masyarakat(category);

-- =========================================================
-- 2. IDENTITAS PELAPOR: TERPISAH DAN PRIVAT
-- =========================================================

CREATE TABLE public.pengaduan_private (
  complaint_id UUID PRIMARY KEY
    REFERENCES public.pengaduan_masyarakat(id)
    ON DELETE CASCADE,

  complainant_name TEXT
    CHECK (
      complainant_name IS NULL
      OR char_length(btrim(complainant_name)) BETWEEN 2 AND 150
    ),

  contact_phone TEXT
    CHECK (
      contact_phone IS NULL
      OR char_length(btrim(contact_phone)) BETWEEN 8 AND 25
    ),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT pengaduan_private_contact_required
    CHECK (
      complainant_name IS NOT NULL
      OR contact_phone IS NOT NULL
    )
);

-- =========================================================
-- 3. RIWAYAT STATUS DAN TINDAK LANJUT
-- =========================================================

CREATE TABLE public.pengaduan_riwayat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  complaint_id UUID NOT NULL
    REFERENCES public.pengaduan_masyarakat(id)
    ON DELETE CASCADE,

  previous_status TEXT CHECK (
    previous_status IS NULL OR previous_status IN (
      'diterima',
      'diverifikasi',
      'diproses',
      'selesai',
      'ditolak'
    )
  ),

  new_status TEXT NOT NULL CHECK (
    new_status IN (
      'diterima',
      'diverifikasi',
      'diproses',
      'selesai',
      'ditolak'
    )
  ),

  public_message TEXT
    CHECK (
      public_message IS NULL
      OR char_length(public_message) <= 2000
    ),

  internal_note TEXT
    CHECK (
      internal_note IS NULL
      OR char_length(internal_note) <= 5000
    ),

  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pengaduan_history_complaint
ON public.pengaduan_riwayat(complaint_id, created_at DESC);

-- =========================================================
-- 4. SURVEI KEPUASAN MASYARAKAT
-- =========================================================

CREATE TABLE public.skm_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  service_type TEXT NOT NULL CHECK (
    service_type IN (
      'nikah',
      'rujuk',
      'wakaf',
      'zakat',
      'kemasjidan',
      'bimbingan_perkawinan',
      'konsultasi',
      'lainnya'
    )
  ),

  score_requirements SMALLINT NOT NULL
    CHECK (score_requirements BETWEEN 1 AND 4),

  score_procedure SMALLINT NOT NULL
    CHECK (score_procedure BETWEEN 1 AND 4),

  score_completion_time SMALLINT NOT NULL
    CHECK (score_completion_time BETWEEN 1 AND 4),

  score_cost SMALLINT NOT NULL
    CHECK (score_cost BETWEEN 1 AND 4),

  score_service_product SMALLINT NOT NULL
    CHECK (score_service_product BETWEEN 1 AND 4),

  score_staff_competence SMALLINT NOT NULL
    CHECK (score_staff_competence BETWEEN 1 AND 4),

  score_staff_behavior SMALLINT NOT NULL
    CHECK (score_staff_behavior BETWEEN 1 AND 4),

  score_complaint_handling SMALLINT NOT NULL
    CHECK (score_complaint_handling BETWEEN 1 AND 4),

  score_facilities SMALLINT NOT NULL
    CHECK (score_facilities BETWEEN 1 AND 4),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_skm_responses_created
ON public.skm_responses(created_at DESC);

CREATE INDEX idx_skm_responses_service
ON public.skm_responses(service_type, created_at DESC);

-- =========================================================
-- 5. UPDATED_AT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION public.pengaduan_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.pengaduan_set_updated_at()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER pengaduan_masyarakat_updated_at
BEFORE UPDATE ON public.pengaduan_masyarakat
FOR EACH ROW
EXECUTE FUNCTION public.pengaduan_set_updated_at();

CREATE TRIGGER pengaduan_private_updated_at
BEFORE UPDATE ON public.pengaduan_private
FOR EACH ROW
EXECUTE FUNCTION public.pengaduan_set_updated_at();

-- =========================================================
-- =========================================================
-- 5A. CONSISTENCY CHECK: ANONYMOUS VS PRIVATE IDENTITY
-- =========================================================

CREATE OR REPLACE FUNCTION public.pengaduan_enforce_identity_consistency()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_complaint_id UUID;
  v_is_anonymous BOOLEAN;
  v_has_private BOOLEAN;
BEGIN
  IF TG_TABLE_NAME = 'pengaduan_private'
     AND TG_OP = 'UPDATE'
     AND NEW.complaint_id IS DISTINCT FROM OLD.complaint_id
  THEN
    RAISE EXCEPTION 'Identitas tidak boleh dipindahkan ke laporan lain'
      USING ERRCODE = '23514';
  END IF;

  IF TG_TABLE_NAME = 'pengaduan_masyarakat' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN NULL;
    END IF;
    v_complaint_id := NEW.id;
  ELSE
    IF TG_OP = 'DELETE' THEN
      v_complaint_id := OLD.complaint_id;
    ELSE
      v_complaint_id := NEW.complaint_id;
    END IF;
  END IF;

  SELECT is_anonymous
  INTO v_is_anonymous
  FROM public.pengaduan_masyarakat
  WHERE id = v_complaint_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.pengaduan_private
    WHERE complaint_id = v_complaint_id
  )
  INTO v_has_private;

  IF v_is_anonymous AND v_has_private THEN
    RAISE EXCEPTION 'Laporan anonim tidak boleh memiliki identitas pelapor'
      USING ERRCODE = '23514';
  END IF;

  IF NOT v_is_anonymous AND NOT v_has_private THEN
    RAISE EXCEPTION 'Laporan nonanonim wajib memiliki identitas pelapor'
      USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.pengaduan_enforce_identity_consistency()
FROM PUBLIC, anon, authenticated, service_role;

CREATE CONSTRAINT TRIGGER pengaduan_identity_check
AFTER INSERT OR UPDATE OR DELETE
ON public.pengaduan_masyarakat
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.pengaduan_enforce_identity_consistency();

CREATE CONSTRAINT TRIGGER pengaduan_private_identity_check
AFTER INSERT OR UPDATE OR DELETE
ON public.pengaduan_private
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.pengaduan_enforce_identity_consistency();

-- =========================================================
-- 5B. ATOMIC PUBLIC COMPLAINT SUBMISSION
-- =========================================================

CREATE OR REPLACE FUNCTION public.submit_pengaduan(
  p_tracking_code_hash TEXT,
  p_category TEXT,
  p_subject TEXT,
  p_description TEXT,
  p_is_anonymous BOOLEAN,
  p_complainant_name TEXT,
  p_contact_phone TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_complaint_id UUID;
  v_name TEXT;
  v_phone TEXT;
  v_subject TEXT;
  v_description TEXT;
BEGIN
  IF p_is_anonymous IS NULL THEN
    RAISE EXCEPTION 'Pilihan anonimitas wajib diisi'
      USING ERRCODE = '22023';
  END IF;

  IF p_tracking_code_hash IS NULL
    OR p_tracking_code_hash !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'Hash kode pelacakan tidak valid'
      USING ERRCODE = '22023';
  END IF;

  IF p_category IS NULL OR p_category NOT IN (
    'pelayanan_nikah',
    'pelayanan_rujuk',
    'wakaf',
    'zakat',
    'kemasjidan',
    'bimbingan_perkawinan',
    'administrasi',
    'perilaku_petugas',
    'lainnya'
  ) THEN
    RAISE EXCEPTION 'Kategori pengaduan tidak valid'
      USING ERRCODE = '22023';
  END IF;

  v_subject := NULLIF(btrim(p_subject), '');
  v_description := NULLIF(btrim(p_description), '');

  IF v_subject IS NULL
    OR char_length(v_subject) NOT BETWEEN 5 AND 200
  THEN
    RAISE EXCEPTION 'Subjek harus terdiri dari 5 sampai 200 karakter'
      USING ERRCODE = '22023';
  END IF;

  IF v_description IS NULL
    OR char_length(v_description) NOT BETWEEN 10 AND 10000
  THEN
    RAISE EXCEPTION 'Isi pengaduan harus terdiri dari 10 sampai 10000 karakter'
      USING ERRCODE = '22023';
  END IF;

  v_name := NULLIF(btrim(p_complainant_name), '');
  v_phone := NULLIF(btrim(p_contact_phone), '');

  IF p_is_anonymous THEN
    IF v_name IS NOT NULL OR v_phone IS NOT NULL THEN
      RAISE EXCEPTION 'Identitas tidak boleh dikirim untuk laporan anonim'
        USING ERRCODE = '22023';
    END IF;
  ELSE
    IF v_name IS NULL AND v_phone IS NULL THEN
      RAISE EXCEPTION 'Nama atau nomor kontak wajib untuk laporan nonanonim'
        USING ERRCODE = '22023';
    END IF;

    IF v_name IS NOT NULL
      AND char_length(v_name) NOT BETWEEN 2 AND 150
    THEN
      RAISE EXCEPTION 'Nama pelapor harus terdiri dari 2 sampai 150 karakter'
        USING ERRCODE = '22023';
    END IF;

    IF v_phone IS NOT NULL
      AND char_length(v_phone) NOT BETWEEN 8 AND 25
    THEN
      RAISE EXCEPTION 'Nomor kontak harus terdiri dari 8 sampai 25 karakter'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  INSERT INTO public.pengaduan_masyarakat (
    tracking_code_hash,
    category,
    subject,
    description,
    is_anonymous
  )
  VALUES (
    p_tracking_code_hash,
    p_category,
    v_subject,
    v_description,
    p_is_anonymous
  )
  RETURNING id INTO v_complaint_id;

  IF NOT p_is_anonymous THEN
    INSERT INTO public.pengaduan_private (
      complaint_id,
      complainant_name,
      contact_phone
    )
    VALUES (
      v_complaint_id,
      v_name,
      v_phone
    );
  END IF;

  INSERT INTO public.pengaduan_riwayat (
    complaint_id,
    previous_status,
    new_status,
    public_message
  )
  VALUES (
    v_complaint_id,
    NULL,
    'diterima',
    'Pengaduan telah diterima dan menunggu verifikasi.'
  );

  RETURN v_complaint_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pengaduan(
  TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT
)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.submit_pengaduan(
  TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT
)
TO service_role;
-- =========================================================
-- 5C. ATOMIC STATUS TRANSITION AND AUDIT HISTORY
-- =========================================================

CREATE OR REPLACE FUNCTION public.update_status_pengaduan(
  p_complaint_id UUID,
  p_new_status TEXT,
  p_public_message TEXT DEFAULT NULL,
  p_internal_note TEXT DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_previous_status TEXT;
  v_public_message TEXT;
  v_internal_note TEXT;
BEGIN
  IF p_complaint_id IS NULL THEN
    RAISE EXCEPTION 'ID pengaduan wajib diisi'
      USING ERRCODE = '22023';
  END IF;

  IF p_new_status IS NULL THEN
    RAISE EXCEPTION 'Status baru wajib diisi'
      USING ERRCODE = '22023';
  END IF;

  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Identitas petugas wajib tercatat'
      USING ERRCODE = '22023';
  END IF;

  v_public_message := NULLIF(btrim(p_public_message), '');
  v_internal_note := NULLIF(btrim(p_internal_note), '');

  IF v_public_message IS NOT NULL
    AND char_length(v_public_message) > 2000
  THEN
    RAISE EXCEPTION 'Pesan publik maksimal 2000 karakter'
      USING ERRCODE = '22023';
  END IF;

  IF v_internal_note IS NOT NULL
    AND char_length(v_internal_note) > 5000
  THEN
    RAISE EXCEPTION 'Catatan internal maksimal 5000 karakter'
      USING ERRCODE = '22023';
  END IF;

  SELECT status
  INTO v_previous_status
  FROM public.pengaduan_masyarakat
  WHERE id = p_complaint_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengaduan tidak ditemukan'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    (v_previous_status = 'diterima'
      AND p_new_status IN ('diverifikasi', 'ditolak'))
    OR
    (v_previous_status = 'diverifikasi'
      AND p_new_status IN ('diproses', 'ditolak'))
    OR
    (v_previous_status = 'diproses'
      AND p_new_status IN ('selesai', 'ditolak'))
  ) THEN
    RAISE EXCEPTION 'Perubahan status tidak diizinkan: % ke %',
      v_previous_status, p_new_status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.pengaduan_masyarakat
  SET status = p_new_status
  WHERE id = p_complaint_id;

  INSERT INTO public.pengaduan_riwayat (
    complaint_id,
    previous_status,
    new_status,
    public_message,
    internal_note,
    actor_id
  )
  VALUES (
    p_complaint_id,
    v_previous_status,
    p_new_status,
    v_public_message,
    v_internal_note,
    p_actor_id
  );

  RETURN p_complaint_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_status_pengaduan(
  UUID, TEXT, TEXT, TEXT, UUID
)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.update_status_pengaduan(
  UUID, TEXT, TEXT, TEXT, UUID
)
TO service_role;
-- 6. ROW LEVEL SECURITY
-- =========================================================

ALTER TABLE public.pengaduan_masyarakat
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pengaduan_private
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pengaduan_riwayat
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.skm_responses
ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- 7. DEFAULT DENY: NO DIRECT CLIENT ACCESS
-- =========================================================

REVOKE ALL ON TABLE
  public.pengaduan_masyarakat,
  public.pengaduan_private,
  public.pengaduan_riwayat,
  public.skm_responses
FROM PUBLIC, anon, authenticated, service_role;

-- =========================================================
-- 8. SERVICE ROLE: MINIMUM REQUIRED PRIVILEGES
-- =========================================================

GRANT SELECT
ON public.pengaduan_masyarakat
TO service_role;

GRANT SELECT
ON public.pengaduan_private
TO service_role;

GRANT SELECT
ON public.pengaduan_riwayat
TO service_role;

GRANT SELECT, INSERT
ON public.skm_responses
TO service_role;

COMMIT;

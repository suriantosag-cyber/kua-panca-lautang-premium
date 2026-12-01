CREATE OR REPLACE FUNCTION public.update_status_pengaduan(
  p_complaint_id uuid,
  p_new_status text,
  p_public_message text DEFAULT NULL::text,
  p_internal_note text DEFAULT NULL::text,
  p_actor_id uuid DEFAULT NULL::uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users AS actor
    WHERE actor.id = p_actor_id
      AND actor.deleted_at IS NULL
      AND actor.raw_app_meta_data @> '{"is_admin": true, "role": "super_admin"}'::jsonb
  ) THEN
    RAISE EXCEPTION 'Aktor tidak memiliki kewenangan pengelolaan pengaduan'
      USING ERRCODE = '42501';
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
$function$;

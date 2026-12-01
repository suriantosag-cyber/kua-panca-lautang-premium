import "server-only";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_ROLES = new Set(["super_admin"]);

export async function verifyPengaduanAdminRequest(request) {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  const token = match?.[1] || "";

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Silakan login terlebih dahulu.",
    };
  }

  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return {
      ok: false,
      status: 500,
      error: "Konfigurasi autentikasi pengaduan belum lengkap.",
    };
  }

  try {
    const supabase = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return {
        ok: false,
        status: 401,
        error: "Sesi login tidak valid atau sudah berakhir.",
      };
    }

    const user = data.user;
    const appMetadata = user.app_metadata || {};

    if (appMetadata.is_admin !== true) {
      return {
        ok: false,
        status: 403,
        error: "Akun ini tidak memiliki akses administrasi pengaduan.",
      };
    }

    const role = appMetadata.role;

    if (!ALLOWED_ROLES.has(role)) {
      return {
        ok: false,
        status: 403,
        error: "Role akun tidak memiliki akses administrasi pengaduan.",
      };
    }

    return {
      ok: true,
      user,
      role,
    };
  } catch (error) {
    console.error(
      "Verifikasi akses pengaduan gagal:",
      error?.message || "Kesalahan tidak diketahui"
    );

    return {
      ok: false,
      status: 500,
      error: "Layanan autentikasi pengaduan sementara tidak tersedia.",
    };
  }
}

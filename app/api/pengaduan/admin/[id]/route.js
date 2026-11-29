import { NextResponse } from "next/server";
import { verifyPengaduanAdminRequest } from "../../../../../lib/pengaduan-auth";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, private, max-age=0",
      Pragma: "no-cache",
      Vary: "Authorization",
    },
  });
}

export async function GET(request, context) {
  const auth = await verifyPengaduanAdminRequest(request);

  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }

  const { id } = await context.params;

  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    return jsonResponse(
      { ok: false, error: "ID pengaduan tidak valid." },
      400
    );
  }

  const supabase = createSupabaseAdminClient();

  if (!supabase) {
    return jsonResponse(
      { ok: false, error: "Layanan pengaduan sementara tidak tersedia." },
      503
    );
  }

  try {
    const { data: complaint, error: complaintError } = await supabase
      .from("pengaduan_masyarakat")
      .select(
        "id, category, subject, description, is_anonymous, status, created_at, updated_at"
      )
      .eq("id", id)
      .maybeSingle();

    if (complaintError) {
      console.error(
        "Detail pengaduan gagal dimuat:",
        complaintError.code || "DB_ERROR"
      );
      return jsonResponse(
        { ok: false, error: "Detail pengaduan gagal dimuat." },
        500
      );
    }

    if (!complaint) {
      return jsonResponse(
        { ok: false, error: "Pengaduan tidak ditemukan." },
        404
      );
    }

    const { data: history, error: historyError } = await supabase
      .from("pengaduan_riwayat")
      .select(
        "id, previous_status, new_status, public_message, internal_note, created_at"
      )
      .eq("complaint_id", id)
      .order("created_at", { ascending: true });

    if (historyError) {
      console.error(
        "Riwayat pengaduan gagal dimuat:",
        historyError.code || "DB_ERROR"
      );
      return jsonResponse(
        { ok: false, error: "Riwayat pengaduan gagal dimuat." },
        500
      );
    }

    const result = { ...complaint };

    // Identitas pelapor hanya boleh dibaca oleh super_admin.
    if (auth.role === "super_admin" && !complaint.is_anonymous) {
      const { data: identity, error: identityError } = await supabase
        .from("pengaduan_private")
        .select("complainant_name, contact_phone")
        .eq("complaint_id", id)
        .maybeSingle();

      if (identityError) {
        console.error(
          "Identitas pelapor gagal dimuat:",
          identityError.code || "DB_ERROR"
        );
        return jsonResponse(
          { ok: false, error: "Identitas pelapor gagal dimuat." },
          500
        );
      }

      result.identity = identity
        ? {
            complainant_name: identity.complainant_name,
            contact_phone: identity.contact_phone,
          }
        : null;
    }

    return jsonResponse({
      ok: true,
      role: auth.role,
      data: {
        ...result,
        history: history || [],
      },
    });
  } catch (error) {
    console.error(
      "Kesalahan endpoint detail pengaduan:",
      error?.message || "UNKNOWN_ERROR"
    );
    return jsonResponse(
      { ok: false, error: "Terjadi kesalahan saat memuat detail pengaduan." },
      500
    );
  }
}

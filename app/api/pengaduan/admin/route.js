import { NextResponse } from "next/server";
import { verifyPengaduanAdminRequest } from "../../../../lib/pengaduan-auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set([
  "diterima",
  "diverifikasi",
  "diproses",
  "selesai",
  "ditolak",
]);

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

export async function GET(request) {
  const auth = await verifyPengaduanAdminRequest(request);

  if (!auth.ok) {
    return jsonResponse(
      { ok: false, error: auth.error },
      auth.status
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
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const rawLimit = url.searchParams.get("limit");
    const rawOffset = url.searchParams.get("offset");

    if (status && !ALLOWED_STATUSES.has(status)) {
      return jsonResponse(
        { ok: false, error: "Filter status tidak valid." },
        400
      );
    }

    const limit = rawLimit === null ? 50 : Number(rawLimit);
    const offset = rawOffset === null ? 0 : Number(rawOffset);

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > 100000
    ) {
      return jsonResponse(
        { ok: false, error: "Parameter pagination tidak valid." },
        400
      );
    }

    let query = supabase
      .from("pengaduan_masyarakat")
      .select(
        "id, category, subject, is_anonymous, status, created_at, updated_at",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq("status", status);
    }

    const { data: complaints, error, count } = await query;

    if (error) {
      console.error(
        "Daftar pengaduan gagal dimuat:",
        error.code || "DB_ERROR"
      );

      return jsonResponse(
        { ok: false, error: "Daftar pengaduan gagal dimuat." },
        500
      );
    }

    const result = (complaints || []).map((item) => ({ ...item }));

    // Hanya super_admin yang boleh menjalankan query identitas pelapor.
    if (auth.role === "super_admin" && result.length > 0) {
      const complaintIds = result.map((item) => item.id);

      const { data: identities, error: identityError } = await supabase
        .from("pengaduan_private")
        .select("complaint_id, complainant_name, contact_phone")
        .in("complaint_id", complaintIds);

      if (identityError) {
        console.error(
          "Identitas pengaduan gagal dimuat:",
          identityError.code || "DB_ERROR"
        );

        return jsonResponse(
          { ok: false, error: "Data identitas pelapor gagal dimuat." },
          500
        );
      }

      const identityByComplaint = new Map(
        (identities || []).map((item) => [
          item.complaint_id,
          {
            complainant_name: item.complainant_name,
            contact_phone: item.contact_phone,
          },
        ])
      );

      for (const item of result) {
        item.identity = item.is_anonymous
          ? null
          : identityByComplaint.get(item.id) || null;
      }
    }

    return jsonResponse({
      ok: true,
      role: auth.role,
      data: result,
      pagination: {
        limit,
        offset,
        total: count ?? 0,
        has_more: offset + result.length < (count ?? 0),
      },
    });
  } catch (error) {
    console.error(
      "Kesalahan endpoint daftar pengaduan:",
      error?.message || "UNKNOWN_ERROR"
    );

    return jsonResponse(
      { ok: false, error: "Terjadi kesalahan saat memuat pengaduan." },
      500
    );
  }
}

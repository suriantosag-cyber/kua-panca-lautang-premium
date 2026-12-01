import { NextResponse } from "next/server";
import { verifyPengaduanAdminRequest } from "../../../../../../lib/pengaduan-auth";
import { createSupabaseAdminClient } from "../../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_BODY_BYTES = 32768;

const ALLOWED_STATUSES = new Set([
  "diterima",
  "diverifikasi",
  "diproses",
  "selesai",
  "ditolak",
]);

const ALLOWED_FIELDS = new Set([
  "status",
  "public_message",
  "internal_note",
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

function normalizeOptionalText(value, maxLength) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;

  const normalized = value.trim();

  if (normalized.length > maxLength) return undefined;

  return normalized || null;
}

async function readBodyWithLimit(request, maxBytes) {
  if (!request.body) {
    return { text: "", tooLarge: false };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { text: null, tooLarge: true };
      }

      chunks.push(value);
    }

    const body = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return {
      text: new TextDecoder("utf-8", { fatal: true }).decode(body),
      tooLarge: false,
    };
  } finally {
    reader.releaseLock();
  }
}

export async function PATCH(request, context) {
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

  if (!UUID_PATTERN.test(auth.user?.id || "")) {
    return jsonResponse(
      { ok: false, error: "Identitas petugas tidak valid." },
      401
    );
  }

  const contentLengthHeader = request.headers.get("content-length");

  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);

    if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
      return jsonResponse(
        { ok: false, error: "Content-Length tidak valid." },
        400
      );
    }

    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse(
        { ok: false, error: "Ukuran permintaan terlalu besar." },
        413
      );
    }
  }

  let body;

  try {
    const result = await readBodyWithLimit(request, MAX_BODY_BYTES);

    if (result.tooLarge) {
      return jsonResponse(
        { ok: false, error: "Ukuran permintaan terlalu besar." },
        413
      );
    }

    body = JSON.parse(result.text);
  } catch {
    return jsonResponse(
      { ok: false, error: "Format JSON tidak valid." },
      400
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return jsonResponse(
      { ok: false, error: "Format data permintaan tidak valid." },
      400
    );
  }

  if (Object.keys(body).some((key) => !ALLOWED_FIELDS.has(key))) {
    return jsonResponse(
      { ok: false, error: "Terdapat field permintaan yang tidak diizinkan." },
      400
    );
  }

  if (
    typeof body.status !== "string" ||
    !ALLOWED_STATUSES.has(body.status)
  ) {
    return jsonResponse(
      { ok: false, error: "Status pengaduan tidak valid." },
      400
    );
  }

  const publicMessage = normalizeOptionalText(
    body.public_message,
    2000
  );

  const internalNote = normalizeOptionalText(
    body.internal_note,
    5000
  );

  if (
    publicMessage === undefined ||
    internalNote === undefined
  ) {
    return jsonResponse(
      { ok: false, error: "Panjang atau format catatan tidak valid." },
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
    const { data, error } = await supabase.rpc(
      "update_status_pengaduan",
      {
        p_complaint_id: id,
        p_new_status: body.status,
        p_public_message: publicMessage,
        p_internal_note: internalNote,
        p_actor_id: auth.user.id,
      }
    );

    if (error) {
      console.error(
        "Perubahan status pengaduan gagal:",
        error.code || "DB_ERROR"
      );

      if (error.code === "42501") {
        return jsonResponse(
          { ok: false, error: "Aktor tidak memiliki kewenangan." },
          403
        );
      }

      if (error.code === "P0002") {
        return jsonResponse(
          { ok: false, error: "Pengaduan tidak ditemukan." },
          404
        );
      }

      if (error.code === "22023") {
        return jsonResponse(
          {
            ok: false,
            error: "Perubahan status tidak valid atau tidak diizinkan.",
          },
          400
        );
      }

      return jsonResponse(
        { ok: false, error: "Perubahan status pengaduan gagal." },
        500
      );
    }

    return jsonResponse({
      ok: true,
      message: "Status pengaduan berhasil diperbarui.",
      data: {
        id: data,
        status: body.status,
      },
    });
  } catch (error) {
    console.error(
      "Kesalahan endpoint perubahan status:",
      error?.message || "UNKNOWN_ERROR"
    );

    return jsonResponse(
      { ok: false, error: "Terjadi kesalahan saat memperbarui status." },
      500
    );
  }
}

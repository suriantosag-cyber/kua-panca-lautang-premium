import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";
import { enforceRateLimit } from "../../../../lib/api-rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function privateJson(body, options = {}) {
  return NextResponse.json(body, {
    ...options,
    headers: {
      ...options.headers,
      "Cache-Control": "no-store, private, max-age=0",
    },
  });
}

async function readLimitedBody(request, maxBytes) {
  if (!request.body) {
    return { tooLarge: false, text: "" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  let tooLarge = false;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        tooLarge = true;
        await reader.cancel().catch(() => {});
        break;
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (tooLarge) {
    return { tooLarge: true };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return {
    tooLarge: false,
    text: new TextDecoder("utf-8", { fatal: true }).decode(merged),
  };
}

export async function POST(request) {
  try {
    const contentLengthHeader = request.headers.get("content-length");

    if (contentLengthHeader !== null) {
      const contentLength = Number(contentLengthHeader);

      if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
        return privateJson(
          { error: "Header ukuran data tidak valid." },
          { status: 400 }
        );
      }

      if (contentLength > 2048) {
        return privateJson(
          { error: "Ukuran permintaan terlalu besar." },
          { status: 413 }
        );
      }
    }

    const admin = createSupabaseAdminClient();

    if (!admin) {
      return privateJson(
        { error: "Layanan pelacakan sementara tidak tersedia." },
        { status: 503 }
      );
    }

    const rateLimitResponse = await enforceRateLimit(
      request,
      admin,
      "pengaduan-tracking"
    );

    if (rateLimitResponse) {
      const retryAfter = rateLimitResponse.headers.get("Retry-After");

      return privateJson(await rateLimitResponse.json(), {
        status: rateLimitResponse.status,
        headers: retryAfter ? { "Retry-After": retryAfter } : undefined,
      });
    }

    const bodyResult = await readLimitedBody(request, 2048);

    if (bodyResult.tooLarge) {
      return privateJson(
        { error: "Ukuran permintaan terlalu besar." },
        { status: 413 }
      );
    }

    let body;

    try {
      body = JSON.parse(bodyResult.text);
    } catch {
      return privateJson(
        { error: "Format data JSON tidak valid." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return privateJson(
        { error: "Data pelacakan tidak valid." },
        { status: 400 }
      );
    }

    const trackingCode =
      typeof body.tracking_code === "string"
        ? body.tracking_code.trim()
        : "";

    if (!/^[A-Za-z0-9_-]{43}$/.test(trackingCode)) {
      return privateJson(
        { error: "Kode pelacakan tidak valid." },
        { status: 422 }
      );
    }

    const trackingCodeHash = createHash("sha256")
      .update(trackingCode)
      .digest("hex");

    const { data: complaint, error: complaintError } = await admin
      .from("pengaduan_masyarakat")
      .select("id, status, created_at, updated_at")
      .eq("tracking_code_hash", trackingCodeHash)
      .maybeSingle();

    if (complaintError) {
      console.error("Complaint tracking lookup failed:", {
        code: complaintError.code || "UNKNOWN",
      });

      return privateJson(
        { error: "Layanan pelacakan sementara tidak tersedia." },
        { status: 503 }
      );
    }

    if (!complaint) {
      return privateJson(
        { error: "Kode pelacakan tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: history, error: historyError } = await admin
      .from("pengaduan_riwayat")
      .select("new_status, public_message, created_at")
      .eq("complaint_id", complaint.id)
      .not("public_message", "is", null)
      .order("created_at", { ascending: true });

    if (historyError) {
      console.error("Complaint public history lookup failed:", {
        code: historyError.code || "UNKNOWN",
      });

      return privateJson(
        { error: "Riwayat pengaduan sementara tidak tersedia." },
        { status: 503 }
      );
    }

    return privateJson({
      success: true,
      complaint: {
        status: complaint.status,
        submitted_at: complaint.created_at,
        updated_at: complaint.updated_at,
        updates: (history || []).map((item) => ({
          status: item.new_status,
          message: item.public_message,
          created_at: item.created_at,
        })),
      },
    });
  } catch (error) {
    console.error("Public complaint tracking error:", {
      code: error?.code || "UNEXPECTED",
    });

    return privateJson(
      { error: "Terjadi kesalahan saat memeriksa status pengaduan." },
      { status: 500 }
    );
  }
}
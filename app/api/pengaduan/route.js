import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "../../../lib/supabase-admin";
import { enforceRateLimit } from "../../../lib/api-rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_CATEGORIES = [
  "pelayanan_nikah",
  "pelayanan_rujuk",
  "wakaf",
  "zakat",
  "kemasjidan",
  "bimbingan_perkawinan",
  "administrasi",
  "perilaku_petugas",
  "lainnya",
];

function privateJson(body, options = {}) {
  return NextResponse.json(body, {
    ...options,
    headers: {
      ...options.headers,
      "Cache-Control": "no-store, private, max-age=0",
    },
  });
}

function cleanOptionalText(value, maxLength) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const cleaned = value.trim();

  if (!cleaned) return null;
  if (cleaned.length > maxLength) return undefined;

  return cleaned;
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

      if (contentLength > 16 * 1024) {
        return privateJson(
          { error: "Ukuran data pengaduan terlalu besar." },
          { status: 413 }
        );
      }
    }

    const admin = createSupabaseAdminClient();

    if (!admin) {
      return privateJson(
        { error: "Layanan pengaduan sementara tidak tersedia." },
        { status: 503 }
      );
    }

    const rateLimitResponse = await enforceRateLimit(
      request,
      admin,
      "pengaduan-submit"
    );

    if (rateLimitResponse) {
      const retryAfter = rateLimitResponse.headers.get("Retry-After");

      return privateJson(await rateLimitResponse.json(), {
        status: rateLimitResponse.status,
        headers: retryAfter ? { "Retry-After": retryAfter } : undefined,
      });
    }

    let body;

    try {
      const bodyResult = await readLimitedBody(request, 16 * 1024);

      if (bodyResult.tooLarge) {
        return privateJson(
          { error: "Ukuran data pengaduan terlalu besar." },
          { status: 413 }
        );
      }

      body = JSON.parse(bodyResult.text);
    } catch {
      return privateJson(
        { error: "Format data JSON tidak valid." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return privateJson(
        { error: "Data pengaduan tidak valid." },
        { status: 400 }
      );
    }

    const category =
      typeof body.category === "string" ? body.category.trim() : "";

    const subject =
      typeof body.subject === "string" ? body.subject.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return privateJson(
        { error: "Kategori pengaduan tidak valid." },
        { status: 422 }
      );
    }

    if (subject.length < 5 || subject.length > 200) {
      return privateJson(
        { error: "Subjek harus terdiri dari 5 sampai 200 karakter." },
        { status: 422 }
      );
    }

    if (description.length < 10 || description.length > 10000) {
      return privateJson(
        { error: "Isi pengaduan harus terdiri dari 10 sampai 10.000 karakter." },
        { status: 422 }
      );
    }

    if (typeof body.is_anonymous !== "boolean") {
      return privateJson(
        { error: "Pilihan anonimitas wajib ditentukan." },
        { status: 422 }
      );
    }

    let complainantName = null;
    let contactPhone = null;

    if (!body.is_anonymous) {
      complainantName = cleanOptionalText(body.complainant_name, 150);
      contactPhone = cleanOptionalText(body.contact_phone, 25);

      if (complainantName === undefined || contactPhone === undefined) {
        return privateJson(
          { error: "Format atau panjang identitas pelapor tidak valid." },
          { status: 422 }
        );
      }

      if (
        (complainantName && complainantName.length < 2) ||
        (contactPhone && contactPhone.length < 8)
      ) {
        return privateJson(
          { error: "Nama minimal 2 karakter dan nomor kontak minimal 8 karakter." },
          { status: 422 }
        );
      }

      if (!complainantName && !contactPhone) {
        return privateJson(
          { error: "Isi nama atau nomor kontak untuk pengaduan nonanonim." },
          { status: 422 }
        );
      }
    }

    const trackingCode = randomBytes(32).toString("base64url");
    const trackingCodeHash = createHash("sha256")
      .update(trackingCode)
      .digest("hex");

    const { data, error } = await admin.rpc("submit_pengaduan", {
      p_tracking_code_hash: trackingCodeHash,
      p_category: category,
      p_subject: subject,
      p_description: description,
      p_is_anonymous: body.is_anonymous,
      p_complainant_name: complainantName,
      p_contact_phone: contactPhone,
    });

    if (error || !data) {
      console.error("Public complaint submission failed:", {
        code: error?.code || "NO_RESULT",
      });

      return privateJson(
        { error: "Pengaduan belum berhasil disimpan. Silakan coba kembali." },
        { status: 503 }
      );
    }

    return privateJson(
      {
        success: true,
        message: "Pengaduan berhasil dikirim.",
        tracking_code: trackingCode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Public complaint API error:", {
      code: error?.code || "UNEXPECTED",
    });

    return privateJson(
      { error: "Terjadi kesalahan saat mengirim pengaduan." },
      { status: 500 }
    );
  }
}
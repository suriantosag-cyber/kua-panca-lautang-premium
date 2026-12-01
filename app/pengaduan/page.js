"use client";

import { useState } from "react";

const categories = [
  ["pelayanan_nikah", "Pelayanan nikah"],
  ["pelayanan_rujuk", "Pelayanan rujuk"],
  ["wakaf", "Wakaf"],
  ["zakat", "Zakat"],
  ["kemasjidan", "Kemasjidan"],
  ["bimbingan_perkawinan", "Bimbingan perkawinan"],
  ["administrasi", "Administrasi KUA"],
  ["perilaku_petugas", "Perilaku petugas"],
  ["lainnya", "Lainnya"],
];

const statusLabels = {
  diterima: "Diterima",
  diverifikasi: "Diverifikasi",
  diproses: "Sedang diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const colors = {
  primary: "#176b4b",
  dark: "#183b2d",
  muted: "#64756c",
  border: "#dce7e0",
  background: "#f5f8f6",
};

const cardStyle = {
  background: "#fff",
  border: `1px solid ${colors.border}`,
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 5px 22px rgba(20,60,40,.045)",
};

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  border: `1px solid ${colors.border}`,
  borderRadius: 9,
  padding: "12px 13px",
  fontSize: 14,
  color: colors.dark,
  background: "#fff",
  fontFamily: "inherit",
};

const labelStyle = {
  display: "grid",
  gap: 7,
  color: colors.dark,
  fontSize: 13,
  fontWeight: 700,
};

const buttonStyle = {
  border: 0,
  borderRadius: 9,
  padding: "12px 19px",
  background: colors.primary,
  color: "#fff",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

export default function PengaduanPage() {
  const [form, setForm] = useState({
    category: "",
    subject: "",
    description: "",
    is_anonymous: true,
    complainant_name: "",
    contact_phone: "",
  });

  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [copied, setCopied] = useState(false);

  const [trackingCode, setTrackingCode] = useState("");
  const [tracking, setTracking] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [trackingResult, setTrackingResult] = useState(null);

  function updateForm(event) {
    const { name, value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function submitComplaint(event) {
    event.preventDefault();
    setSending(true);
    setSubmitError("");
    setReceipt(null);
    setCopied(false);

    if (
      !form.is_anonymous &&
      !form.complainant_name.trim() &&
      !form.contact_phone.trim()
    ) {
      setSubmitError("Untuk laporan nonanonim, isi nama atau nomor kontak.");
      setSending(false);
      return;
    }

    try {
      const response = await fetch("/api/pengaduan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          complainant_name: form.is_anonymous
            ? null
            : form.complainant_name.trim(),
          contact_phone: form.is_anonymous
            ? null
            : form.contact_phone.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.tracking_code) {
        throw new Error(result.error || "Pengaduan belum berhasil dikirim.");
      }

      setReceipt(result);
      setForm({
        category: "",
        subject: "",
        description: "",
        is_anonymous: true,
        complainant_name: "",
        contact_phone: "",
      });
    } catch (error) {
      setSubmitError(
        error.message || "Terjadi kesalahan. Silakan coba kembali."
      );
    } finally {
      setSending(false);
    }
  }

  async function copyReceipt() {
    if (!receipt?.tracking_code) return;

    try {
      await navigator.clipboard.writeText(
        `KODE PELACAKAN PENGADUAN KUA PANCA LAUTANG\n${receipt.tracking_code}\nSimpan kode ini untuk memeriksa perkembangan pengaduan.`
      );
      setCopied(true);
    } catch {
      setSubmitError(
        "Penyalinan otomatis gagal. Silakan salin kode secara manual."
      );
    }
  }

  async function trackComplaint(event) {
    event.preventDefault();
    setTracking(true);
    setTrackingError("");
    setTrackingResult(null);

    try {
      const response = await fetch("/api/pengaduan/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracking_code: trackingCode.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.complaint) {
        throw new Error(result.error || "Status pengaduan belum dapat diperiksa.");
      }

      setTrackingResult(result.complaint);
    } catch (error) {
      setTrackingError(
        error.message || "Terjadi kesalahan saat memeriksa status."
      );
    } finally {
      setTracking(false);
    }
  }

  return (
    <main style={{ background: colors.background, minHeight: "70vh", padding: "34px 16px 60px" }}>
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <header style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{
            display: "inline-block",
            padding: "7px 13px",
            borderRadius: 30,
            background: "#e5f2e9",
            color: colors.primary,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1,
          }}>
            KANTOR URUSAN AGAMA KECAMATAN PANCA LAUTANG
          </div>
          <h1 style={{ color: colors.dark, fontSize: "clamp(25px, 5vw, 34px)", margin: "14px 0 9px" }}>
            Pengaduan Masyarakat
          </h1>
          <p style={{ color: colors.muted, lineHeight: 1.7, maxWidth: 620, margin: "0 auto", fontSize: 14 }}>
            Sampaikan laporan, keluhan, atau masukan terkait pelayanan KUA
            Panca Lautang. Setiap laporan akan ditangani sesuai kewenangan.
          </p>
        </header>

        <section style={{ ...cardStyle, marginBottom: 22 }}>
          <h2 style={{ color: colors.dark, fontSize: 19, margin: "0 0 8px" }}>
            Kirim Pengaduan
          </h2>
          <p style={{ color: colors.muted, fontSize: 13, lineHeight: 1.65, margin: "0 0 20px" }}>
            Isi formulir dengan jelas dan benar. Kolom bertanda * wajib diisi.
          </p>

          {receipt ? (
            <div aria-live="polite">
              <div style={{
                background: "#eaf6ee",
                border: "1px solid #c9e7d2",
                borderRadius: 12,
                padding: 18,
                marginBottom: 17,
              }}>
                <div style={{ color: "#176b4b", fontSize: 15, fontWeight: 800 }}>
                  Pengaduan berhasil dikirim
                </div>
                <p style={{ color: colors.dark, fontSize: 13, lineHeight: 1.6 }}>
                  Simpan kode pelacakan berikut. Kode ini diperlukan untuk
                  memeriksa perkembangan laporan Anda.
                </p>
                <div style={{
                  background: "#fff",
                  border: `1px dashed ${colors.primary}`,
                  borderRadius: 9,
                  padding: 14,
                  overflowWrap: "anywhere",
                  fontSize: 14,
                  fontWeight: 800,
                  letterSpacing: ".5px",
                  color: colors.dark,
                }}>
                  {receipt.tracking_code}
                </div>
                <button
                  type="button"
                  onClick={copyReceipt}
                  style={{ ...buttonStyle, marginTop: 13 }}
                >
                  {copied ? "Kode berhasil disalin" : "Salin kode pelacakan"}
                </button>
                <p style={{ color: "#8a5b17", fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>
                  Penting: kode pelacakan hanya diberikan saat pengiriman.
                  Simpan secara pribadi dan jangan bagikan kepada orang lain.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                style={{ ...buttonStyle, background: "#52665b" }}
              >
                Kembali ke formulir
              </button>
            </div>
          ) : (
            <form onSubmit={submitComplaint} style={{ display: "grid", gap: 16 }}>
              {submitError && (
                <div role="alert" style={{
                  padding: 12,
                  borderRadius: 8,
                  background: "#fff0ef",
                  color: "#a52e27",
                  fontSize: 13,
                }}>
                  {submitError}
                </div>
              )}

              <label style={labelStyle}>
                <span>Kategori pengaduan *</span>
                <select
                  name="category"
                  value={form.category}
                  onChange={updateForm}
                  required
                  style={fieldStyle}
                >
                  <option value="">Pilih kategori pengaduan</option>
                  {categories.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label style={labelStyle}>
                <span>Subjek pengaduan *</span>
                <input
                  name="subject"
                  value={form.subject}
                  onChange={updateForm}
                  minLength={5}
                  maxLength={200}
                  required
                  placeholder="Ringkasan pokok pengaduan"
                  style={fieldStyle}
                />
                <span style={{ color: colors.muted, fontSize: 11, fontWeight: 400 }}>
                  5–200 karakter.
                </span>
              </label>

              <label style={labelStyle}>
                <span>Uraian pengaduan *</span>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  minLength={10}
                  maxLength={10000}
                  required
                  rows={6}
                  placeholder="Jelaskan kejadian, waktu, tempat, dan informasi yang relevan."
                  style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.6 }}
                />
                <span style={{ color: colors.muted, fontSize: 11, fontWeight: 400 }}>
                  10–10.000 karakter.
                </span>
              </label>

              <div style={{
                background: "#f5f8f6",
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                padding: 15,
              }}>
                <label style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                  color: colors.dark,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}>
                  <input
                    type="checkbox"
                    name="is_anonymous"
                    checked={form.is_anonymous}
                    onChange={updateForm}
                    style={{ marginTop: 3, width: 17, height: 17 }}
                  />
                  Kirim sebagai pengaduan anonim
                </label>
                <p style={{ color: colors.muted, fontSize: 12, lineHeight: 1.6, margin: "8px 0 0 27px" }}>
                  Jika dipilih, nama dan nomor kontak tidak diminta.
                  Jika tidak dipilih, isi nama atau nomor kontak agar petugas
                  dapat mengidentifikasi pelapor.
                </p>
              </div>

              {!form.is_anonymous && (
                <div style={{ display: "grid", gap: 14 }}>
                  <label style={labelStyle}>
                    Nama pelapor
                    <input
                      name="complainant_name"
                      value={form.complainant_name}
                      onChange={updateForm}
                      maxLength={150}
                      autoComplete="name"
                      placeholder="Nama lengkap"
                      style={fieldStyle}
                    />
                  </label>
                  <label style={labelStyle}>
                    Nomor HP/WhatsApp
                    <input
                      name="contact_phone"
                      value={form.contact_phone}
                      onChange={updateForm}
                      maxLength={25}
                      autoComplete="tel"
                      placeholder="Nomor yang dapat dihubungi"
                      style={fieldStyle}
                    />
                  </label>
                  <p style={{ color: colors.muted, fontSize: 12, margin: 0 }}>
                    Minimal salah satu dari nama atau nomor kontak harus diisi.
                  </p>
                </div>
              )}

              <div style={{
                borderLeft: "3px solid #d4a64b",
                padding: "9px 12px",
                background: "#fffaf0",
                color: "#765c2b",
                fontSize: 12,
                lineHeight: 1.65,
              }}>
                Hindari mencantumkan kata sandi, PIN, atau informasi rahasia
                yang tidak diperlukan. Sampaikan fakta yang relevan dan
                gunakan bahasa yang santun.
              </div>

              <button type="submit" disabled={sending} style={{
                ...buttonStyle,
                opacity: sending ? .65 : 1,
                cursor: sending ? "wait" : "pointer",
              }}>
                {sending ? "Mengirim pengaduan..." : "Kirim Pengaduan"}
              </button>
            </form>
          )}
        </section>

        <section style={cardStyle}>
          <h2 style={{ color: colors.dark, fontSize: 19, margin: "0 0 8px" }}>
            Lacak Pengaduan
          </h2>
          <p style={{ color: colors.muted, fontSize: 13, lineHeight: 1.65, margin: "0 0 18px" }}>
            Masukkan kode pelacakan yang diperoleh setelah mengirim laporan.
          </p>

          <form onSubmit={trackComplaint} style={{ display: "grid", gap: 12 }}>
            <label style={labelStyle}>
              <span>Kode pelacakan</span>
              <input
                value={trackingCode}
                onChange={(event) => {
                  setTrackingCode(event.target.value);
                  setTrackingResult(null);
                  setTrackingError("");
                }}
                maxLength={43}
                minLength={43}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="Masukkan kode pelacakan"
                style={fieldStyle}
              />
            </label>
            <button type="submit" disabled={tracking} style={{
              ...buttonStyle,
              opacity: tracking ? .65 : 1,
            }}>
              {tracking ? "Memeriksa..." : "Periksa Status"}
            </button>
          </form>

          {trackingError && (
            <div role="alert" style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              background: "#fff0ef",
              color: "#a52e27",
              fontSize: 13,
            }}>
              {trackingError}
            </div>
          )}

          {trackingResult && (
            <div aria-live="polite" style={{
              marginTop: 18,
              border: `1px solid ${colors.border}`,
              borderRadius: 11,
              padding: 16,
            }}>
              <div style={{ color: colors.muted, fontSize: 12 }}>Status terkini</div>
              <strong style={{ display: "block", color: colors.primary, fontSize: 18, margin: "5px 0 13px" }}>
                {statusLabels[trackingResult.status] || trackingResult.status}
              </strong>
              <div style={{ color: colors.muted, fontSize: 12, lineHeight: 1.8 }}>
                Dikirim: {formatDate(trackingResult.submitted_at)}
                <br />
                Pembaruan terakhir: {formatDate(trackingResult.updated_at)}
              </div>

              <h3 style={{ color: colors.dark, fontSize: 14, margin: "20px 0 12px" }}>
                Riwayat tindak lanjut
              </h3>

              {trackingResult.updates?.length ? (
                <div style={{ display: "grid", gap: 12 }}>
                  {trackingResult.updates.map((item, index) => (
                    <div key={`${item.created_at}-${index}`} style={{
                      borderLeft: `3px solid ${colors.primary}`,
                      padding: "3px 0 5px 12px",
                    }}>
                      <strong style={{ color: colors.dark, fontSize: 13 }}>
                        {statusLabels[item.status] || item.status}
                      </strong>
                      <div style={{ color: colors.muted, fontSize: 11, margin: "4px 0" }}>
                        {formatDate(item.created_at)}
                      </div>
                      <p style={{ color: colors.dark, fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                        {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: colors.muted, fontSize: 13, lineHeight: 1.6 }}>
                  Belum ada pesan tindak lanjut yang dipublikasikan.
                </p>
              )}
            </div>
          )}
        </section>

        <p style={{
          textAlign: "center",
          color: colors.muted,
          fontSize: 11,
          lineHeight: 1.7,
          margin: "20px auto 0",
          maxWidth: 650,
        }}>
          Kanal pengaduan resmi KUA Kecamatan Panca Lautang.
          Informasi pelapor dan isi laporan ditangani secara terbatas
          sesuai kewenangan petugas.
        </p>
      </div>
    </main>
  );
}

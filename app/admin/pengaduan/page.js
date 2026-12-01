"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "../../../lib/supabase-browser";

const STATUS_LABELS = {
  diterima: "Diterima",
  diverifikasi: "Diverifikasi",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const NEXT_STATUSES = {
  diterima: ["diverifikasi", "ditolak"],
  diverifikasi: ["diproses", "ditolak"],
  diproses: ["selesai", "ditolak"],
  selesai: [],
  ditolak: [],
};

const FILTERS = [
  { value: "", label: "Semua status" },
  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusColor(status) {
  const colors = {
    diterima: ["#eff6ff", "#1d4ed8"],
    diverifikasi: ["#fef3c7", "#92400e"],
    diproses: ["#ede9fe", "#6d28d9"],
    selesai: ["#dcfce7", "#166534"],
    ditolak: ["#fee2e2", "#991b1b"],
  };
  return colors[status] || ["#f1f5f9", "#475569"];
}

function StatusBadge({ status }) {
  const [background, color] = statusColor(status);
  return (
    <span
      style={{
        display: "inline-block",
        padding: "5px 10px",
        borderRadius: 999,
        background,
        color,
        fontSize: 12,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      {STATUS_LABELS[status] || status || "-"}
    </span>
  );
}

export default function AdminPengaduanPage() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [role, setRole] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [complaints, setComplaints] = useState([]);
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null);

  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newStatus, setNewStatus] = useState("");
  const [publicMessage, setPublicMessage] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [notice, setNotice] = useState(null);

  const accessToken = session?.access_token || "";

  const requestHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    }),
    [accessToken]
  );

  const loadComplaints = useCallback(
    async (status = filter) => {
      if (!accessToken) return;

      setListLoading(true);
      setNotice(null);

      try {
        const params = new URLSearchParams({
          limit: "50",
          offset: "0",
        });

        if (status) params.set("status", status);

        const response = await fetch(
          `/api/pengaduan/admin?${params.toString()}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || !result.ok) {
          if (response.status === 403) {
            setAccessDenied(true);
            setRole("");
            setComplaints([]);
            setSelectedId("");
            setDetail(null);
            setNotice(null);
            return;
          }

          setNotice({
            type: "error",
            text: result.error || "Daftar pengaduan gagal dimuat.",
          });
          return;
        }

        if (result.role !== "super_admin") {
          setAccessDenied(true);
          setRole("");
          setComplaints([]);
          setSelectedId("");
          setDetail(null);
          setNotice(null);
          return;
        }

        setAccessDenied(false);
        setRole("super_admin");
        setComplaints(Array.isArray(result.data) ? result.data : []);

        if (
          selectedId &&
          !(result.data || []).some((item) => item.id === selectedId)
        ) {
          setSelectedId("");
          setDetail(null);
        }
      } catch {
        setNotice({
          type: "error",
          text: "Tidak dapat menghubungi layanan pengaduan.",
        });
      } finally {
        setListLoading(false);
      }
    },
    [accessToken, filter, selectedId]
  );

  const loadDetail = useCallback(
    async (id) => {
      if (!accessToken || !id) return;

      setSelectedId(id);
      setDetailLoading(true);
      setDetail(null);
      setNewStatus("");
      setPublicMessage("");
      setInternalNote("");
      setNotice(null);

      try {
        const response = await fetch(
          `/api/pengaduan/admin/${encodeURIComponent(id)}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || !result.ok) {
          if (response.status === 403) {
            setAccessDenied(true);
            setRole("");
            setComplaints([]);
            setSelectedId("");
            setDetail(null);
            setNotice(null);
            return;
          }

          setNotice({
            type: "error",
            text: result.error || "Detail pengaduan gagal dimuat.",
          });
          return;
        }

        if (result.role !== "super_admin") {
          setAccessDenied(true);
          setRole("");
          setComplaints([]);
          setSelectedId("");
          setDetail(null);
          setNotice(null);
          return;
        }

        setAccessDenied(false);
        setRole("super_admin");
        setDetail(result.data);
      } catch {
        setNotice({
          type: "error",
          text: "Tidak dapat memuat detail pengaduan.",
        });
      } finally {
        setDetailLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    let active = true;

    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session || null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      setRole("");
      setAccessDenied(false);
      setComplaints([]);
      setSelectedId("");
      setDetail(null);
      setNotice(null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (accessToken) loadComplaints(filter);
  }, [accessToken, filter, loadComplaints]);

  async function handleLogin(event) {
    event.preventDefault();
    setLoginLoading(true);
    setNotice(null);

    try {
      const { data, error } =
        await supabaseBrowser.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (error || !data?.session) {
        setNotice({
          type: "error",
          text: error?.message || "Login gagal. Periksa email dan kata sandi.",
        });
        return;
      }

      setPassword("");
      setAccessDenied(false);
      setSession(data.session);
    } catch {
      setNotice({
        type: "error",
        text: "Layanan login tidak dapat dihubungi.",
      });
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabaseBrowser.auth.signOut();

    if (error) {
      setNotice({
        type: "error",
        text: "Gagal mengakhiri sesi. Silakan coba kembali.",
      });
      return;
    }

    setSession(null);
    setRole("");
    setAccessDenied(false);
    setComplaints([]);
    setDetail(null);
    setSelectedId("");
    setNotice(null);
  }

  async function handleUpdate(event) {
    event.preventDefault();

    if (!detail || !newStatus) {
      setNotice({
        type: "error",
        text: "Pilih status tujuan terlebih dahulu.",
      });
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/pengaduan/admin/${encodeURIComponent(detail.id)}/status`,
        {
          method: "PATCH",
          headers: requestHeaders,
          body: JSON.stringify({
            status: newStatus,
            public_message: publicMessage,
            internal_note: internalNote,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        if (response.status === 403) {
          setAccessDenied(true);
          setRole("");
          setComplaints([]);
          setSelectedId("");
          setDetail(null);
          setNotice(null);
          return;
        }

        setNotice({
          type: "error",
          text: result.error || "Perubahan status gagal disimpan.",
        });
        return;
      }

      setNotice({
        type: "success",
        text: result.message || "Status pengaduan berhasil diperbarui.",
      });

      await loadDetail(detail.id);
      await loadComplaints(filter);
    } catch {
      setNotice({
        type: "error",
        text: "Tidak dapat menyimpan perubahan.",
      });
    } finally {
      setSaving(false);
    }
  }

  const allowedNextStatuses = detail
    ? NEXT_STATUSES[detail.status] || []
    : [];

  if (!authReady) {
    return (
      <main className="complaint-admin">
        <div className="loading-panel">Memeriksa sesi login...</div>
        <style jsx>{styles}</style>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="complaint-admin">
        <section className="login-panel">
          <div className="brand-mark">KUA</div>
          <p className="eyebrow">PANEL PETUGAS</p>
          <h1>Administrasi Pengaduan</h1>
          <p className="muted">
            Masuk menggunakan akun petugas yang memiliki kewenangan
            administrasi pengaduan.
          </p>

          {notice && (
            <div className={`notice ${notice.type}`} role="alert">
              {notice.text}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="login-password">Kata sandi</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button className="primary-button" disabled={loginLoading}>
              {loginLoading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <p className="security-note">
            Akses dan kewenangan diperiksa kembali oleh server. Login saja
            tidak memberikan hak untuk melihat data pengaduan.
          </p>
        </section>
        <style jsx>{styles}</style>
      </main>
    );
  }

  if (accessDenied) {
    return (
      <main className="complaint-admin">
        <section className="access-panel">
          <div className="brand-mark">KUA</div>
          <p className="eyebrow">AKSES TERBATAS</p>
          <h1>Akses khusus Super Admin</h1>
          <p className="muted">
            Pengelolaan pengaduan hanya dapat dilakukan oleh akun dengan
            kewenangan Super Admin. Akun ini tidak memiliki akses ke daftar,
            identitas pelapor, rincian, catatan internal, atau tindak lanjut.
          </p>
          <button className="secondary-button" onClick={handleLogout}>
            Keluar dari akun
          </button>
        </section>
        <style jsx>{styles}</style>
      </main>
    );
  }

  return (
    <main className="complaint-admin">
      <header className="topbar">
        <div>
          <p className="eyebrow">KUA PANCA LAUTANG</p>
          <h1>Administrasi Pengaduan</h1>
          <p className="muted">
            Pengelolaan laporan masyarakat dan tindak lanjut.
          </p>
        </div>
        <div className="account-area">
          <div>
            <strong>{session.user?.email || "Petugas"}</strong>
            <span className="role-label">
              {role === "super_admin" ? "Super Admin" : "Memeriksa kewenangan"}
            </span>
          </div>
          <button className="secondary-button" onClick={handleLogout}>
            Keluar
          </button>
        </div>
      </header>

      {notice && (
        <div className={`notice ${notice.type}`} role="alert">
          {notice.text}
        </div>
      )}

      {!role && (
        <section className="access-panel">
          <h2>Memeriksa kewenangan akun</h2>
          <p>
            Data pengaduan hanya ditampilkan setelah server memastikan role
            akun. Jika muncul akses ditolak, sesi login tetap aktif.
          </p>
          <button
            className="secondary-button"
            onClick={() => loadComplaints(filter)}
          >
            Periksa kembali
          </button>
        </section>
      )}

      {role === "super_admin" && (
        <>
          <section className="summary-row">
            <div className="summary-card">
              <span>Data pada halaman</span>
              <strong>{complaints.length}</strong>
              <small>Maksimal 50 data terbaru</small>
            </div>
            <div className="summary-card">
              <span>Kewenangan</span>
              <strong>"Penuh"</strong>
              <small>
                {role === "super_admin"
                  ? "Identitas nonanonim dapat dilihat"
                  : "Identitas pelapor disembunyikan"}
              </small>
            </div>
          </section>

          <section className="workspace">
            <div className="list-panel">
              <div className="panel-heading">
                <div>
                  <h2>Daftar pengaduan</h2>
                  <p className="muted">Urut dari laporan terbaru</p>
                </div>
                <button
                  className="icon-button"
                  onClick={() => loadComplaints(filter)}
                  disabled={listLoading}
                  aria-label="Muat ulang daftar"
                  title="Muat ulang"
                >
                  ↻
                </button>
              </div>

              <label className="filter-label" htmlFor="status-filter">
                Filter status
              </label>
              <select
                id="status-filter"
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setSelectedId("");
                  setDetail(null);
                }}
              >
                {FILTERS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>

              {listLoading ? (
                <p className="empty-state">Memuat daftar pengaduan...</p>
              ) : complaints.length === 0 ? (
                <p className="empty-state">Belum ada data untuk filter ini.</p>
              ) : (
                <div className="complaint-list">
                  {complaints.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`complaint-item ${
                        selectedId === item.id ? "selected" : ""
                      }`}
                      onClick={() => loadDetail(item.id)}
                    >
                      <span className="item-topline">
                        <span>{item.category}</span>
                        <StatusBadge status={item.status} />
                      </span>
                      <strong>{item.subject}</strong>
                      <span className="item-meta">
                        {item.is_anonymous
                          ? "Anonim"
                          : role === "super_admin"
                            ? item.identity?.complainant_name || "Pelapor"
                            : "Identitas dirahasiakan"}
                        {" · "}
                        {formatDate(item.created_at)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="detail-panel">
              {!selectedId ? (
                <div className="detail-empty">
                  <div className="empty-icon">▤</div>
                  <h2>Pilih pengaduan</h2>
                  <p className="muted">
                    Pilih salah satu laporan untuk melihat rincian dan
                    melakukan tindak lanjut.
                  </p>
                </div>
              ) : detailLoading ? (
                <p className="empty-state">Memuat detail pengaduan...</p>
              ) : detail ? (
                <>
                  <div className="detail-heading">
                    <div>
                      <p className="eyebrow">RINCIAN LAPORAN</p>
                      <h2>{detail.subject}</h2>
                    </div>
                    <StatusBadge status={detail.status} />
                  </div>

                  <div className="detail-meta">
                    <div>
                      <span>Kategori</span>
                      <strong>{detail.category}</strong>
                    </div>
                    <div>
                      <span>Tanggal masuk</span>
                      <strong>{formatDate(detail.created_at)}</strong>
                    </div>
                    <div>
                      <span>Jenis laporan</span>
                      <strong>
                        {detail.is_anonymous ? "Anonim" : "Tidak anonim"}
                      </strong>
                    </div>
                  </div>

                  {!detail.is_anonymous && detail.identity && (
                    <section className="identity-box">
                      <h3>Identitas pelapor</h3>
                      <p>
                        <span>Nama</span>
                        <strong>
                          {detail.identity.complainant_name || "-"}
                        </strong>
                      </p>
                      <p>
                        <span>Kontak</span>
                        <strong>{detail.identity.contact_phone || "-"}</strong>
                      </p>
                    </section>
                  )}

                  <section className="description-box">
                    <h3>Isi pengaduan</h3>
                    <p>{detail.description}</p>
                  </section>

                  <section className="history-section">
                    <h3>Riwayat tindak lanjut</h3>
                    {!detail.history?.length ? (
                      <p className="muted">Belum ada riwayat tindak lanjut.</p>
                    ) : (
                      <div className="history-list">
                        {detail.history.map((item) => (
                          <article className="history-item" key={item.id}>
                            <div className="history-top">
                              <StatusBadge status={item.new_status} />
                              <time>{formatDate(item.created_at)}</time>
                            </div>
                            {item.public_message && (
                              <p>
                                <strong>Pesan untuk pelapor:</strong>{" "}
                                {item.public_message}
                              </p>
                            )}
                            {item.internal_note && (
                              <p className="internal-note">
                                <strong>Catatan internal:</strong>{" "}
                                {item.internal_note}
                              </p>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  {allowedNextStatuses.length > 0 ? (
                    <form className="update-form" onSubmit={handleUpdate}>
                      <h3>Tindak lanjut pengaduan</h3>

                      <label htmlFor="next-status">Status berikutnya</label>
                      <select
                        id="next-status"
                        value={newStatus}
                        onChange={(event) => setNewStatus(event.target.value)}
                        required
                      >
                        <option value="">Pilih status</option>
                        {allowedNextStatuses.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>

                      <label htmlFor="public-message">
                        Pesan untuk pelapor
                      </label>
                      <textarea
                        id="public-message"
                        rows={3}
                        maxLength={2000}
                        value={publicMessage}
                        onChange={(event) =>
                          setPublicMessage(event.target.value)
                        }
                        placeholder="Pesan yang dapat dilihat pelapor saat melacak laporan..."
                      />

                      <label htmlFor="internal-note">Catatan internal</label>
                      <textarea
                        id="internal-note"
                        rows={3}
                        maxLength={5000}
                        value={internalNote}
                        onChange={(event) =>
                          setInternalNote(event.target.value)
                        }
                        placeholder="Catatan untuk petugas internal..."
                      />

                      <button
                        className="primary-button"
                        disabled={saving || !newStatus}
                      >
                        {saving ? "Menyimpan..." : "Simpan tindak lanjut"}
                      </button>
                    </form>
                  ) : (
                    <div className="closed-notice">
                      Status laporan ini sudah final dan tidak memiliki
                      transisi lanjutan.
                    </div>
                  )}
                </>
              ) : (
                <div className="detail-empty">
                  <h2>Detail tidak tersedia</h2>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <footer className="page-footer">
        Panel internal pengelolaan pengaduan masyarakat · KUA Panca Lautang
      </footer>

      <style jsx>{styles}</style>
    </main>
  );
}

const styles = `
  .complaint-admin {
    min-height: 100vh;
    padding: 32px clamp(16px, 3vw, 42px);
    background: #f4f7f5;
    color: #17352b;
    font-family: Arial, sans-serif;
  }
  .topbar {
    max-width: 1500px;
    margin: 0 auto 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
  }
  h1 {
    margin: 5px 0 7px;
    font-size: clamp(23px, 3vw, 32px);
    letter-spacing: -.7px;
  }
  h2 { margin: 0; font-size: 19px; }
  h3 { margin: 0 0 14px; font-size: 15px; }
  p { line-height: 1.6; }
  .eyebrow {
    margin: 0;
    color: #16805e;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.3px;
  }
  .muted { color: #718078; margin: 5px 0 0; font-size: 13px; }
  .account-area {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .account-area strong, .role-label { display: block; }
  .account-area strong { font-size: 13px; }
  .role-label { color: #718078; font-size: 12px; margin-top: 5px; }
  .summary-row {
    max-width: 1500px;
    margin: 0 auto 20px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .summary-card, .list-panel, .detail-panel, .login-panel,
  .access-panel, .loading-panel {
    background: white;
    border: 1px solid #e1e9e4;
    border-radius: 16px;
    box-shadow: 0 5px 22px rgba(20, 55, 40, .045);
  }
  .summary-card { padding: 17px 20px; }
  .summary-card span, .summary-card small { display: block; color: #718078; }
  .summary-card strong { display: block; font-size: 25px; margin: 7px 0 3px; }
  .summary-card small { font-size: 11px; }
  .workspace {
    max-width: 1500px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(290px, .85fr) minmax(0, 1.65fr);
    gap: 18px;
    align-items: start;
  }
  .list-panel, .detail-panel { padding: 21px; min-width: 0; }
  .panel-heading, .detail-heading, .item-topline, .history-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  .filter-label, label {
    display: block;
    margin: 15px 0 7px;
    color: #43564c;
    font-size: 12px;
    font-weight: 700;
  }
  input, select, textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #d7e1db;
    border-radius: 9px;
    padding: 11px 12px;
    background: #fff;
    color: #17352b;
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  input:focus, select:focus, textarea:focus {
    border-color: #159a72;
    box-shadow: 0 0 0 3px rgba(21,154,114,.11);
  }
  textarea { resize: vertical; line-height: 1.55; }
  .complaint-list {
    display: grid;
    gap: 8px;
    margin-top: 13px;
    max-height: 720px;
    overflow: auto;
  }
  .complaint-item {
    display: block;
    width: 100%;
    text-align: left;
    border: 1px solid #e5ece7;
    border-radius: 11px;
    padding: 13px;
    background: #fff;
    color: inherit;
    cursor: pointer;
  }
  .complaint-item:hover, .complaint-item.selected {
    border-color: #159a72;
    background: #f2faf6;
  }
  .item-topline { margin-bottom: 9px; }
  .item-topline > span:first-child {
    color: #64756d;
    font-size: 11px;
    font-weight: 700;
    text-transform: capitalize;
  }
  .complaint-item > strong {
    display: block;
    font-size: 13px;
    line-height: 1.5;
  }
  .item-meta {
    display: block;
    margin-top: 7px;
    color: #718078;
    font-size: 11px;
    line-height: 1.5;
  }
  .detail-empty {
    min-height: 260px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 25px;
  }
  .detail-empty p { max-width: 350px; }
  .empty-icon { color: #159a72; font-size: 32px; margin-bottom: 12px; }
  .detail-heading { align-items: flex-start; margin-bottom: 20px; }
  .detail-heading h2 { margin-top: 7px; line-height: 1.4; }
  .detail-meta {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    padding: 14px;
    background: #f7faf8;
    border-radius: 10px;
  }
  .detail-meta span, .detail-meta strong { display: block; }
  .detail-meta span, .identity-box span {
    color: #718078;
    font-size: 11px;
    margin-bottom: 6px;
  }
  .detail-meta strong { font-size: 12px; line-height: 1.5; }
  .identity-box, .description-box, .history-section, .update-form {
    margin-top: 20px;
    padding-top: 18px;
    border-top: 1px solid #e8eee9;
  }
  .identity-box {
    padding: 14px;
    border: 1px solid #dcece3;
    border-radius: 10px;
    background: #f7fbf8;
  }
  .identity-box p { display: flex; justify-content: space-between; gap: 15px; margin: 8px 0 0; }
  .identity-box strong { font-size: 12px; text-align: right; overflow-wrap: anywhere; }
  .description-box p { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; }
  .privacy-hint {
    margin: 13px 0 0;
    padding: 10px 12px;
    border-radius: 8px;
    background: #f1f5f9;
    color: #475569;
    font-size: 12px;
  }
  .history-list { display: grid; gap: 10px; }
  .history-item {
    padding: 13px;
    border: 1px solid #e7ede9;
    border-radius: 10px;
  }
  .history-top time { color: #718078; font-size: 11px; }
  .history-item p { margin: 10px 0 0; font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .internal-note { color: #72551d; background: #fffbeb; padding: 9px; border-radius: 7px; }
  .update-form { display: block; }
  .primary-button, .secondary-button, .icon-button {
    border: 0;
    border-radius: 9px;
    padding: 11px 15px;
    cursor: pointer;
    font-weight: 700;
    font-size: 12px;
  }
  .primary-button {
    width: 100%;
    margin-top: 17px;
    background: #0d6b50;
    color: white;
  }
  .primary-button:hover { background: #09563f; }
  .secondary-button { background: #e8f2ec; color: #145b43; }
  .icon-button { background: #edf5f0; color: #145b43; font-size: 20px; padding: 4px 12px; }
  button:disabled { opacity: .55; cursor: not-allowed; }
  .notice {
    max-width: 1500px;
    margin: 0 auto 16px;
    padding: 12px 15px;
    border-radius: 9px;
    font-size: 13px;
    line-height: 1.5;
  }
  .notice.error { background: #fff1f0; color: #a12b25; border: 1px solid #f5d1ce; }
  .notice.success { background: #eaf8ef; color: #17633d; border: 1px solid #ccebd7; }
  .access-panel { max-width: 1500px; margin: 20px auto; padding: 24px; }
  .access-panel p { color: #64756d; font-size: 13px; }
  .empty-state { color: #718078; text-align: center; padding: 22px 8px; font-size: 13px; }
  .closed-notice { margin-top: 20px; padding: 13px; border-radius: 9px; background: #f1f5f9; color: #475569; font-size: 12px; }
  .page-footer { max-width: 1500px; margin: 25px auto 0; color: #87948d; font-size: 11px; text-align: center; }
  .login-panel {
    width: min(100%, 430px);
    box-sizing: border-box;
    margin: 6vh auto;
    padding: 30px;
  }
  .brand-mark {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border-radius: 13px;
    background: #0d6b50;
    color: white;
    font-size: 13px;
    font-weight: 800;
    margin-bottom: 22px;
  }
  .login-panel h1 { font-size: 25px; margin: 7px 0; }
  .login-panel form { margin-top: 22px; }
  .security-note { margin: 18px 0 0; color: #87948d; font-size: 11px; line-height: 1.6; }
  .loading-panel { max-width: 430px; margin: 10vh auto; padding: 25px; text-align: center; color: #64756d; }
  @media (max-width: 850px) {
    .workspace { grid-template-columns: 1fr; }
    .complaint-list { max-height: 420px; }
  }
  @media (max-width: 600px) {
    .complaint-admin { padding: 20px 12px; }
    .topbar { align-items: flex-start; flex-direction: column; }
    .account-area { width: 100%; justify-content: space-between; }
    .summary-row { grid-template-columns: 1fr 1fr; gap: 8px; }
    .summary-card { padding: 13px; }
    .summary-card strong { font-size: 21px; }
    .list-panel, .detail-panel { padding: 15px; }
    .detail-meta { grid-template-columns: 1fr; }
    .detail-heading { flex-direction: column; }
    .identity-box p { flex-direction: column; gap: 3px; }
    .identity-box strong { text-align: left; }
  }
`;

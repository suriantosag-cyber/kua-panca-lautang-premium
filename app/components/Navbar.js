'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

const menus = [
  {
    label: 'Profil',
    items: [
      ['Profil KUA', '/profil#profil-kua'],
      ['Visi dan Misi', '/profil#visi'],
      ['Wilayah Kerja', '/profil#wilayah-kerja'],
      ['Struktur Organisasi dan Staf', '/profil#struktur-organisasi'],
    ],
  },
  {
    label: 'Ruang Layanan',
    items: [
      ['Layanan Perkawinan', '/profil#layanan-perkawinan'],
      ['Jadwal Akad Nikah', '/jadwal-nikah'],
      ['Bimbingan Perkawinan', '/bimbingan-perkawinan'],
      ['Kajian Keluarga Sakinah', '/kajian-keluarga-sakinah'],
      ['Panduan Buku Nikah', '/panduan-buku-nikah'],
      ['Layanan Pasca-Nikah', '/layanan-pasca-nikah'],
      ['Kemasjidan, Zakat dan Wakaf', '/profil#layanan-kemasjidan'],
      ['Kalkulator Zakat', '/layanan-zakat'],
      ['Layanan Kemasjidan', '/layanan/kemasjidan'],
      ['Layanan Halal (SEHATI)', '/layanan-halal'],
      ['Konsultasi Keagamaan', '/profil#layanan-sosial'],
      ['Ajukan Layanan', '/ajukan-layanan'],
      ['Cek Status Berkas', '/cek-status-berkas'],
      ['Pengaduan Masyarakat', '/pengaduan'],
    ],
  },
  {
    label: 'Data & Statistik',
    items: [
      ['Data Masjid dan Mushalla', '/data-masjid'],
      ['Data Wakaf', '/data-wakaf'],
      ['Statistik Layanan', '/'],
      ['Jadwal Akad Nikah', '/jadwal-nikah'],
    ],
  },
  {
    label: 'Pusat Informasi',
    items: [
      ['FAQ — Pertanyaan Umum', '/faq'],
      ['Tarif Layanan', '/tarif-layanan'],
    ],
  },
  {
    label: 'Pusat Unduhan',
    items: [
      ['Persyaratan Perkawinan', '/profil#persyaratan-perkawinan'],
      ['Formulir dan Panduan', '/unduhan'],
      ['Materi Dakwah', '/materi-dakwah'],
      ['Khutbah Jumat', '/khutbah-jumat'],
    ],
  },
  {
    label: 'Galeri Kegiatan',
    items: [
      ['Kegiatan KUA', '/kegiatan'],
      ['Dokumentasi Kegiatan', '/kegiatan'],
    ],
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState('');

  function closeMenu() {
    setMobileOpen(false);
    setExpanded('');
  }

  return (
    <header className={`top kuaNavbar${pathname === "/pengaduan" ? " kuaNavbarStatic" : ""}`}>
      <div className="wrap kuaNavInner">
        <Link href="/" className="brand kuaBrand" onClick={closeMenu}>
          <img
            className="brandmark kuaBrandmark"
            src="/logo-kemenag-kua.png"
            alt="Lambang Kementerian Agama Republik Indonesia"
          />
          <span className="kuaBrandTitle">KUA Panca Lautang</span>
        </Link>

        <button
          type="button"
          className="kuaMenuToggle"
          aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileOpen}
          aria-controls="kua-navigation"
          onClick={() => setMobileOpen((value) => !value)}
        >
          <span aria-hidden="true">{mobileOpen ? '\u2715' : '\u2630'}</span>
          <span>{mobileOpen ? 'Tutup' : 'Menu'}</span>
        </button>

        <nav
          id="kua-navigation"
          className={`navlinks kuaNavLinks${mobileOpen ? ' isOpen' : ''}`}
          aria-label="Navigasi utama"
        >
          <Link href="/" onClick={closeMenu}>Beranda</Link>

          {menus.map((menu) => (
            <div className="kuaNavGroup" key={menu.label}>
              <button
                type="button"
                className="kuaDropdownToggle"
                aria-expanded={expanded === menu.label}
                onClick={() =>
                  setExpanded((current) =>
                    current === menu.label ? '' : menu.label
                  )
                }
              >
                {menu.label}
                <span aria-hidden="true">{'\u2304'}</span>
              </button>

              <div
                className={`kuaDropdown${expanded === menu.label ? ' isExpanded' : ''}`}
              >
                {menu.items.map(([label, href]) => (
                  <Link key={label} href={href} onClick={closeMenu}>
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}

          <Link href="/#kontak" onClick={closeMenu}>Kontak</Link>
        </nav>
      </div>
    </header>
  );
}

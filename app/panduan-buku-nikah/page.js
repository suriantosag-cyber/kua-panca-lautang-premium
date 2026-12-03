import LayananEdukasiPage from "../components/LayananEdukasiPage";

export const metadata = {
  title: "Panduan Buku Nikah | KUA Panca Lautang",
  description: "Informasi pemeriksaan data, perawatan, perbaikan, dan penggantian buku nikah dari KUA Panca Lautang.",
};

const sections = [
  {
    title: "Mengenali dan memeriksa data buku nikah",
    body: "Periksa data pada buku nikah dan cocokkan dengan dokumen identitas serta dokumen pencatatan perkawinan yang dimiliki.",
    points: [
      "Periksa nama suami dan istri serta ejaan identitas.",
      "Periksa tempat dan tanggal lahir masing-masing.",
      "Periksa tanggal dan tempat pencatatan perkawinan.",
      "Simpan buku nikah dengan baik dan hindari kerusakan."
    ]
  },
  {
    title: "Jika terdapat kesalahan atau ketidaksesuaian data",
    body: "Jangan mengubah, mencoret, atau memperbaiki sendiri informasi pada buku nikah. Konsultasikan kepada KUA tempat pencatatan perkawinan untuk pemeriksaan dokumen dan penjelasan prosedur perbaikan.",
    points: [
      "Siapkan buku nikah asli.",
      "Siapkan dokumen identitas dan dokumen pendukung yang relevan.",
      "Ikuti hasil pemeriksaan serta persyaratan dari petugas KUA."
    ]
  },
  {
    title: "Jika buku nikah rusak",
    body: "Permohonan penerbitan buku nikah pengganti diajukan ke KUA tempat akad nikah dilaksanakan. Siapkan buku nikah yang rusak dan dokumen persyaratan sesuai standar pelayanan yang berlaku.",
    points: [
      "Bawa buku nikah yang rusak.",
      "Siapkan identitas suami dan istri serta dokumen pendukung.",
      "Konfirmasikan persyaratan terbaru kepada KUA sebelum mengajukan."
    ]
  },
  {
    title: "Jika buku nikah hilang",
    body: "Untuk permohonan buku nikah pengganti karena hilang, masyarakat perlu menyiapkan surat keterangan kehilangan dari kepolisian serta dokumen identitas dan persyaratan pendukung sesuai ketentuan.",
    points: [
      "Urus surat keterangan kehilangan dari kepolisian.",
      "Siapkan identitas suami dan istri.",
      "Ajukan permohonan ke KUA tempat akad nikah dilaksanakan."
    ]
  },
  {
    title: "Pemeriksaan keaslian buku nikah",
    body: "Situs ini tidak menyediakan layanan verifikasi keaslian buku nikah secara otomatis. Jika membutuhkan kepastian mengenai pencatatan perkawinan atau dokumen, mintalah konfirmasi melalui KUA yang berwenang memeriksa register pencatatan."
  }
];

export default function PanduanBukuNikahPage() {
  return (
    <LayananEdukasiPage
      eyebrow="INFORMASI DOKUMEN PERKAWINAN"
      title="Panduan Buku Nikah"
      intro="Kenali data dalam buku nikah, pahami cara menjaga dokumen, dan ketahui langkah yang perlu dilakukan jika terjadi kesalahan, kerusakan, atau kehilangan."
      sections={sections}
      note="Persyaratan administratif dapat mengikuti ketentuan dan standar pelayanan yang berlaku. Hubungi KUA terlebih dahulu untuk memastikan dokumen yang perlu disiapkan. Informasi ini bukan pengganti pemeriksaan resmi oleh petugas."
    />
  );
}

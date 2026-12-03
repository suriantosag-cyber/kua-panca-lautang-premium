import LayananEdukasiPage from "../components/LayananEdukasiPage";

export const metadata = {
  title: "Layanan Pasca-Nikah | KUA Panca Lautang",
  description: "Informasi edukasi dan pendampingan keluarga setelah menikah dari KUA Panca Lautang.",
};

const sections = [
  {
    title: "Konsultasi dan komunikasi pasangan",
    body: "Komunikasi yang sehat membantu pasangan memahami kebutuhan, harapan, dan perbedaan secara saling menghormati.",
    points: [
      "Biasakan mendengarkan tanpa menghakimi.",
      "Sampaikan pendapat dengan santun dan jelas.",
      "Cari waktu yang tepat untuk membicarakan persoalan.",
      "Utamakan penyelesaian masalah, bukan saling menyalahkan."
    ]
  },
  {
    title: "Penguatan keluarga sakinah",
    body: "Keluarga yang harmonis dibangun melalui tanggung jawab bersama, kasih sayang, penghormatan, dan komitmen untuk terus memperbaiki diri.",
    points: [
      "Bangun kebiasaan saling menghargai.",
      "Bicarakan pembagian tanggung jawab keluarga.",
      "Jaga kepercayaan dan privasi pasangan.",
      "Tumbuhkan kehidupan keluarga yang religius dan penuh kepedulian."
    ]
  },
  {
    title: "Pengasuhan dan pendidikan anak",
    body: "Pengasuhan membutuhkan kerja sama orang tua, keteladanan, perlindungan, serta komunikasi yang sesuai dengan tahap perkembangan anak.",
    points: [
      "Berikan perhatian dan waktu berkualitas.",
      "Terapkan disiplin tanpa kekerasan atau penghinaan.",
      "Dampingi pendidikan dan lingkungan pergaulan anak.",
      "Bangun kesepakatan pola pengasuhan bersama."
    ]
  },
  {
    title: "Pengelolaan ekonomi keluarga",
    body: "Perencanaan keuangan yang terbuka dapat membantu keluarga menentukan prioritas dan mengurangi konflik terkait kebutuhan rumah tangga.",
    points: [
      "Susun anggaran berdasarkan kebutuhan bersama.",
      "Bicarakan pemasukan, pengeluaran, dan tanggungan.",
      "Siapkan dana darurat sesuai kemampuan.",
      "Hindari keputusan keuangan besar tanpa komunikasi."
    ]
  },
  {
    title: "Mencari bantuan ketika menghadapi masalah",
    body: "Apabila persoalan keluarga sulit diselesaikan sendiri, pertimbangkan untuk mencari bantuan dari pihak yang kompeten. KUA dapat menjadi tempat memperoleh informasi dan arahan mengenai layanan yang sesuai.",
    points: [
      "Jelaskan persoalan secara jujur dan proporsional.",
      "Jaga kerahasiaan informasi pribadi.",
      "Mintalah rujukan kepada tenaga profesional jika diperlukan."
    ]
  }
];

export default function LayananPascaNikahPage() {
  return (
    <LayananEdukasiPage
      eyebrow="EDUKASI DAN PENDAMPINGAN KELUARGA"
      title="Layanan Pasca-Nikah"
      intro="Pernikahan adalah awal perjalanan membangun keluarga. Temukan informasi untuk memperkuat komunikasi, pengasuhan, tanggung jawab, dan keharmonisan rumah tangga."
      sections={sections}
      note="Halaman ini menyediakan edukasi dan informasi awal, bukan layanan konsultasi daring atau layanan darurat. Untuk informasi pendampingan yang tersedia, silakan hubungi KUA Panca Lautang. Jika terjadi kekerasan atau ancaman keselamatan, utamakan keselamatan dan hubungi layanan berwenang."
    />
  );
}

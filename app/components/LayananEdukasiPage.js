export default function LayananEdukasiPage({ eyebrow, title, intro, sections, note }) {
  return (
    <main className="bimwin-page">
      <section className="bimwin-hero">
        <p className="bimwin-label">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{intro}</p>
      </section>
      <section className="bimwin-content">
        <h2>Panduan dan informasi layanan</h2>
        <p className="bimwin-intro">
          Pelajari informasi berikut. Untuk pemeriksaan dokumen atau layanan
          administratif, ikuti arahan petugas KUA sesuai ketentuan yang berlaku.
        </p>
        <div className="bimwin-list">
          {sections.map((section) => (
            <details className="bimwin-item" key={section.title}>
              <summary>{section.title}</summary>
              <div className="bimwin-detail">
                <p>{section.body}</p>
                {section.points?.length > 0 && (
                  <ul>
                    {section.points.map((point) => <li key={point}>{point}</li>)}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>
        <aside className="bimwin-note">
          <h2>Informasi penting</h2>
          <p>{note}</p>
          <a href="/#kontak">Hubungi KUA Panca Lautang</a>
        </aside>
      </section>
    </main>
  );
}

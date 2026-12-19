import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: { canonical: 'https://akarbi.fr/' },
}

// Indique à Google le nom et le logo de la marque.
const MARQUE = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://akarbi.fr/#marque',
      name: 'AKARBI',
      url: 'https://akarbi.fr/',
      logo: 'https://akarbi.fr/logo-akarbi.png',
    },
    {
      '@type': 'WebSite',
      name: 'AKARBI',
      url: 'https://akarbi.fr/',
      publisher: { '@id': 'https://akarbi.fr/#marque' },
    },
  ],
}

export default function Page() {
  return (
    <main className="site-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(MARQUE) }} />
      <iframe
        className="site-frame"
        src="/akarbi-gate/compte-a-rebours.html"
        title="AKARBI — Compte à rebours"
      />
    </main>
  )
}

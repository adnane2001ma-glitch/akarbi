'use client'

import { useEffect, useMemo, useState } from 'react'
import Entete from '../Entete'
import { api } from '../outils'

type Inscrit = {
  id: number; email: string; consentement: boolean; source: string | null; utm_source: string | null; utm_campaign: string | null; created_at: string
}

const FILTRES = [
  { cle: 'tous', nom: 'Tous' },
  { cle: 'actifs', nom: 'Inscrits' },
  { cle: 'desinscrits', nom: 'Désinscrits' },
] as const

const date = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const origine = (i: Inscrit) => [i.source, i.utm_source, i.utm_campaign].filter(Boolean).join(' · ')

// Une apostrophe devant = + - @ empêche Excel d'exécuter une formule glissée dans un champ du formulaire.
const cellule = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`

export default function Inscrits() {
  const [inscrits, setInscrits] = useState<Inscrit[] | null>(null)
  const [erreur, setErreur] = useState('')
  const [q, setQ] = useState('')
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]['cle']>('tous')
  const [copie, setCopie] = useState('')

  useEffect(() => { api<Inscrit[]>('/api/admin/inscrits').then(setInscrits).catch((e) => setErreur(e.message)) }, [])

  const actifs = useMemo(() => inscrits?.filter((i) => i.consentement) ?? [], [inscrits])
  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (inscrits ?? []).filter((i) =>
      (filtre === 'tous' || i.consentement === (filtre === 'actifs')) && (!t || `${i.email} ${origine(i)}`.toLowerCase().includes(t)))
  }, [inscrits, q, filtre])

  async function copier() {
    try {
      await navigator.clipboard.writeText(actifs.map((i) => i.email).join(', '))
      setCopie('Copié')
    } catch {
      setCopie('Copie impossible')
    }
    setTimeout(() => setCopie(''), 2000)
  }

  function exporter() {
    const lignes = [['Email', 'Statut', 'Origine', 'Inscrit le'], ...visibles.map((i) => [i.email, i.consentement ? 'Inscrit' : 'Désinscrit', origine(i), date(i.created_at)])]
    // \uFEFF et « ; » : Excel en français ouvre le fichier avec les accents et les colonnes
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lignes.map((l) => l.map(cellule).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `akarbi-emails-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <Entete />
      <main className="a-wrap">
        <h1 className="a-h1">Les emails</h1>
        <p className="a-sous">
          {inscrits ? `${actifs.length} inscrit${actifs.length > 1 ? 's' : ''} · ${inscrits.length - actifs.length} désinscrit${inscrits.length - actifs.length > 1 ? 's' : ''}` : erreur ? '' : 'Chargement…'}
        </p>
        {erreur && <p className="a-msg a-msg--erreur" role="alert">{erreur}</p>}
        {inscrits?.length === 0 && <p className="a-aide">Personne n’a encore laissé son email.</p>}
        {inscrits && inscrits.length > 0 && (
          <>
            <input type="text" aria-label="Rechercher" placeholder="Rechercher un email, une origine…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="a-ligne" style={{ justifyContent: 'space-between', margin: '14px 0 18px' }}>
              <div className="a-puces">
                {FILTRES.map((f) => <button key={f.cle} type="button" className="a-puce" aria-pressed={filtre === f.cle} onClick={() => setFiltre(f.cle)}>{f.nom}</button>)}
              </div>
              <div className="a-actions">
                <button type="button" className="a-btn" onClick={copier} disabled={!actifs.length}><span aria-live="polite">{copie || 'Copier les inscrits'}</span></button>
                <button type="button" className="a-btn" onClick={exporter} disabled={!visibles.length}>Exporter en CSV</button>
              </div>
            </div>
            {visibles.length === 0 && <p className="a-aide">Aucun email ne correspond.</p>}
          </>
        )}
        <div className="a-produits">
          {visibles.map((i) => (
            <article key={i.id} className="a-produit" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <div>
                <h3 style={{ overflowWrap: 'anywhere' }}>{i.email}</h3>
                <p>{date(i.created_at)}{origine(i) && ` · ${origine(i)}`}</p>
              </div>
              <span className={`a-badge ${i.consentement ? 'a-badge--on' : 'a-badge--off'}`}>{i.consentement ? 'Inscrit' : 'Désinscrit'}</span>
            </article>
          ))}
        </div>
      </main>
    </>
  )
}

'use client'

import { useEffect, useMemo, useState } from 'react'
import { VISITES_SQL } from '@/lib/visites-sql'
import Entete from '../Entete'
import { api } from '../outils'
import Courbe, { type Jour } from './Courbe'
import './visites.css'

type Ligne = { nom: string; visiteurs: number }
type Stats = {
  manque?: boolean; jours: Jour[]; pages: Ligne[]; origines: Ligne[]; mobiles: number; debut: string; fin: string
  avant: { visiteurs: number; pages: number; jours: number }
}

const PERIODES = [7, 30, 90]
const NOMS: Record<string, string> = { 'compte-a-rebours': 'Compte à rebours', accueil: 'Accueil', produits: 'Produits', heritage: 'Héritage', achira: 'ACHIRA', univers: 'Univers AKARBI' }
type Produit = { id: string; name: string; color?: string }
const nb = (n: number) => n.toLocaleString('fr-FR')
const s = (n: number) => (n > 1 ? 's' : '')

// tous les jours de la période, y compris ceux sans visite
function completer(d: Stats): Jour[] {
  const par = new Map(d.jours.map((j) => [j.jour, j]))
  const l: Jour[] = []
  for (let t = Date.parse(d.debut + 'T12:00:00Z'); t <= Date.parse(d.fin + 'T12:00:00Z'); t += 864e5) {
    const jour = new Date(t).toISOString().slice(0, 10)
    l.push(par.get(jour) ?? { jour, visiteurs: 0, pages: 0 })
  }
  return l
}

export default function Visites() {
  const [n, setN] = useState(30)
  const [d, setD] = useState<Stats | null>(null)
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(true)
  const [essai, setEssai] = useState(0)
  const [pieces, setPieces] = useState<Record<string, string>>({})

  // le nom des pièces vient du catalogue : « Pièce · Veste Signature — Pétrole »
  useEffect(() => {
    fetch('/api/catalogue').then((r) => r.json()).then((c: { produits?: Produit[] }) =>
      setPieces(Object.fromEntries((c.produits ?? []).map((p) => [p.id, [p.name, p.color].filter(Boolean).join(' — ')])))).catch(() => {})
  }, [])
  const nomPage = (p: string) => NOMS[p] ?? (p.startsWith('piece/') ? 'Pièce · ' + (pieces[p.slice(6)] ?? p.slice(6)) : p.replace(/^selection\//, 'Héritage · '))

  useEffect(() => {
    let actif = true
    setCharge(true)
    setErreur('')
    api<Stats>(`/api/admin/visites?jours=${n}`)
      .then((x) => { if (actif) setD(x) })
      .catch((e) => { if (actif) setErreur(e.message) })
      .finally(() => { if (actif) setCharge(false) })
    return () => { actif = false }
  }, [n, essai])

  const jours = useMemo(() => (d && !d.manque ? completer(d) : []), [d])
  const visiteurs = jours.reduce((a, j) => a + j.visiteurs, 0)
  const pages = jours.reduce((a, j) => a + j.pages, 0)
  const ici = jours[jours.length - 1]

  return (
    <>
      <Entete />
      <main className="a-wrap">
        <h1 className="a-h1">Les visites</h1>
        <p className="a-sous">Les personnes qui ouvrent le site, jour par jour.</p>
        {erreur && <p className="a-msg a-msg--erreur" role="alert">{erreur}</p>}
        {!d && !erreur && <p className="a-aide">Chargement…</p>}
        {d?.manque && <Installer onFait={() => setEssai((x) => x + 1)} charge={charge} />}
        {d && !d.manque && (
          <>
            <div className="a-puces" role="group" aria-label="Période" style={{ marginBottom: 18 }}>
              {PERIODES.map((p) => <button key={p} type="button" className="a-puce" aria-pressed={n === p} onClick={() => setN(p)}>{p} jours</button>)}
            </div>
            <div className="v-corps" data-charge={charge || undefined}>
              <div className="v-tuiles">
                <Tuile nom={`Visiteurs sur ${jours.length} jours`} valeur={visiteurs} avant={d.avant.jours ? d.avant.visiteurs : null} n={jours.length} grand />
                <Tuile nom="Visiteurs aujourd’hui" valeur={ici?.visiteurs ?? 0} />
                <Tuile nom="Pages vues" valeur={pages} avant={d.avant.jours ? d.avant.pages : null} n={jours.length} />
                <Tuile nom="Sur téléphone" valeur={visiteurs ? Math.round((100 * d.mobiles) / visiteurs) : 0} unite=" %" />
              </div>

              <section className="a-carte">
                <h2 className="a-h2">Visiteurs par jour</h2>
                {pages === 0 ? (
                  <p className="a-aide">Aucune visite comptée sur cette période. Les visites apparaissent dès que quelqu’un ouvre le site.</p>
                ) : (
                  <>
                    <Courbe jours={jours} en_cours />
                    <details className="v-table">
                      <summary>Voir les chiffres</summary>
                      <table>
                        <thead><tr><th scope="col">Jour</th><th scope="col">Visiteurs</th><th scope="col">Pages vues</th></tr></thead>
                        <tbody>
                          {[...jours].reverse().map((j) => (
                            <tr key={j.jour}>
                              <th scope="row">{new Date(j.jour + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</th>
                              <td>{nb(j.visiteurs)}</td><td>{nb(j.pages)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </details>
                  </>
                )}
              </section>

              {pages > 0 && (
                <div className="a-grille2">
                  <Classement titre="Pages les plus vues" lignes={d.pages.map((x) => ({ ...x, nom: nomPage(x.nom) }))} />
                  <Classement titre="D’où ils viennent" lignes={d.origines.map((x) => ({ ...x, nom: x.nom === 'Direct' ? 'Lien direct ou inconnu' : x.nom }))} />
                </div>
              )}
              <p className="a-aide">Une personne qui revient un autre jour est comptée à nouveau. Vos propres visites ne comptent pas tant que vous êtes connecté au dashboard. Comptage sans cookie.</p>
            </div>
          </>
        )}
      </main>
    </>
  )
}

function Tuile({ nom, valeur, unite = '', avant = null, n, grand }: { nom: string; valeur: number; unite?: string; avant?: number | null; n?: number; grand?: boolean }) {
  const ecart = avant == null ? null : valeur - avant
  return (
    <div className={`a-carte v-tuile${grand ? ' v-tuile--grand' : ''}`}>
      <span>{nom}</span>
      <b>{nb(valeur)}{unite}</b>
      {ecart != null && <small>{ecart === 0 ? `Comme les ${n} jours d’avant` : `${ecart > 0 ? '+' : '−'}${nb(Math.abs(ecart))} par rapport aux ${n} jours d’avant`}</small>}
    </div>
  )
}

function Classement({ titre, lignes }: { titre: string; lignes: Ligne[] }) {
  const max = Math.max(1, ...lignes.map((l) => l.visiteurs))
  return (
    <section className="a-carte">
      <h2 className="a-h2">{titre}</h2>
      {lignes.length === 0 && <p className="a-aide">Rien pour l’instant.</p>}
      <ul className="v-liste">
        {lignes.map((l) => (
          <li key={l.nom}>
            <span>{l.nom}</span>
            <b>{nb(l.visiteurs)}<span className="v-cache"> visiteur{s(l.visiteurs)}</span></b>
            <i style={{ width: `${(100 * l.visiteurs) / max}%` }} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Installer({ onFait, charge }: { onFait: () => void; charge: boolean }) {
  const [copie, setCopie] = useState('')
  async function copier() {
    try { await navigator.clipboard.writeText(VISITES_SQL); setCopie('Copié') } catch { setCopie('Copie impossible : sélectionnez le code ci-dessous') }
    setTimeout(() => setCopie(''), 3000)
  }
  return (
    <section className="a-carte a-pile">
      <h2 className="a-h2" style={{ margin: 0 }}>Dernière étape : activer le compteur</h2>
      <ol className="v-etapes">
        <li>Copiez le code avec ce bouton. <button type="button" className="a-btn a-btn--plein" onClick={copier}><span aria-live="polite">{copie || 'Copier le code'}</span></button></li>
        <li>Ouvrez <a href="https://supabase.com/dashboard/project/_/sql/new" target="_blank" rel="noopener">l’éditeur SQL de Supabase</a> et choisissez le projet AKARBI.</li>
        <li>Collez le code, puis cliquez sur « Run ».</li>
        <li>Revenez ici. <button type="button" className="a-btn" onClick={onFait} disabled={charge}>{charge ? 'Vérification…' : 'J’ai fini, vérifier'}</button></li>
      </ol>
      <p className="a-aide">À faire une seule fois. Vos autres données ne sont pas touchées.</p>
      <details><summary>Voir le code</summary><pre className="v-code">{VISITES_SQL}</pre></details>
    </section>
  )
}

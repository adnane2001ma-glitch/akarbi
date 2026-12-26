'use client'

import { useEffect, useState } from 'react'
import type { Commande } from '@/lib/commandes'
import { STATUTS, type Statut } from '@/lib/statuts'
import Entete from '../Entete'
import { api } from '../outils'

// Commandes payées sur le site (Stripe les envoie ici). On suit chaque colis : statut et numéro de suivi.

type Reponse = { manque: boolean; sql?: string; commandes?: Commande[]; stripe: boolean; webhook: boolean; email: boolean }
const SYMBOLE = { eur: ' €', mad: ' MAD', usd: ' $' } as const
const montant = (n: number, d: Commande['devise']) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + SYMBOLE[d]
const date = (s: string) => new Date(s).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })

export default function AdminCommandes() {
  const [d, setD] = useState<Reponse | null>(null)
  const [erreur, setErreur] = useState('')
  const [essai, setEssai] = useState(0)
  const [ouverte, setOuverte] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    setErreur('')
    api<Reponse>('/api/admin/commandes').then(setD).catch((e) => setErreur(e.message))
  }, [essai])

  async function maj(id: string, p: { statut?: Statut; suivi?: string }) {
    setErreur(''); setInfo('')
    try {
      const r = await api<{ commande: Commande; email?: boolean }>(`/api/admin/commandes/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) })
      setD((x) => x && { ...x, commandes: x.commandes?.map((c) => (c.id === id ? r.commande : c)) })
      if (p.statut === 'expediee') setInfo(r.email ? `Email envoyé au client : commande n° ${r.commande.numero} en route.` : `Commande n° ${r.commande.numero} expédiée. L’email au client n’a pas pu partir (vérifiez Resend dans Vercel).`)
    } catch (e) { setErreur((e as Error).message) }
  }

  const liste = d?.commandes ?? []
  return (
    <>
      <Entete />
      <main className="a-wrap">
        <h1 className="a-h1">Les commandes</h1>
        <p className="a-sous">Chaque paiement réussi arrive ici, avec l’adresse de livraison.</p>
        {erreur && <p className="a-msg a-msg--erreur" role="alert">{erreur}</p>}
        {info && <p className="a-msg a-msg--ok" role="status" data-info>{info}</p>}
        {!d && !erreur && <p className="a-aide">Chargement…</p>}
        {d && !d.stripe && (
          <p className="a-msg a-msg--erreur" data-etat-stripe>
            Le paiement n’est pas encore branché : il manque les clés Stripe dans Vercel (STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET).
            En attendant, le bouton « Commander » du panier affiche « Le paiement ouvre très bientôt ».
          </p>
        )}
        {d?.stripe && !d.webhook && <p className="a-msg a-msg--erreur">Il manque STRIPE_WEBHOOK_SECRET dans Vercel : les paiements passeraient mais les commandes n’arriveraient pas ici.</p>}
        {d?.manque && d.sql && <Installer sql={d.sql} onFait={() => setEssai((x) => x + 1)} />}
        {d && !d.manque && (
          liste.length === 0 ? <p className="a-carte" data-vide>Aucune commande pour l’instant.</p> : (
            <div className="a-pile" data-commandes>
              {liste.map((c) => (
                <section key={c.id} className="a-carte" data-commande={c.numero}>
                  <button type="button" className="cm-tete" aria-expanded={ouverte === c.id} onClick={() => setOuverte(ouverte === c.id ? '' : c.id)}>
                    <strong>N° {c.numero}</strong>
                    <span>{c.nom || c.email}</span>
                    <span>{montant(c.total, c.devise)}</span>
                    <span className={'a-badge ' + (c.statut === 'annulee' ? 'a-badge--off' : 'a-badge--on')}>{STATUTS[c.statut]}</span>
                    <span className="a-aide">{date(c.created_at)}</span>
                  </button>
                  {ouverte === c.id && (
                    <div className="cm-corps">
                      <ul className="cm-articles">
                        {c.articles.map((a, i) => <li key={i}>{a.quantite} × {a.nom}{a.taille ? ` · Taille ${a.taille}` : ''} <span>{montant(a.prix * a.quantite, c.devise)}</span></li>)}
                        <li>Livraison <span>{c.livraison ? montant(c.livraison, c.devise) : 'Offerte'}</span></li>
                        <li><strong>Total</strong> <strong>{montant(c.total, c.devise)}</strong></li>
                      </ul>
                      <div className="cm-adresse">
                        <p><strong>{c.nom}</strong><br />{c.adresse.ligne1}{c.adresse.ligne2 ? <><br />{c.adresse.ligne2}</> : null}<br />
                          {[c.adresse.code_postal, c.adresse.ville].filter(Boolean).join(' ')}{c.adresse.region ? `, ${c.adresse.region}` : ''}<br />{c.adresse.pays}</p>
                        <p><a href={`mailto:${c.email}`}>{c.email}</a>{c.telephone ? <><br /><a href={`tel:${c.telephone}`}>{c.telephone}</a></> : null}</p>
                      </div>
                      <div className="a-ligne">
                        <label className="a-champ">Statut
                          <select value={c.statut} onChange={(e) => maj(c.id, { statut: e.target.value as Statut })} data-statut>
                            {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                        </label>
                        <label className="a-champ" style={{ flex: 1 }}>Numéro de suivi du colis
                          <input defaultValue={c.suivi} placeholder="Ex. 6A12345678901" onBlur={(e) => { if (e.target.value.trim() !== (c.suivi || '')) maj(c.id, { suivi: e.target.value }) }} data-suivi />
                        </label>
                      </div>
                      <p className="a-aide">Remplissez d’abord le numéro de suivi, puis passez en « Expédiée » : le client reçoit un email avec ce numéro.</p>
                      {c.paiement && <p className="a-aide">Paiement Stripe : {c.paiement}</p>}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )
        )}
      </main>
      <style>{`
        .cm-tete { all: unset; cursor: pointer; display: grid; grid-template-columns: auto minmax(0,1fr) auto auto auto; gap: 14px; align-items: center; width: 100%; }
        .cm-tete:focus-visible { outline: 2px solid var(--champ); outline-offset: 4px; border-radius: 6px; }
        .cm-corps { display: grid; gap: 18px; margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--ligne); }
        .cm-articles { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
        .cm-articles li { display: flex; justify-content: space-between; gap: 12px; }
        .cm-adresse { display: flex; gap: 40px; flex-wrap: wrap; }
        .cm-adresse p { margin: 0; line-height: 1.6; }
        .cm-code { overflow: auto; max-height: 320px; padding: 14px; border-radius: 10px; background: var(--nuit); border: 1px solid var(--ligne); font-size: 12px; line-height: 1.5; }
        @media (max-width: 640px) { .cm-tete { grid-template-columns: auto minmax(0,1fr) auto; } .cm-tete > .a-aide, .cm-tete > .a-badge { grid-column: 2 / -1; } }
      `}</style>
    </>
  )
}

function Installer({ sql, onFait }: { sql: string; onFait: () => void }) {
  const [copie, setCopie] = useState('')
  async function copier() {
    try { await navigator.clipboard.writeText(sql); setCopie('Copié') } catch { setCopie('Copie impossible : sélectionnez le code ci-dessous') }
    setTimeout(() => setCopie(''), 3000)
  }
  return (
    <section className="a-carte a-pile" data-installer>
      <h2 className="a-h2" style={{ margin: 0 }}>À faire une fois : créer la liste des commandes</h2>
      <p>Dans Supabase : SQL Editor → New query, collez le code, puis « Run ». <button type="button" className="a-btn a-btn--plein" onClick={copier}>{copie || 'Copier le code'}</button> <button type="button" className="a-btn" onClick={onFait}>J’ai fini, vérifier</button></p>
      <pre className="cm-code">{sql}</pre>
    </section>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import type { Livraison, Zone } from '@/lib/livraison'
import Entete from '../Entete'
import { api } from '../outils'

// Livraison : une zone par monnaie (le visiteur est rangé selon son pays, comme pour les prix).
// Chaque modification est enregistrée toute seule et vaut pour le panier et, plus tard, le paiement.

const SYMBOLE: Record<Zone['id'], string> = { mad: 'MAD', eur: '€', usd: '$' }
const PAYS: Record<Zone['id'], string> = {
  mad: 'Visiteurs au Maroc, prix en dirhams.',
  eur: 'Visiteurs en Europe (Union européenne, Royaume-Uni, Suisse…), prix en euros.',
  usd: 'Tous les autres pays, prix en dollars.',
}
type Etat = '' | 'attente' | 'envoi' | 'ok' | 'erreur'
const nombre = (v: string) => (v === '' ? null : Math.max(0, Number(v)))

export default function AdminLivraison() {
  const [l, setL] = useState<Livraison | null>(null)
  const [etat, setEtat] = useState<Etat>('')
  const [erreur, setErreur] = useState('')
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    api<{ livraison: Livraison }>('/api/admin/livraison').then((d) => setL(d.livraison)).catch((e) => setErreur(e.message))
  }, [])

  const changer = (i: number, p: Partial<Zone>) => {
    if (!l) return
    const n: Livraison = { zones: l.zones.map((z, k) => (k === i ? { ...z, ...p } : z)) }
    setL(n)
    setErreur('')
    setEtat('attente')
    if (minuteur.current) clearTimeout(minuteur.current)
    minuteur.current = setTimeout(async () => {
      setEtat('envoi')
      try {
        await api('/api/admin/livraison', { method: 'PUT', body: JSON.stringify(n) })
        setEtat('ok')
      } catch (e) {
        setEtat('erreur')
        setErreur((e as Error).message)
      }
    }, 700)
  }

  return (
    <>
      <Entete />
      <main className="a-wrap">
        <div className="a-ligne" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h1 className="a-h1">Livraison</h1>
            <p className="a-sous" style={{ marginBottom: 0 }}>Le prix et le délai affichés dans le panier, selon le pays du visiteur. Chaque modification est enregistrée toute seule.</p>
          </div>
          <span className={`ak-etat ak-etat--${etat || 'repos'}`} role="status">
            {{ '': 'À jour', attente: 'Modification…', envoi: 'Enregistrement…', ok: 'Enregistré', erreur: 'Non enregistré' }[etat]}
          </span>
        </div>
        {erreur && <p className="a-msg a-msg--erreur" role="alert" style={{ marginTop: 16 }}>{erreur}</p>}
        {!l ? (!erreur && <p className="a-aide">Chargement…</p>) : (
          <div className="a-pile" style={{ marginTop: 24 }}>
            {l.zones.map((z, i) => {
              const s = SYMBOLE[z.id]
              return (
                <section key={z.id} className="a-carte a-pile" data-zone={z.id} style={{ opacity: z.actif ? 1 : 0.6 }}>
                  <div className="a-ligne" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <h2 className="a-h2" style={{ marginBottom: 4 }}>{z.nom}</h2>
                      <p className="a-aide" style={{ margin: 0 }}>{PAYS[z.id]}</p>
                    </div>
                    <label className="a-case"><input type="checkbox" checked={z.actif} onChange={(e) => changer(i, { actif: e.target.checked })} /> <b>On livre</b></label>
                  </div>
                  <div className="a-grille2">
                    <label className="a-champ"><span>Nom de la zone</span>
                      <input type="text" maxLength={40} value={z.nom} onChange={(e) => changer(i, { nom: e.target.value })} />
                    </label>
                    <label className="a-champ"><span>Délai affiché</span>
                      <input type="text" maxLength={60} value={z.delai} placeholder="4 à 7 jours ouvrés" onChange={(e) => changer(i, { delai: e.target.value })} />
                    </label>
                    <label className="a-champ"><span>Prix de la livraison ({s})</span>
                      <input type="number" min={0} step="0.01" inputMode="decimal" value={z.prix} onChange={(e) => changer(i, { prix: nombre(e.target.value) ?? 0 })} />
                      <small>0 = toujours offerte.</small>
                    </label>
                    <label className="a-champ"><span>Offerte à partir de ({s})</span>
                      <input type="number" min={0} step="1" inputMode="decimal" value={z.offerte_des ?? ''} placeholder="jamais" onChange={(e) => changer(i, { offerte_des: nombre(e.target.value) })} />
                      <small>Vide : jamais offerte.</small>
                    </label>
                  </div>
                  <p className="a-aide" style={{ margin: 0 }} data-resume>
                    {!z.actif ? 'Pas de livraison dans cette zone : le panier le dit au visiteur.'
                      : z.prix === 0 ? `Livraison offerte, ${z.delai || 'délai non précisé'}.`
                      : `Livraison ${z.prix} ${s}${z.offerte_des != null ? `, offerte dès ${z.offerte_des} ${s} d’achat` : ''} · ${z.delai || 'délai non précisé'}.`}
                  </p>
                </section>
              )
            })}
          </div>
        )}
      </main>
    </>
  )
}

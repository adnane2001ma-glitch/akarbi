import { ecrire, lire } from './boutique'
import type { Devise } from './devise'

// Livraison réglée dans le dashboard (/admin/livraison), gardée dans livraison.json (stockage Supabase, sans SQL).
// Une zone par monnaie, comme les prix : Maroc (dirhams), Europe (euros), reste du monde (dollars).
export type Zone = {
  id: Devise
  nom: string
  actif: boolean // false : on ne livre pas encore cette zone
  prix: number // dans la monnaie de la zone ; 0 = toujours offerte
  offerte_des: number | null // commande à partir de laquelle la livraison est offerte ; vide = jamais
  delai: string
}
export type Livraison = { zones: Zone[] }

export const LIVRAISON_DEFAUT: Livraison = {
  zones: [
    { id: 'mad', nom: 'Maroc', actif: true, prix: 50, offerte_des: 2000, delai: '2 à 4 jours ouvrés' },
    { id: 'eur', nom: 'Europe', actif: true, prix: 15, offerte_des: 500, delai: '4 à 7 jours ouvrés' },
    { id: 'usd', nom: 'Reste du monde', actif: true, prix: 30, offerte_des: 600, delai: '7 à 12 jours ouvrés' },
  ],
}

const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const montant = (x: unknown, d: number | null) => {
  if (x === null || x === '') return null
  const n = Number(x)
  return Number.isFinite(n) && n >= 0 && n < 1e6 ? Math.round(n * 100) / 100 : d
}

export function nettoyerLivraison(x: unknown): Livraison {
  const recu = Array.isArray(obj(x).zones) ? (obj(x).zones as unknown[]).map(obj) : []
  return {
    zones: LIVRAISON_DEFAUT.zones.map((d) => {
      const z = recu.find((r) => r.id === d.id)
      if (!z) return { ...d }
      return {
        id: d.id,
        nom: typeof z.nom === 'string' && z.nom.trim() ? z.nom.trim().slice(0, 40) : d.nom,
        actif: typeof z.actif === 'boolean' ? z.actif : d.actif,
        prix: montant(z.prix, d.prix) ?? 0,
        offerte_des: 'offerte_des' in z ? montant(z.offerte_des, d.offerte_des) : d.offerte_des,
        delai: typeof z.delai === 'string' ? z.delai.trim().slice(0, 60) : d.delai,
      }
    }),
  }
}

// Frais de livraison d'une commande (sous-total dans la monnaie de la zone). null : zone pas livrée.
export function fraisLivraison(l: Livraison, devise: Devise, sousTotal: number) {
  const z = l.zones.find((x) => x.id === devise)
  if (!z || !z.actif) return null
  return z.offerte_des != null && sousTotal >= z.offerte_des ? 0 : z.prix
}

export const lireLivraison = () => lire('livraison.json', nettoyerLivraison)
export const ecrireLivraison = (l: Livraison) => ecrire('livraison.json', l)

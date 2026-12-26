// Monnaie selon le pays du visiteur (en-tête x-vercel-ip-country) : dirhams au Maroc, euros en Europe, dollars ailleurs.
export type Devise = 'eur' | 'mad' | 'usd'

const EUROPE = new Set(('AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK').split(' '))

export function deviseDuPays(pays: string | null | undefined): Devise {
  const p = (pays || '').toUpperCase()
  if (p === 'MA') return 'mad'
  if (!p || EUROPE.has(p)) return 'eur' // pays inconnu : euros
  return 'usd'
}

// UNE seule règle de prix, partout (boutique, panier, paiement, compte, dashboard) :
// le visiteur voit toujours UNE monnaie, celle de son pays. Un prix laissé vide dans le dashboard est
// calculé depuis l'euro (1 € = 11 MAD = 1,10 $), arrondi à la dizaine. Jamais de mélange de monnaies.
export const TAUX: Record<Devise, number> = { eur: 1, mad: 11, usd: 1.1 }
export const SYMBOLES: Record<Devise, string> = { eur: '€', mad: 'MAD', usd: '$' }
export const prixAuto = (eur: number, devise: Devise) => (devise === 'eur' ? eur : Math.round((eur * TAUX[devise]) / 10) * 10)
export const prixUsdAuto = (eur: number) => prixAuto(eur, 'usd')
type Prix = { eur?: number | null; mad?: number | null; usd?: number | null }
// prix d'une pièce dans la monnaie demandée (null si la pièce n'a aucun prix)
export function prixDans(p: Prix, devise: Devise): number | null {
  const v = p[devise]
  if (v != null) return Number(v)
  // base en euros ; à défaut, ramenée depuis l'autre prix connu
  const eur = p.eur != null ? Number(p.eur) : p.mad != null ? Number(p.mad) / TAUX.mad : p.usd != null ? Number(p.usd) / TAUX.usd : null
  return eur == null ? null : prixAuto(eur, devise)
}
export const montantDevise = (n: number, d: Devise) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}\u00a0${SYMBOLES[d]}`

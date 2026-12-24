// Monnaie selon le pays du visiteur (en-tête x-vercel-ip-country) : dirhams au Maroc, euros en Europe, dollars ailleurs.
export type Devise = 'eur' | 'mad' | 'usd'

const EUROPE = new Set(('AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK').split(' '))

export function deviseDuPays(pays: string | null | undefined): Devise {
  const p = (pays || '').toUpperCase()
  if (p === 'MA') return 'mad'
  if (!p || EUROPE.has(p)) return 'eur' // pays inconnu : euros
  return 'usd'
}

// Prix en dollars laissé vide dans le dashboard : calculé depuis l'euro (× 1,10), arrondi à la dizaine
export const TAUX_USD = 1.1
export const prixUsdAuto = (eur: number) => Math.round((eur * TAUX_USD) / 10) * 10

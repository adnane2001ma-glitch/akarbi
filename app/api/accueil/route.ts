import { NextResponse } from 'next/server'
import { lireAccueil } from '@/lib/accueil'
import { lireBoutique, lireFilm } from '@/lib/boutique'
import { lireLivraison } from '@/lib/livraison'
import { stripeActif } from '@/lib/stripe'

// Lu par le site (public/akarbi/index.html) à chaque visite : mise en scène vidéo (tannerie, veste…),
// plus `boutique` (contenu de l'accueil boutique) et `film` (film d'ouverture).
export async function GET() {
  const [{ accueil }, boutique, film, livraison] = await Promise.all([lireAccueil(), lireBoutique(), lireFilm(), lireLivraison()])
  return NextResponse.json(
    { ...accueil, boutique: boutique.enregistre ? boutique.valeur : null, film: film.valeur, livraison: livraison.valeur, paiement: stripeActif() },
    { headers: { 'cache-control': 'public, s-maxage=15, stale-while-revalidate=60' } },
  )
}

import { NextResponse } from 'next/server'
import type { Produit } from '@/lib/catalogue'
import { calculerCommande, centimes, PAYS_LIVRAISON } from '@/lib/commandes'
import { deviseDuPays } from '@/lib/devise'
import { lireLivraison } from '@/lib/livraison'
import { stripe, stripeActif } from '@/lib/stripe'
import { sb } from '@/lib/supabase'
import { supabaseServeur } from '@/lib/supabase/serveur'

// Bouton « Commander » : crée la page de paiement Stripe à partir du panier.
// Prix, monnaie (pays du visiteur) et livraison (dashboard) sont recalculés ici ; seul le contenu du panier vient du navigateur.
export async function POST(req: Request) {
  if (!stripeActif()) return NextResponse.json({ error: 'Le paiement en ligne ouvre très bientôt. Ton panier est gardé.' }, { status: 503 })

  const supabase = await supabaseServeur()
  const { data } = await supabase.auth.getUser()
  const membre = data.user
  if (!membre?.email) return NextResponse.json({ error: 'Connecte-toi à ton profil pour commander.', profil: true }, { status: 401 })

  const corps = (await req.json().catch(() => null)) as { articles?: unknown; pays?: string } | null
  // même règle que /api/pays (la boutique) : le ?pays d'essai, sinon le pays donné par Vercel.
  // Sans risque : Stripe ne livre que dans les pays de la zone de cette monnaie.
  const essai = typeof corps?.pays === 'string' && /^[A-Za-z]{2}$/.test(corps.pays) ? corps.pays : null
  const devise = deviseDuPays(essai || req.headers.get('x-vercel-ip-country'))

  const [rp, { valeur: livraison }] = await Promise.all([sb('rest/v1/produits?select=*&publie=eq.true'), lireLivraison()])
  if (!rp.ok) return NextResponse.json({ error: 'Le catalogue ne répond pas. Réessaie dans un instant.' }, { status: 502 })
  const produits = (await rp.json()) as Produit[]

  const calcul = calculerCommande(corps?.articles, produits, devise, livraison)
  if (!calcul.ok) return NextResponse.json({ error: calcul.erreur }, { status: 400 })
  const zone = livraison.zones.find((z) => z.id === devise)!

  const site = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/+$/, '')
  const image = (p?: Produit) => {
    const u = p?.photos?.[0]?.url
    return u ? (u.startsWith('http') ? u : site + u) : undefined
  }

  try {
    const session = await stripe<{ id: string; url: string }>('checkout/sessions', {
      mode: 'payment',
      locale: 'fr',
      customer_email: membre.email,
      client_reference_id: membre.id,
      line_items: calcul.articles.map((a) => ({
        quantity: a.quantite,
        price_data: {
          currency: devise,
          unit_amount: centimes(a.prix),
          product_data: { name: a.nom + (a.taille ? ` · Taille ${a.taille}` : ''), images: image(produits.find((p) => p.id === a.id)) ? [image(produits.find((p) => p.id === a.id))] : undefined },
        },
      })),
      shipping_address_collection: { allowed_countries: PAYS_LIVRAISON[devise] },
      shipping_options: [{
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: { amount: centimes(calcul.frais), currency: devise },
          display_name: `${calcul.frais ? 'Livraison' : 'Livraison offerte'} · ${zone.nom}${zone.delai ? ` (${zone.delai})` : ''}`.slice(0, 100),
        },
      }],
      phone_number_collection: { enabled: true },
      custom_text: { submit: { message: `En payant, tu acceptes les conditions générales de vente AKARBI : ${site}/akarbi-gate/cgv.html` } },
      // repris par le webhook pour enregistrer la commande telle qu'elle a été payée
      metadata: {
        user_id: membre.id,
        devise,
        // une pièce par champ (Stripe : 500 caractères par champ, 50 champs)
        ...Object.fromEntries(calcul.articles.map((a, i) => [`a${i}`, JSON.stringify([a.id, a.taille, a.quantite, a.prix, a.nom.slice(0, 200)])])),
        sous_total: String(calcul.sousTotal),
        livraison: String(calcul.frais),
      },
      success_url: `${site}/akarbi/index.html#/merci/{CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/akarbi/index.html#/produits`,
    })
    return NextResponse.json({ url: session.url })
  } catch (e) {
    console.error('Stripe paiement', e)
    return NextResponse.json({ error: 'Le paiement ne répond pas pour le moment. Réessaie dans un instant.' }, { status: 502 })
  }
}

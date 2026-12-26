import { NextResponse } from 'next/server'
import { enregistrerCommande, type Article, type Commande } from '@/lib/commandes'
import type { Devise } from '@/lib/devise'
import { envoyerConfirmation } from '@/lib/emails/commande'
import { lireLivraison } from '@/lib/livraison'
import { signatureValide } from '@/lib/stripe'

// Stripe prévient ici quand un paiement est réussi : la commande est enregistrée et le client reçoit son email.
// À déclarer dans Stripe (Développeurs → Webhooks) : https://akarbi.fr/api/stripe/webhook,
// événements checkout.session.completed et checkout.session.async_payment_succeeded.

type Adresse = { line1?: string; line2?: string; postal_code?: string; city?: string; state?: string; country?: string }
type Session = {
  id: string; payment_status: string; client_reference_id?: string | null; payment_intent?: string | null
  amount_subtotal?: number; amount_total?: number; currency?: string
  metadata?: Record<string, string>
  customer_details?: { email?: string; name?: string; phone?: string } | null
  shipping_details?: { name?: string; address?: Adresse } | null
  collected_information?: { shipping_details?: { name?: string; address?: Adresse } | null } | null
  shipping_cost?: { amount_total?: number } | null
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || ''
  const corps = await req.text()
  if (!signatureValide(corps, req.headers.get('stripe-signature'), secret)) return NextResponse.json({ error: 'signature invalide' }, { status: 400 })

  const evt = JSON.parse(corps) as { type: string; data: { object: Session } }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(evt.type)) return NextResponse.json({ ok: true, ignore: evt.type })
  const s = evt.data.object
  if (s.payment_status !== 'paid') return NextResponse.json({ ok: true, attente: true }) // virement, etc. : on attend la confirmation

  const md = s.metadata || {}
  const articles: Article[] = Object.keys(md).filter((k) => /^a\d+$/.test(k)).sort((a, b) => +a.slice(1) - +b.slice(1)).map((k) => {
    const [id, taille, qte, prix, nom] = JSON.parse(md[k]) as [string, string, number, number, string]
    return { id, taille, qte, prix, nom: nom || id }
  })
  const devise = (md.devise || s.currency || 'eur') as Devise
  const livr = s.collected_information?.shipping_details || s.shipping_details || {}
  const a = livr.address || {}
  const total = (s.amount_total ?? 0) / 100
  const fraisLivr = s.shipping_cost?.amount_total != null ? s.shipping_cost.amount_total / 100 : Number(md.livraison || 0)

  try {
    const c = await enregistrerCommande({
      id: s.id,
      user_id: s.client_reference_id || md.user_id || null,
      email: s.customer_details?.email || '',
      nom: livr.name || s.customer_details?.name || '',
      telephone: s.customer_details?.phone || '',
      adresse: { ligne1: a.line1 || '', ligne2: a.line2 || '', code_postal: a.postal_code || '', ville: a.city || '', region: a.state || '', pays: a.country || '' },
      articles,
      devise,
      sous_total: (s.amount_subtotal ?? Math.round((total - fraisLivr) * 100)) / 100,
      livraison: fraisLivr,
      total,
      paiement: s.payment_intent || '',
    })
    if (c && c.email) {
      const { valeur } = await lireLivraison()
      await envoyerConfirmation(c as Commande, valeur.zones.find((z) => z.id === devise)?.delai || '').catch((e) => console.error('email commande', e))
    }
    return NextResponse.json({ ok: true, nouvelle: !!c })
  } catch (e) {
    // 500 : Stripe réessaiera plus tard (jusqu'à 3 jours)
    console.error('webhook commande', e)
    return NextResponse.json({ error: 'enregistrement impossible' }, { status: 500 })
  }
}

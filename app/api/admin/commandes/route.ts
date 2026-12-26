import { NextResponse } from 'next/server'
import { COMMANDES_SQL, lireCommandes } from '@/lib/commandes'
import { stripeActif } from '@/lib/stripe'

export async function GET() {
  try {
    const r = await lireCommandes()
    const etat = { stripe: stripeActif(), webhook: !!process.env.STRIPE_WEBHOOK_SECRET, email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) }
    if (r.manque) return NextResponse.json({ manque: true, sql: COMMANDES_SQL, ...etat })
    return NextResponse.json({ manque: false, commandes: r.commandes, ...etat })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}

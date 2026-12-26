import { createHmac, timingSafeEqual } from 'crypto'

// Stripe sans bibliothèque : l'API REST suffit (paiement Checkout + signature des webhooks).
// STRIPE_API ne sert qu'aux essais locaux (faux Stripe) ; en ligne, c'est api.stripe.com.
const API = () => (process.env.STRIPE_API || 'https://api.stripe.com').replace(/\/+$/, '')
export const stripeActif = () => !!process.env.STRIPE_SECRET_KEY

// { a: { b: [1] } } -> a[b][0]=1, le format attendu par Stripe
function aplatir(o: unknown, prefixe = '', out = new URLSearchParams()) {
  if (o === undefined || o === null) return out
  if (typeof o === 'object') {
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) aplatir(v, prefixe ? `${prefixe}[${k}]` : k, out)
  } else out.append(prefixe, String(o))
  return out
}

export async function stripe<T = Record<string, unknown>>(chemin: string, params?: Record<string, unknown>, methode = params ? 'POST' : 'GET'): Promise<T> {
  const r = await fetch(`${API()}/v1/${chemin}`, {
    method: methode,
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, ...(params ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: params ? aplatir(params).toString() : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Stripe ${r.status} : ${(j as { error?: { message?: string } }).error?.message || 'erreur'}`)
  return j as T
}

// En-tête Stripe-Signature : t=horodatage,v1=signature ; refusé au-delà de 5 minutes (rejeu)
export function signatureValide(corps: string, entete: string | null, secret: string, maintenant = Date.now()) {
  if (!entete || !secret) return false
  const morceaux = Object.fromEntries(entete.split(',').map((x) => x.split('=') as [string, string]).filter((x) => x.length === 2))
  const t = Number(morceaux.t)
  if (!Number.isFinite(t) || Math.abs(maintenant / 1000 - t) > 300) return false
  const attendu = createHmac('sha256', secret).update(`${t}.${corps}`).digest('hex')
  return entete.split(',').some((x) => {
    const [k, v] = x.split('=')
    return k === 'v1' && v?.length === attendu.length && timingSafeEqual(Buffer.from(v), Buffer.from(attendu))
  })
}

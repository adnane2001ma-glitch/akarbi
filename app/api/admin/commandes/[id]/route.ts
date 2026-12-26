import { NextResponse } from 'next/server'
import { STATUTS, type Commande } from '@/lib/commandes'
import { envoyerExpedition } from '@/lib/emails/commande'
import { lireLivraison } from '@/lib/livraison'
import { sb } from '@/lib/supabase'

type Ctx = { params: Promise<{ id: string }> }

// Suivi d'une commande depuis le dashboard : statut et numéro de suivi du colis
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params
  const b = (await req.json().catch(() => ({}))) as { statut?: string; suivi?: string }
  const maj: Record<string, string> = {}
  if (typeof b.statut === 'string' && b.statut in STATUTS) maj.statut = b.statut
  if (typeof b.suivi === 'string') maj.suivi = b.suivi.trim().slice(0, 200)
  if (!Object.keys(maj).length || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'invalide' }, { status: 400 })
  const avant = await sb(`rest/v1/commandes?id=eq.${encodeURIComponent(id)}&select=statut`).then((x) => (x.ok ? x.json() : [])).catch(() => []) as { statut?: string }[]
  const r = await sb(`rest/v1/commandes?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', prefer: 'return=representation' },
    body: JSON.stringify(maj),
  })
  if (!r.ok) return NextResponse.json({ error: await r.text() }, { status: 502 })
  const l = (await r.json()) as unknown[]
  if (!l.length) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 })
  const c = l[0] as Commande
  // passage en « Expédiée » : le client reçoit un email avec le numéro de suivi
  let email = false
  if (maj.statut === 'expediee' && avant[0]?.statut !== 'expediee') {
    const { valeur } = await lireLivraison()
    email = await envoyerExpedition(c, valeur.zones.find((z) => z.id === c.devise)?.delai || '').catch(() => false)
  }
  return NextResponse.json({ ok: true, commande: c, email })
}

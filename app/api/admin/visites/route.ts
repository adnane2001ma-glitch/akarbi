import { NextResponse } from 'next/server'
import { sb } from '@/lib/supabase'
import { aujourdhui, decaler } from '@/lib/visites'

const GARDE = 395 // jours : 13 mois, puis les visites sont effacées

export async function GET(req: Request) {
  const demande = Number(new URL(req.url).searchParams.get('jours'))
  const n = [7, 30, 90].includes(demande) ? demande : 30
  const fin = aujourdhui()
  const debut = decaler(fin, 1 - n)
  const lire = (d: string, f: string) =>
    sb('rest/v1/rpc/visites_stats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ debut: d, fin: f }) })
  // la période choisie, et la même durée juste avant pour comparer
  const [a, b] = await Promise.all([lire(debut, fin), lire(decaler(debut, -n), decaler(debut, -1))])
  if (a.status === 404) return NextResponse.json({ manque: true })
  if (!a.ok || !b.ok) {
    console.error('Supabase visites', a.status, b.status, a.ok ? '' : await a.text())
    return NextResponse.json({ error: 'Supabase indisponible' }, { status: 502 })
  }
  await sb(`rest/v1/visites?jour=lt.${decaler(fin, -GARDE)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }).catch(() => {})
  const avant = (await b.json()) as { jours: { visiteurs: number; pages: number }[] }
  return NextResponse.json({
    ...(await a.json()),
    debut,
    fin,
    avant: { visiteurs: avant.jours.reduce((s, j) => s + j.visiteurs, 0), pages: avant.jours.reduce((s, j) => s + j.pages, 0), jours: avant.jours.length },
  })
}

import { NextResponse } from 'next/server'
import { sb } from '@/lib/supabase'

const LOT = 1000 // Supabase renvoie au plus 1000 lignes par requête

export async function GET() {
  const inscrits: unknown[] = []
  for (let debut = 0; ; debut += LOT) {
    const r = await sb(`rest/v1/inscriptions?select=id,email,consentement,source,utm_source,utm_campaign,created_at&order=created_at.desc,id.desc&limit=${LOT}&offset=${debut}`)
    if (!r.ok) {
      console.error('Supabase inscrits', r.status, await r.text())
      return NextResponse.json({ error: 'Supabase indisponible' }, { status: 502 })
    }
    const lot = (await r.json()) as unknown[]
    inscrits.push(...lot)
    if (lot.length < LOT) break
  }
  return NextResponse.json(inscrits)
}

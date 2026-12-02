import { NextResponse } from 'next/server'
import { BOUTIQUE_DEFAUT, ecrireBoutique, lireBoutique, nettoyerBoutique } from '@/lib/boutique'

export async function GET() {
  const { valeur, enregistre } = await lireBoutique()
  return NextResponse.json({ boutique: valeur, enregistre, origine: BOUTIQUE_DEFAUT })
}

export async function PUT(req: Request) {
  const corps = await req.json().catch(() => null)
  if (!corps || typeof corps !== 'object') return NextResponse.json({ error: 'Contenu illisible.' }, { status: 400 })
  const boutique = nettoyerBoutique(corps)
  try {
    await ecrireBoutique(boutique)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
  return NextResponse.json({ ok: true, boutique })
}

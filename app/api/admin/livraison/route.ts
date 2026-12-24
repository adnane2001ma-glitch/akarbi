import { NextResponse } from 'next/server'
import { ecrireLivraison, LIVRAISON_DEFAUT, lireLivraison, nettoyerLivraison } from '@/lib/livraison'

export async function GET() {
  const { valeur, enregistre } = await lireLivraison()
  return NextResponse.json({ livraison: valeur, enregistre, origine: LIVRAISON_DEFAUT })
}

export async function PUT(req: Request) {
  const corps = await req.json().catch(() => null)
  if (!corps || typeof corps !== 'object') return NextResponse.json({ error: 'Réglages illisibles.' }, { status: 400 })
  const livraison = nettoyerLivraison(corps)
  try {
    await ecrireLivraison(livraison)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
  return NextResponse.json({ ok: true, livraison })
}

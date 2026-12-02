import { NextResponse } from 'next/server'
import { ecrireFilm, FILM_DEFAUT, lireFilm, nettoyerFilm } from '@/lib/boutique'

export async function GET() {
  const { valeur } = await lireFilm()
  return NextResponse.json({ film: valeur, origine: FILM_DEFAUT })
}

export async function PUT(req: Request) {
  const corps = await req.json().catch(() => null)
  if (!corps || typeof corps !== 'object') return NextResponse.json({ error: 'Réglages illisibles.' }, { status: 400 })
  const film = nettoyerFilm(corps)
  try {
    await ecrireFilm(film)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
  return NextResponse.json({ ok: true, film })
}

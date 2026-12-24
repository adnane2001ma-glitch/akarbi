import { NextResponse } from 'next/server'
import { deviseDuPays } from '@/lib/devise'

// Pays du visiteur, donné par Vercel (rien n'est demandé ni gardé) → monnaie affichée dans la boutique.
// ?pays=XX permet de vérifier l'affichage d'un autre pays.
export async function GET(req: Request) {
  const essai = new URL(req.url).searchParams.get('pays')
  const pays = (essai && /^[A-Za-z]{2}$/.test(essai) ? essai : req.headers.get('x-vercel-ip-country') || '').toUpperCase()
  return NextResponse.json({ pays, devise: deviseDuPays(pays) }, { headers: { 'cache-control': 'private, no-store' } })
}

import { NextResponse } from 'next/server'
import { estInscrit } from '@/lib/inscriptions'
import { supabaseServeur } from '@/lib/supabase/serveur'

// Lu par le site (public/akarbi/index.html) : menu compte, favoris, fiche produit, bouton Commander
export async function GET() {
  const supabase = await supabaseServeur()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ connecte: false }, { headers: { 'cache-control': 'no-store' } })
  const email = data.user.email?.toLowerCase()
  const [p, f, cercle] = await Promise.all([
    supabase.from('profils').select('prenom, numero_membre').eq('id', data.user.id).maybeSingle(),
    supabase.from('favoris').select('produit_id'),
    // liste indisponible : le compte reste utilisable
    email ? estInscrit(email).catch(() => null) : null,
  ])
  return NextResponse.json(
    { connecte: true, prenom: p.data?.prenom ?? '', numero: p.data?.numero_membre ?? null, cercle, favoris: (f.data ?? []).map((x) => x.produit_id) },
    { headers: { 'cache-control': 'no-store' } },
  )
}

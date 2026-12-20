import { cookies } from 'next/headers'
import { COOKIE_ADMIN, sessionValide } from '@/lib/admin-session'
import { sb } from '@/lib/supabase'
import { empreinte, origineValide, pageValide, ROBOTS } from '@/lib/visites'

const rien = () => new Response(null, { status: 204 })

// Appelée par le compte à rebours et la boutique à chaque page vue. Ne renvoie jamais d'erreur au visiteur.
export async function POST(req: Request) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.ADMIN_SECRET) return rien()
  const agent = req.headers.get('user-agent') ?? ''
  const provenance = req.headers.get('sec-fetch-site')
  if (!agent || ROBOTS.test(agent) || (provenance && provenance !== 'same-origin')) return rien()
  const { page, origine } = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!pageValide(page)) return rien()
  // l'équipe connectée au dashboard n'est pas comptée
  if (await sessionValide((await cookies()).get(COOKIE_ADMIN)?.value)) return rien()
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? ''
  try {
    const r = await sb('rest/v1/visites', {
      method: 'POST',
      headers: { 'content-type': 'application/json', prefer: 'return=minimal' },
      body: JSON.stringify({ page, origine: origineValide(origine), mobile: /mobi|android|iphone|ipad/i.test(agent), visiteur: await empreinte(ip, agent) }),
    })
    // 404 : la table n'est pas encore créée (voir /admin/visites)
    if (!r.ok && r.status !== 404) console.error('Supabase visite', r.status, await r.text())
  } catch (e) {
    console.error('Visite', e)
  }
  return rien()
}

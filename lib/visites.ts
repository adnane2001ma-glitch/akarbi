// Compteur de visites sans cookie : rien n'est gardé sur l'appareil du visiteur.
// L'empreinte change chaque jour : elle compte les personnes d'une journée, sans pouvoir les suivre d'un jour à l'autre.
const enc = new TextEncoder()

export const aujourdhui = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
export const decaler = (jour: string, n: number) => new Date(Date.parse(jour + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10)

export async function empreinte(ip: string, agent: string) {
  const cle = await crypto.subtle.importKey('raw', enc.encode('visites:' + process.env.ADMIN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', cle, enc.encode(`${aujourdhui()}|${ip}|${agent}`)))
  return Array.from(h.slice(0, 10), (x) => x.toString(16).padStart(2, '0')).join('')
}

// compte-a-rebours, accueil, produits, piece/petrole…
export const pageValide = (v: unknown): v is string =>
  typeof v === 'string' && /^(compte-a-rebours|accueil|produits|heritage|achira|univers|(piece|selection)\/[\w-]{1,45})$/.test(v)

const RESEAUX: [RegExp, string][] = [
  [/(^|\.)instagram\.com$|^ig$|^instagram$/, 'Instagram'], [/(^|\.)tiktok\.com$|^tiktok$/, 'TikTok'],
  [/(^|\.)facebook\.com$|^fb$|^facebook$|^fb\.me$/, 'Facebook'], [/(^|\.)google\.[a-z.]{2,6}$|^google$/, 'Google'],
  [/(^|\.)whatsapp\.com$|^wa\.me$|^whatsapp$/, 'WhatsApp'], [/(^|\.)youtube\.com$|^youtu\.be$|^youtube$/, 'YouTube'],
  [/^t\.co$|(^|\.)x\.com$|^twitter$/, 'X'], [/(^|\.)snapchat\.com$|^snapchat$/, 'Snapchat'],
]
// origine : nom du site d'où vient la personne, ou utm_source. Rien si elle était déjà sur AKARBI.
export function origineValide(v: unknown) {
  if (typeof v !== 'string') return null
  const t = v.trim().toLowerCase().replace(/^www\./, '').slice(0, 60)
  if (!t || !/^[\w.-]+$/.test(t)) return null
  if (t === 'direct') return 'Direct'
  return RESEAUX.find(([r]) => r.test(t))?.[1] ?? t
}

export const ROBOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|facebookexternalhit|whatsapp\//i

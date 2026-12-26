import type { Commande } from '../commandes'
import { bouton, C, gabarit, paragraphe, SANS, SERIF } from './theme'

// Email envoyé au client dès que Stripe confirme le paiement.
const SYMBOLE = { eur: '€', mad: 'MAD', usd: '$' } as const
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export const montantTexte = (n: number, d: Commande['devise']) =>
  `${Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}\u00a0${SYMBOLE[d]}`

export const sujetCommande = (c: Pick<Commande, 'numero'>) => `Ta commande AKARBI n° ${c.numero} est confirmée`

export function contenuCommande(site: string, c: Commande, delai: string) {
  const m = (n: number) => montantTexte(n, c.devise)
  const prenom = (c.nom || '').split(' ')[0]
  const a = c.adresse || {}
  const adresse = [a.ligne1, a.ligne2, [a.code_postal, a.ville].filter(Boolean).join(' '), a.region, a.pays].filter(Boolean)
  const ligne = (g: string, d: string, gras = false) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.ligne};font:${gras ? 600 : 400} 15px/1.5 ${SANS};color:${C.ivoire}">${g}</td><td align="right" style="padding:10px 0;border-bottom:1px solid ${C.ligne};font:${gras ? 600 : 400} 15px/1.5 ${SANS};color:${C.ivoire};white-space:nowrap">${d}</td></tr>`
  const tableau = `
  <tr><td class="pad" style="padding:30px 56px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${c.articles.map((x) => ligne(`${esc(x.nom)}${x.taille ? ` · Taille ${esc(x.taille)}` : ''}${x.quantite > 1 ? ` × ${x.quantite}` : ''}`, m(x.prix * x.quantite))).join('')}
      ${ligne('Livraison', c.livraison ? m(c.livraison) : 'Offerte')}
      ${ligne('Total payé', m(c.total), true)}
    </table>
  </td></tr>`

  const corps = `
  <tr><td class="pad" align="center" style="padding:30px 56px 0;font:italic 400 34px/1.2 ${SERIF};color:${C.ivoire}">Merci${prenom ? ` ${esc(prenom)}` : ''}.</td></tr>
${paragraphe(`Ta commande <b style="color:${C.ivoire}">n° ${c.numero}</b> est confirmée. Nous la préparons à l’atelier.`, 14)}
${tableau}
${paragraphe(`<span style="color:${C.ivoire3};font-size:13px;letter-spacing:.18em;text-transform:uppercase">Livraison</span><br>${adresse.map((s) => esc(s || '')).join('<br>')}${delai ? `<br><span style="color:${C.ivoire3}">${esc(delai)}</span>` : ''}`, 30)}
${paragraphe('Nous t’écrivons dès que ton colis part, avec son numéro de suivi.', 24)}
${bouton(`${site}/compte`, 'Voir mon compte')}
${paragraphe(`Une question ? Réponds simplement à cet email.<br><a href="${site}/akarbi-gate/livraison-retours.html" style="color:${C.ivoire3}">Livraison et retours</a> · <a href="${site}/akarbi-gate/cgv.html" style="color:${C.ivoire3}">Conditions générales de vente</a>`, 0)}`

  const html = gabarit({ site, sujet: sujetCommande(c), preheader: `Commande n° ${c.numero} · ${m(c.total)}`, corps })
  const text = [
    `Merci${prenom ? ` ${prenom}` : ''}. Ta commande AKARBI n° ${c.numero} est confirmée.`, '',
    ...c.articles.map((x) => `- ${x.nom}${x.taille ? ` · Taille ${x.taille}` : ''}${x.quantite > 1 ? ` × ${x.quantite}` : ''} : ${m(x.prix * x.quantite)}`),
    `Livraison : ${c.livraison ? m(c.livraison) : 'offerte'}`, `Total payé : ${m(c.total)}`, '',
    'Livraison :', ...adresse, delai, '',
    'Nous t’écrivons dès que ton colis part, avec son numéro de suivi.',
    `Ton compte : ${site}/compte`, `Livraison et retours : ${site}/akarbi-gate/livraison-retours.html`,
  ].filter((x) => x !== undefined).join('\n')
  return { html, text }
}

export const sujetExpedition = (c: Pick<Commande, 'numero'>) => `Ta commande AKARBI n° ${c.numero} est en route`

// Email envoyé quand la commande passe en « Expédiée » dans le dashboard
export function contenuExpedition(site: string, c: Commande, delai: string) {
  const prenom = (c.nom || '').split(' ')[0]
  const suivi = (c.suivi || '').trim()
  const corps = `
  <tr><td class="pad" align="center" style="padding:30px 56px 0;font:italic 400 34px/1.2 ${SERIF};color:${C.ivoire}">En route${prenom ? `, ${esc(prenom)}` : ''}.</td></tr>
${paragraphe(`Ta commande <b style="color:${C.ivoire}">n° ${c.numero}</b> a quitté l’atelier.${delai ? ` Délai de livraison : ${esc(delai)}.` : ''}`, 14)}
${suivi ? paragraphe(`<span style="color:${C.ivoire3};font-size:13px;letter-spacing:.18em;text-transform:uppercase">Numéro de suivi</span><br><b style="color:${C.ivoire};font-size:18px;letter-spacing:.06em">${esc(suivi)}</b>`, 24) : ''}
${paragraphe(`Une question ? Réponds simplement à cet email.<br><a href="${site}/akarbi-gate/livraison-retours.html" style="color:${C.ivoire3}">Livraison et retours</a>`, 24)}`
  const html = gabarit({ site, sujet: sujetExpedition(c), preheader: suivi ? `Numéro de suivi : ${suivi}` : `Commande n° ${c.numero}`, corps })
  const text = [`Ta commande AKARBI n° ${c.numero} a quitté l’atelier.`, delai ? `Délai de livraison : ${delai}.` : '', suivi ? `Numéro de suivi : ${suivi}` : '', '',
    'Une question ? Réponds simplement à cet email.', `Livraison et retours : ${site}/akarbi-gate/livraison-retours.html`].filter((x, i) => x || i > 2).join('\n')
  return { html, text }
}

async function envoyer(c: Commande, cle: string, sujet: string, contenu: (site: string) => { html: string; text: string }) {
  const { RESEND_API_KEY, EMAIL_FROM, SITE_URL } = process.env
  if (!RESEND_API_KEY || !EMAIL_FROM || !SITE_URL || !c.email) return false
  const { html, text } = contenu(SITE_URL.replace(/\/+$/, ''))
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': cle },
    body: JSON.stringify({ from: EMAIL_FROM, to: [c.email], reply_to: process.env.EMAIL_REPONSE || undefined, subject: sujet, html, text }),
  })
  if (!r.ok) console.error('Resend commande', r.status, await r.text())
  return r.ok
}
export const envoyerConfirmation = (c: Commande, delai: string) => envoyer(c, `commande-${c.session_stripe || c.id}`, sujetCommande(c), (site) => contenuCommande(site, c, delai))
// une seule fois par numéro de suivi (repasser en « Expédiée » avec le même numéro n'envoie rien de plus)
export const envoyerExpedition = (c: Commande, delai: string) => envoyer(c, `expedition-${c.session_stripe || c.id}-${(c.suivi || '').trim()}`.slice(0, 256), sujetExpedition(c), (site) => contenuExpedition(site, c, delai))

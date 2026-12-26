import type { Produit } from './catalogue'
import { prixDans, type Devise } from './devise'
import { fraisLivraison, type Livraison } from './livraison'
import { sb } from './supabase'

// La table public.commandes existe déjà (supabase/comptes.sql : id, numero, user_id, statut, articles, total_eur,
// total_mad, adresse, created_at ; la page « Mon compte » la lit). Le paiement la complète, sans rien effacer.
// À coller une seule fois dans Supabase : SQL Editor → New query → Run.
export const COMMANDES_SQL = `-- Complète la table des commandes pour le paiement en ligne (rien n'est effacé)
alter table public.commandes
  add column if not exists session_stripe text unique,
  add column if not exists email      text not null default '',
  add column if not exists nom        text not null default '',
  add column if not exists telephone  text not null default '',
  add column if not exists devise     text check (devise in ('eur', 'mad', 'usd')),
  add column if not exists sous_total numeric(10,2),
  add column if not exists livraison  numeric(10,2) not null default 0,
  add column if not exists total      numeric(10,2),
  add column if not exists suivi      text not null default '',
  add column if not exists paiement   text not null default '';
create index if not exists commandes_date_idx on public.commandes (created_at desc);

-- Un client qui supprime son compte ne bloque plus : la commande reste (comptabilité), sans lien vers le compte.
alter table public.commandes alter column user_id drop not null;
alter table public.commandes drop constraint if exists commandes_user_id_fkey;
alter table public.commandes add constraint commandes_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;

-- Chaque client lit ses propres commandes dans « Mon compte » (règle de sécurité déjà en place dans comptes.sql)
grant select on public.commandes to authenticated;

notify pgrst, 'reload schema';
`
// colonnes ajoutées par COMMANDES_SQL : si l'une manque, le dashboard affiche le code à lancer
const COLONNES = 'id,numero,created_at,user_id,statut,articles,adresse,total_eur,total_mad,session_stripe,email,nom,telephone,devise,sous_total,livraison,total,suivi,paiement'

import { STATUTS, type Statut } from './statuts'
export { STATUTS, type Statut }

// même forme que les articles déjà lus par la page « Mon compte » (nom, taille, quantite), plus l'id et le prix
export type Article = { id: string; nom: string; taille: string; quantite: number; prix: number }
export type Commande = {
  id: string; numero: number; created_at: string; user_id: string | null; session_stripe: string; email: string; nom: string; telephone: string
  adresse: { ligne1?: string; ligne2?: string; code_postal?: string; ville?: string; region?: string; pays?: string }
  articles: Article[]; devise: Devise; sous_total: number; livraison: number; total: number; total_eur: number | null; total_mad: number | null
  statut: Statut; suivi: string; paiement: string
}

// Pays où Stripe peut livrer, par zone (même découpage que la monnaie : lib/devise.ts)
export const PAYS_LIVRAISON: Record<Devise, string[]> = {
  mad: ['MA'],
  eur: 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK'.split(' '),
  usd: 'US CA MX BR AR CL CO PE UY AU NZ JP KR CN HK TW SG MY TH ID PH VN IN AE SA QA KW BH OM JO LB IL TR EG TN DZ SN CI NG GH KE ZA MU'.split(' '),
}

// Prix d'une pièce dans une monnaie : celui du dashboard ; dollars vides = euro × 1,10 arrondi ; sinon pas vendable dans cette monnaie
export function prixPiece(p: Produit, devise: Devise): number | null {
  return prixDans({ eur: p.prix_eur, mad: p.prix_mad, usd: p.prix_usd }, devise)
}

export type Demande = { id: string; taille?: string; qte: number }

// Recalcule tout côté serveur : le prix envoyé par le navigateur n'est jamais utilisé.
export function calculerCommande(demande: unknown, produits: Produit[], devise: Devise, livraison: Livraison):
  { ok: true; articles: Article[]; sousTotal: number; frais: number } | { ok: false; erreur: string } {
  if (!Array.isArray(demande) || !demande.length) return { ok: false, erreur: 'Ton panier est vide.' }
  if (demande.length > 20) return { ok: false, erreur: 'Trop de pièces dans le panier.' }
  const articles: Article[] = []
  for (const d of demande as Record<string, unknown>[]) {
    const p = produits.find((x) => x.id === d?.id && x.publie)
    if (!p) return { ok: false, erreur: 'Une pièce du panier n’est plus disponible. Retire-la puis réessaie.' }
    const qte = Number(d.qte)
    if (!Number.isInteger(qte) || qte < 1 || qte > 10) return { ok: false, erreur: 'Quantité invalide.' }
    const taille = typeof d.taille === 'string' ? d.taille : ''
    if (p.tailles.length && !p.tailles.includes(taille)) return { ok: false, erreur: `Choisis une taille pour ${p.nom}.` }
    const prix = prixPiece(p, devise)
    if (prix == null) return { ok: false, erreur: `${p.nom} n’est pas encore en vente dans ta monnaie. Écris-nous, on s’en occupe.` }
    const nom = [p.nom, p.coloris].filter(Boolean).join(' — ')
    const deja = articles.find((a) => a.id === p.id && a.taille === taille)
    if (deja) deja.quantite = Math.min(10, deja.quantite + qte)
    else articles.push({ id: p.id, nom, taille, quantite: qte, prix })
  }
  const sousTotal = Math.round(articles.reduce((t, a) => t + a.prix * a.quantite, 0) * 100) / 100
  const frais = fraisLivraison(livraison, devise, sousTotal)
  if (frais == null) return { ok: false, erreur: 'Nous ne livrons pas encore dans ton pays.' }
  return { ok: true, articles, sousTotal, frais }
}

export const centimes = (n: number) => Math.round(n * 100)

export async function lireCommandes(): Promise<{ manque: true } | { manque: false; commandes: Commande[] }> {
  const r = await sb(`rest/v1/commandes?select=${COLONNES}&order=created_at.desc&limit=500`)
  if (!r.ok) {
    const t = await r.text()
    // table absente (PGRST205) ou colonnes du paiement pas encore ajoutées (42703)
    if (r.status === 404 || /PGRST205|42703|does not exist/.test(t)) return { manque: true }
    throw new Error(`Supabase ${r.status} : ${t}`)
  }
  return { manque: false, commandes: (await r.json()) as Commande[] }
}

// Enregistre une commande payée ; renvoie la ligne si elle est nouvelle (null si déjà reçue : Stripe peut renvoyer l'événement)
export type NouvelleCommande = Omit<Commande, 'id' | 'numero' | 'created_at' | 'statut' | 'suivi' | 'total_eur' | 'total_mad'>
export async function enregistrerCommande(c: NouvelleCommande): Promise<Commande | null> {
  const ligne = { ...c, statut: 'payee', total_eur: c.devise === 'eur' ? c.total : null, total_mad: c.devise === 'mad' ? c.total : null }
  const r = await sb(`rest/v1/commandes?on_conflict=session_stripe&select=${COLONNES}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(ligne),
  })
  if (!r.ok) throw new Error(`Supabase commande ${r.status} : ${await r.text()}`)
  const l = (await r.json()) as Commande[]
  return l[0] ?? null
}

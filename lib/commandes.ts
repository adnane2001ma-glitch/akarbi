import type { Produit } from './catalogue'
import { prixUsdAuto, type Devise } from './devise'
import { fraisLivraison, type Livraison } from './livraison'
import { sb } from './supabase'

// Table des commandes. À coller une seule fois dans Supabase : SQL Editor → New query → Run.
export const COMMANDES_SQL = `create table if not exists public.commandes (
  id          text primary key,                       -- session Stripe (cs_...)
  numero      bigint generated always as identity unique,
  cree_le     timestamptz not null default now(),
  user_id     uuid,
  email       text not null,
  nom         text not null default '',
  telephone   text not null default '',
  adresse     jsonb not null default '{}',
  articles    jsonb not null default '[]',
  devise      text not null check (devise in ('eur', 'mad', 'usd')),
  sous_total  numeric(10,2) not null,
  livraison   numeric(10,2) not null default 0,
  total       numeric(10,2) not null,
  statut      text not null default 'payee' check (statut in ('payee', 'preparee', 'expediee', 'livree', 'annulee')),
  suivi       text not null default '',
  paiement    text not null default ''
);
create index if not exists commandes_date on public.commandes (cree_le desc);
create index if not exists commandes_user on public.commandes (user_id);

-- Aucun accès public : seul le site (clé secrète) lit et écrit.
alter table public.commandes enable row level security;
revoke all on public.commandes from anon, authenticated;

notify pgrst, 'reload schema';
`

import { STATUTS, type Statut } from './statuts'
export { STATUTS, type Statut }

export type Article = { id: string; nom: string; taille: string; qte: number; prix: number }
export type Commande = {
  id: string; numero: number; cree_le: string; user_id: string | null; email: string; nom: string; telephone: string
  adresse: { ligne1?: string; ligne2?: string; code_postal?: string; ville?: string; region?: string; pays?: string }
  articles: Article[]; devise: Devise; sous_total: number; livraison: number; total: number; statut: Statut; suivi: string; paiement: string
}

// Pays où Stripe peut livrer, par zone (même découpage que la monnaie : lib/devise.ts)
export const PAYS_LIVRAISON: Record<Devise, string[]> = {
  mad: ['MA'],
  eur: 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK'.split(' '),
  usd: 'US CA MX BR AR CL CO PE UY AU NZ JP KR CN HK TW SG MY TH ID PH VN IN AE SA QA KW BH OM JO LB IL TR EG TN DZ SN CI NG GH KE ZA MU'.split(' '),
}

// Prix d'une pièce dans une monnaie : celui du dashboard ; dollars vides = euro × 1,10 arrondi ; sinon pas vendable dans cette monnaie
export function prixPiece(p: Produit, devise: Devise): number | null {
  const v = devise === 'eur' ? p.prix_eur : devise === 'mad' ? p.prix_mad : p.prix_usd
  if (v != null) return Number(v)
  if (devise === 'usd' && p.prix_eur != null) return prixUsdAuto(Number(p.prix_eur))
  return null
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
    if (deja) deja.qte = Math.min(10, deja.qte + qte)
    else articles.push({ id: p.id, nom, taille, qte, prix })
  }
  const sousTotal = Math.round(articles.reduce((t, a) => t + a.prix * a.qte, 0) * 100) / 100
  const frais = fraisLivraison(livraison, devise, sousTotal)
  if (frais == null) return { ok: false, erreur: 'Nous ne livrons pas encore dans ton pays.' }
  return { ok: true, articles, sousTotal, frais }
}

export const centimes = (n: number) => Math.round(n * 100)

export async function lireCommandes(): Promise<{ manque: true } | { manque: false; commandes: Commande[] }> {
  const r = await sb('rest/v1/commandes?select=*&order=cree_le.desc&limit=500')
  if (r.status === 404) return { manque: true }
  if (!r.ok) {
    const t = await r.text()
    if (/PGRST205|does not exist/.test(t)) return { manque: true }
    throw new Error(`Supabase ${r.status} : ${t}`)
  }
  return { manque: false, commandes: (await r.json()) as Commande[] }
}

// Enregistre une commande payée ; renvoie la ligne si elle est nouvelle (null si déjà reçue : Stripe peut renvoyer l'événement)
export async function enregistrerCommande(c: Omit<Commande, 'numero' | 'cree_le' | 'statut' | 'suivi'>): Promise<Commande | null> {
  const r = await sb('rest/v1/commandes?on_conflict=id&select=*', {
    method: 'POST',
    headers: { 'content-type': 'application/json', prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(c),
  })
  if (!r.ok) throw new Error(`Supabase commande ${r.status} : ${await r.text()}`)
  const l = (await r.json()) as Commande[]
  return l[0] ?? null
}

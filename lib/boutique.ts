// Contenu de l'accueil boutique (/admin/accueil) et réglages du film d'ouverture (/admin/opening).
// Enregistrés à côté des réglages vidéo, dans le bucket « accueil » (boutique.json, film.json) : pas de table à créer.
import { assurerBucket, BUCKET } from './accueil'
import { sb } from './supabase'

/* ---------- Accueil boutique ---------- */

export type Carte = { image: string; titre: string; texte: string; lien: string; bouton: string }
export type Boutique = {
  hero: { image: string; surtitre: string; phrase: string; bouton1: string; lien1: string; bouton2: string; lien2: string }
  engagements: { visible: boolean; items: { titre: string; texte: string }[] }
  photos: { visible: boolean; surtitre: string; titre: string; cartes: Carte[] }
  collection: { visible: boolean; surtitre: string; titre: string; bouton: string }
  detail: { visible: boolean; surtitre: string; titre: string; lienTexte: string; cartes: Carte[] }
  coffret: { visible: boolean; image: string; surtitre: string; titre: string; texte: string; points: string[] }
  savoir: { visible: boolean; image: string; surtitre: string; titre: string; texte: string; lienTexte: string; lien: string }
  achira: { visible: boolean; surtitre: string; titre: string; phrase: string; bouton1: string; lien1: string; bouton2: string; lien2: string }
}

const carte = (image: string, titre: string, texte = '', lien = '', bouton = ''): Carte => ({ image, titre, texte, lien, bouton })

export const BOUTIQUE_DEFAUT: Boutique = {
  hero: {
    image: 'img/logo-cuir-poster.webp',
    surtitre: 'Chapter 01 — Première trace',
    phrase: 'Maison marocaine de cuir contemporain.',
    bouton1: 'Découvrir la collection', lien1: '#/produits',
    bouton2: 'Voir les pièces', lien2: '#sh-collection',
  },
  engagements: {
    visible: true,
    items: [
      { titre: 'Fabriqué au Maroc', texte: 'Coupée et assemblée dans des ateliers marocains.' },
      { titre: 'Petites séries', texte: 'Des pièces pensées pour durer plus longtemps qu’une saison.' },
      { titre: 'Livrée en coffret', texte: 'Cuir embossé, poignée signée AKARBI.' },
      { titre: 'Le cercle ACHIRA', texte: 'Ta première pièce t’ouvre le cercle.' },
    ],
  },
  photos: {
    visible: true,
    surtitre: '',
    titre: 'Une veste, deux coloris.',
    cartes: [
      carte('img/portrait-homme.webp', 'Pétrole', 'La veste Signature vert pétrole, portée de dos', '#/produit/petrole', 'Voir la pièce'),
      carte('img/portrait-femme.webp', 'Ivoire & Bordeaux', 'La veste Signature ivoire et bordeaux, portée', '#/produit/ivoire', 'Voir la pièce'),
    ],
  },
  collection: { visible: true, surtitre: 'Nouveautés', titre: 'La collection', bouton: 'Voir tous les produits' },
  detail: {
    visible: true,
    surtitre: 'La signature',
    titre: 'Le détail fait la pièce.',
    lienTexte: 'Toute la collection',
    cartes: [
      carte('img/d-cuir.webp', 'Le cuir', 'Un grain croco embossé qui prend la lumière.'),
      carte('img/d-epaule.webp', 'La trace', 'L’empiècement d’épaule, contrasté, qui signe la silhouette.'),
      carte('img/d-logo.webp', 'Le monogramme', 'Le signe AKARBI en métal, côté cœur.'),
    ],
  },
  coffret: {
    visible: true,
    image: 'img/coffret.webp',
    surtitre: 'Le coffret — Chapter 01',
    titre: 'Livrée dans son écrin.',
    texte: 'Chaque pièce quitte l’atelier dans un coffret à sa mesure : cuir embossé, bande bordeaux, poignée signée AKARBI. Le premier geste reste le tien : l’ouvrir.',
    points: ['Cuir embossé vert pétrole et bordeaux', 'Poignée en cuir signée AKARBI', 'Monogramme AK et finitions cuivrées'],
  },
  savoir: {
    visible: true,
    image: 'img/a-trace.webp',
    surtitre: 'Savoir-faire',
    titre: 'Du geste à la pièce.',
    texte: 'Tracer le patron, couper au plus juste, assembler, coudre point après point : chaque veste passe par les mains des ateliers marocains.',
    lienTexte: 'L’univers AKARBI', lien: '#/univers',
  },
  achira: {
    visible: true,
    surtitre: 'Le cercle AKARBI',
    titre: 'Ta première pièce t’ouvre le cercle.',
    phrase: 'Chaque veste AKARBI fait de toi un membre d’ACHIRA.',
    bouton1: 'Acheter la veste', lien1: '#/produits',
    bouton2: 'Découvrir ACHIRA', lien2: '#/achira',
  },
}

const txt = (x: unknown, d: string, max = 600) => (typeof x === 'string' ? x.slice(0, max) : d)
const oui = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d)
// lien interne du site (#/…, #…), page du site (/…) ou adresse https
const lien = (x: unknown, d: string) => {
  if (typeof x !== 'string') return d
  const h = x.trim().slice(0, 400)
  return h === '' || /^(#|\/|https:\/\/)/.test(h) ? h : d
}
// photo du site (img/…) ou envoyée depuis le dashboard (https://…)
const image = (x: unknown, d: string) => {
  if (typeof x !== 'string') return d
  const u = x.trim().slice(0, 600)
  return /^https:\/\//.test(u) || /^img\/[\w.-]+$/.test(u) ? u : d
}
const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const liste = <T,>(x: unknown, d: T[], max: number, f: (v: Record<string, unknown>) => T) => (Array.isArray(x) ? x.slice(0, max).map((v) => f(obj(v))) : d)
const cartes = (x: unknown, d: Carte[], max: number) =>
  liste(x, d, max, (c) => ({ image: image(c.image, ''), titre: txt(c.titre, '', 80), texte: txt(c.texte, '', 300), lien: lien(c.lien, ''), bouton: txt(c.bouton, '', 40) }))

/** Nettoie ce qui arrive du dashboard ; ce qui manque reprend le contenu d'origine. */
export function nettoyerBoutique(x: unknown): Boutique {
  const s = obj(x), D = BOUTIQUE_DEFAUT
  const h = obj(s.hero), e = obj(s.engagements), p = obj(s.photos), c = obj(s.collection)
  const dt = obj(s.detail), cf = obj(s.coffret), sv = obj(s.savoir), a = obj(s.achira)
  return {
    hero: {
      image: image(h.image, D.hero.image), surtitre: txt(h.surtitre, D.hero.surtitre, 120), phrase: txt(h.phrase, D.hero.phrase, 200),
      bouton1: txt(h.bouton1, D.hero.bouton1, 40), lien1: lien(h.lien1, D.hero.lien1), bouton2: txt(h.bouton2, D.hero.bouton2, 40), lien2: lien(h.lien2, D.hero.lien2),
    },
    engagements: {
      visible: oui(e.visible, true),
      items: liste(e.items, D.engagements.items, 6, (i) => ({ titre: txt(i.titre, '', 60), texte: txt(i.texte, '', 200) })),
    },
    photos: { visible: oui(p.visible, true), surtitre: txt(p.surtitre, D.photos.surtitre, 80), titre: txt(p.titre, D.photos.titre, 120), cartes: cartes(p.cartes, D.photos.cartes, 12) },
    collection: { visible: oui(c.visible, true), surtitre: txt(c.surtitre, D.collection.surtitre, 80), titre: txt(c.titre, D.collection.titre, 120), bouton: txt(c.bouton, D.collection.bouton, 40) },
    detail: {
      visible: oui(dt.visible, true), surtitre: txt(dt.surtitre, D.detail.surtitre, 80), titre: txt(dt.titre, D.detail.titre, 120),
      lienTexte: txt(dt.lienTexte, D.detail.lienTexte, 40), cartes: cartes(dt.cartes, D.detail.cartes, 6),
    },
    coffret: {
      visible: oui(cf.visible, true), image: image(cf.image, D.coffret.image), surtitre: txt(cf.surtitre, D.coffret.surtitre, 80), titre: txt(cf.titre, D.coffret.titre, 120),
      texte: txt(cf.texte, D.coffret.texte, 800), points: Array.isArray(cf.points) ? cf.points.slice(0, 8).map((v) => txt(v, '', 120)) : D.coffret.points,
    },
    savoir: {
      visible: oui(sv.visible, true), image: image(sv.image, D.savoir.image), surtitre: txt(sv.surtitre, D.savoir.surtitre, 80), titre: txt(sv.titre, D.savoir.titre, 120),
      texte: txt(sv.texte, D.savoir.texte, 800), lienTexte: txt(sv.lienTexte, D.savoir.lienTexte, 40), lien: lien(sv.lien, D.savoir.lien),
    },
    achira: {
      visible: oui(a.visible, true), surtitre: txt(a.surtitre, D.achira.surtitre, 80), titre: txt(a.titre, D.achira.titre, 120), phrase: txt(a.phrase, D.achira.phrase, 200),
      bouton1: txt(a.bouton1, D.achira.bouton1, 40), lien1: lien(a.lien1, D.achira.lien1), bouton2: txt(a.bouton2, D.achira.bouton2, 40), lien2: lien(a.lien2, D.achira.lien2),
    },
  }
}

/* ---------- Film d'ouverture ---------- */

export const VIDEOS_FILM = ['tannerie', 'veste', 'atelier', 'achira', 'coffre'] as const
export type Film = { actif: boolean; clips: { vid: string; cap: string; on: boolean }[] }

export const FILM_DEFAUT: Film = {
  actif: true,
  clips: [
    { vid: 'tannerie', cap: 'La tannerie', on: true },
    { vid: 'veste', cap: 'La Veste Signature', on: true },
    { vid: 'atelier', cap: 'L’atelier', on: true },
    { vid: 'achira', cap: 'ACHIRA', on: true },
    { vid: 'coffre', cap: 'Le coffret', on: true },
  ],
}

export function nettoyerFilm(x: unknown): Film {
  const s = obj(x)
  const vus = new Set<string>()
  const clips = (Array.isArray(s.clips) ? s.clips : [])
    .map((c) => obj(c))
    .filter((c) => (VIDEOS_FILM as readonly string[]).includes(String(c.vid)) && !vus.has(String(c.vid)) && vus.add(String(c.vid)))
    .map((c) => ({ vid: String(c.vid), cap: txt(c.cap, '', 60), on: oui(c.on, true) }))
  // une vidéo absente de la liste reçue revient à la fin, désactivée
  for (const d of FILM_DEFAUT.clips) if (!vus.has(d.vid)) clips.push({ ...d, on: !Array.isArray(s.clips) })
  return { actif: oui(s.actif, true), clips }
}

/* ---------- Lecture / écriture ---------- */

export async function lire<T>(fichier: string, nettoyer: (x: unknown) => T): Promise<{ valeur: T; enregistre: boolean }> {
  const r = await sb(`storage/v1/object/${BUCKET}/${fichier}`, { signal: AbortSignal.timeout(2500) }).catch(() => null)
  if (r?.ok) {
    const j = await r.json().catch(() => null)
    if (j) return { valeur: nettoyer(j), enregistre: true }
  }
  return { valeur: nettoyer(null), enregistre: false }
}

export async function ecrire(fichier: string, valeur: unknown) {
  await assurerBucket()
  const r = await sb(`storage/v1/object/${BUCKET}/${fichier}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-upsert': 'true', 'cache-control': 'no-cache' },
    body: JSON.stringify(valeur),
  }).catch(() => null)
  if (!r) throw new Error('Le stockage ne répond pas. Réessaie dans un instant.')
  if (!r.ok) throw new Error(`Enregistrement impossible : ${await r.text()}`)
}

export const lireBoutique = () => lire('boutique.json', nettoyerBoutique)
export const ecrireBoutique = (b: Boutique) => ecrire('boutique.json', b)
export const lireFilm = () => lire('film.json', nettoyerFilm)
export const ecrireFilm = (f: Film) => ecrire('film.json', f)

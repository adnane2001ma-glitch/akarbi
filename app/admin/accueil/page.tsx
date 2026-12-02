'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Boutique, Carte } from '@/lib/boutique'
import type { Produit } from '@/lib/catalogue'
import Entete from '../Entete'
import { api, envoyerPhoto } from '../outils'

// Accueil boutique du site : textes, photos, cartes et sections affichées.
// Chaque modification est enregistrée toute seule et visible au prochain chargement de l'accueil.

type Etat = '' | 'attente' | 'envoi' | 'ok' | 'erreur'
type Cle = keyof Boutique
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const apercu = (src: string) => (src.startsWith('img/') ? `/akarbi/${src}` : src)

const SECTIONS: { cle: Cle; nom: string; aide: string }[] = [
  { cle: 'hero', nom: 'Haut de page', aide: 'La grande photo fixe, le logo AKARBI et les deux boutons.' },
  { cle: 'engagements', nom: 'Engagements', aide: 'Le bandeau sous la photo.' },
  { cle: 'photos', nom: 'Photos', aide: 'Les photos côte à côte : ajoute-en autant que tu veux, elles défilent sur une rangée.' },
  { cle: 'collection', nom: 'La collection', aide: 'Les pièces en ligne, dans l’ordre réglé dans Produits.' },
  { cle: 'detail', nom: 'Le détail', aide: 'Les gros plans sur la pièce.' },
  { cle: 'coffret', nom: 'Le coffret', aide: 'La photo du coffret et ses points forts.' },
  { cle: 'savoir', nom: 'Savoir-faire', aide: 'La photo de l’atelier et son lien.' },
  { cle: 'achira', nom: 'ACHIRA', aide: 'Le bandeau bordeaux de fin de page.' },
]

type Lien = { valeur: string; nom: string }

export default function AdminAccueilBoutique() {
  const [b, setB] = useState<Boutique | null>(null)
  const [origine, setOrigine] = useState<Boutique | null>(null)
  const [liens, setLiens] = useState<Lien[]>([])
  const [etat, setEtat] = useState<Etat>('')
  const [erreur, setErreur] = useState('')
  const [ouverte, setOuverte] = useState<Cle>('hero')
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    api<{ boutique: Boutique; origine: Boutique }>('/api/admin/boutique')
      .then((d) => { setB(d.boutique); setOrigine(d.origine) })
      .catch((e) => setErreur(e.message))
    api<Produit[]>('/api/admin/produits')
      .then((l) => setLiens(l.filter((p) => p.publie).map((p) => ({ valeur: `#/produit/${p.id}`, nom: `Pièce : ${p.nom}${p.coloris ? ' — ' + p.coloris : ''}` }))))
      .catch(() => {})
  }, [])

  const changer = (fn: (x: Boutique) => void) => {
    if (!b) return
    const n = clone(b)
    fn(n)
    setB(n)
    setErreur('')
    setEtat('attente')
    if (minuteur.current) clearTimeout(minuteur.current)
    minuteur.current = setTimeout(async () => {
      setEtat('envoi')
      try {
        await api('/api/admin/boutique', { method: 'PUT', body: JSON.stringify(n) })
        setEtat('ok')
      } catch (e) {
        setEtat('erreur')
        setErreur((e as Error).message)
      }
    }, 700)
  }

  const optionsLiens: Lien[] = [
    { valeur: '#/produits', nom: 'Page Produits' },
    ...liens,
    { valeur: '#sh-collection', nom: 'La collection (plus bas sur l’accueil)' },
    { valeur: '#/heritage', nom: 'Page Héritage' },
    { valeur: '#/achira', nom: 'Page ACHIRA' },
    { valeur: '#/univers', nom: 'Page Univers AKARBI' },
    { valeur: '/compte', nom: 'Mon compte' },
  ]

  if (!b || !origine) {
    return (
      <>
        <Entete />
        <main className="a-wrap">
          <h1 className="a-h1">Accueil</h1>
          {erreur ? <p className="a-msg a-msg--erreur" role="alert">{erreur}</p> : <p className="a-aide">Chargement…</p>}
        </main>
      </>
    )
  }

  const L = (p: { valeur: string; onChange: (v: string) => void; label: string }) => <ChampLien {...p} options={optionsLiens} />

  function corps(cle: Cle) {
    switch (cle) {
      case 'hero': {
        const h = b!.hero, m = (fn: (x: Boutique['hero']) => void) => changer((x) => fn(x.hero))
        return (
          <>
            <ChampImage src={h.image} large onChange={(v) => m((x) => { x.image = v })} onErreur={setErreur} />
            <p className="a-aide" style={{ margin: 0 }}>Le logo AKARBI s’affiche par-dessus, en bas à gauche. Une photo horizontale, sujet au centre, rend le mieux.</p>
            <div className="a-grille2">
              <Champ label="Au-dessus du logo" valeur={h.surtitre} onChange={(v) => m((x) => { x.surtitre = v })} />
              <Champ label="Sous le logo" valeur={h.phrase} onChange={(v) => m((x) => { x.phrase = v })} />
              <Champ label="Bouton 1" valeur={h.bouton1} onChange={(v) => m((x) => { x.bouton1 = v })} aide="Vide : pas de bouton." />
              <L label="Bouton 1 mène à" valeur={h.lien1} onChange={(v) => m((x) => { x.lien1 = v })} />
              <Champ label="Bouton 2" valeur={h.bouton2} onChange={(v) => m((x) => { x.bouton2 = v })} aide="Vide : pas de bouton." />
              <L label="Bouton 2 mène à" valeur={h.lien2} onChange={(v) => m((x) => { x.lien2 = v })} />
            </div>
          </>
        )
      }
      case 'engagements': {
        const e = b!.engagements
        return (
          <Liste items={e.items} max={6} nouveau={{ titre: 'Nouvel engagement', texte: '' }} nom="engagement"
            onChange={(items) => changer((x) => { x.engagements.items = items })}
            rendu={(it, maj) => (
              <div className="a-grille2">
                <Champ label="Titre" valeur={it.titre} onChange={(v) => maj({ ...it, titre: v })} />
                <Champ label="Texte" valeur={it.texte} onChange={(v) => maj({ ...it, texte: v })} />
              </div>
            )} />
        )
      }
      case 'photos': {
        const p = b!.photos
        return (
          <>
            <div className="a-grille2">
              <Champ label="Surtitre" valeur={p.surtitre} onChange={(v) => changer((x) => { x.photos.surtitre = v })} aide="Vide : pas de surtitre." />
              <Champ label="Titre" valeur={p.titre} onChange={(v) => changer((x) => { x.photos.titre = v })} />
            </div>
            <Liste items={p.cartes} max={12} nom="photo" nouveau={{ image: '', titre: 'Nouvelle photo', texte: '', lien: '#/produits', bouton: 'Voir la pièce' }}
              onChange={(c) => changer((x) => { x.photos.cartes = c })}
              rendu={(c, maj) => <EditeurCarte c={c} maj={maj} lien={L} bouton description />} />
          </>
        )
      }
      case 'collection': {
        const c = b!.collection
        return (
          <div className="a-grille2">
            <Champ label="Surtitre" valeur={c.surtitre} onChange={(v) => changer((x) => { x.collection.surtitre = v })} />
            <Champ label="Titre" valeur={c.titre} onChange={(v) => changer((x) => { x.collection.titre = v })} />
            <Champ label="Bouton sous les pièces" valeur={c.bouton} onChange={(v) => changer((x) => { x.collection.bouton = v })} aide="Mène à la page Produits. Vide : pas de bouton." />
          </div>
        )
      }
      case 'detail': {
        const d = b!.detail
        return (
          <>
            <div className="a-grille2">
              <Champ label="Surtitre" valeur={d.surtitre} onChange={(v) => changer((x) => { x.detail.surtitre = v })} />
              <Champ label="Titre" valeur={d.titre} onChange={(v) => changer((x) => { x.detail.titre = v })} />
              <Champ label="Lien à droite du titre" valeur={d.lienTexte} onChange={(v) => changer((x) => { x.detail.lienTexte = v })} aide="Mène à la page Produits. Vide : pas de lien." />
            </div>
            <Liste items={d.cartes} max={6} nom="gros plan" nouveau={{ image: '', titre: 'Nouveau détail', texte: '', lien: '', bouton: '' }}
              onChange={(c) => changer((x) => { x.detail.cartes = c })}
              rendu={(c, maj) => <EditeurCarte c={c} maj={maj} texte />} />
          </>
        )
      }
      case 'coffret': {
        const c = b!.coffret, m = (fn: (x: Boutique['coffret']) => void) => changer((x) => fn(x.coffret))
        return (
          <>
            <ChampImage src={c.image} large onChange={(v) => m((x) => { x.image = v })} onErreur={setErreur} />
            <div className="a-grille2">
              <Champ label="Surtitre" valeur={c.surtitre} onChange={(v) => m((x) => { x.surtitre = v })} />
              <Champ label="Titre" valeur={c.titre} onChange={(v) => m((x) => { x.titre = v })} />
            </div>
            <Zone label="Texte" valeur={c.texte} onChange={(v) => m((x) => { x.texte = v })} />
            <Zone label="Points forts (un par ligne)" valeur={c.points.join('\n')} onChange={(v) => m((x) => { x.points = v.split('\n') })} />
          </>
        )
      }
      case 'savoir': {
        const s = b!.savoir, m = (fn: (x: Boutique['savoir']) => void) => changer((x) => fn(x.savoir))
        return (
          <>
            <ChampImage src={s.image} large onChange={(v) => m((x) => { x.image = v })} onErreur={setErreur} />
            <div className="a-grille2">
              <Champ label="Surtitre" valeur={s.surtitre} onChange={(v) => m((x) => { x.surtitre = v })} />
              <Champ label="Titre" valeur={s.titre} onChange={(v) => m((x) => { x.titre = v })} />
            </div>
            <Zone label="Texte" valeur={s.texte} onChange={(v) => m((x) => { x.texte = v })} />
            <div className="a-grille2">
              <Champ label="Lien" valeur={s.lienTexte} onChange={(v) => m((x) => { x.lienTexte = v })} aide="Vide : pas de lien." />
              <L label="Le lien mène à" valeur={s.lien} onChange={(v) => m((x) => { x.lien = v })} />
            </div>
          </>
        )
      }
      case 'achira': {
        const a = b!.achira, m = (fn: (x: Boutique['achira']) => void) => changer((x) => fn(x.achira))
        return (
          <div className="a-grille2">
            <Champ label="Surtitre" valeur={a.surtitre} onChange={(v) => m((x) => { x.surtitre = v })} />
            <Champ label="Titre" valeur={a.titre} onChange={(v) => m((x) => { x.titre = v })} />
            <Champ label="Phrase" valeur={a.phrase} onChange={(v) => m((x) => { x.phrase = v })} />
            <span />
            <Champ label="Bouton 1" valeur={a.bouton1} onChange={(v) => m((x) => { x.bouton1 = v })} aide="Vide : pas de bouton." />
            <L label="Bouton 1 mène à" valeur={a.lien1} onChange={(v) => m((x) => { x.lien1 = v })} />
            <Champ label="Bouton 2" valeur={a.bouton2} onChange={(v) => m((x) => { x.bouton2 = v })} aide="Vide : pas de bouton." />
            <L label="Bouton 2 mène à" valeur={a.lien2} onChange={(v) => m((x) => { x.lien2 = v })} />
          </div>
        )
      }
    }
  }

  return (
    <>
      <Entete />
      <main className="a-wrap">
        <div className="a-ligne" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h1 className="a-h1">Accueil</h1>
            <p className="a-sous" style={{ marginBottom: 0 }}>Textes, photos et sections de l’accueil du site. Chaque modification est enregistrée toute seule et visible au prochain chargement de l’accueil.</p>
          </div>
          <div className="a-ligne">
            <span className={`ak-etat ak-etat--${etat || 'repos'}`} role="status">
              {{ '': 'À jour', attente: 'Modification…', envoi: 'Enregistrement…', ok: 'Enregistré', erreur: 'Non enregistré' }[etat]}
            </span>
            <a className="a-btn" href="/akarbi/index.html#/" target="_blank" rel="noopener">Voir l’accueil ↗</a>
          </div>
        </div>

        {erreur && <p className="a-msg a-msg--erreur" role="alert" style={{ marginTop: 16 }}>{erreur}</p>}

        <div className="a-pile" style={{ marginTop: 24 }}>
          {SECTIONS.map(({ cle, nom, aide }, i) => {
            const sec = b[cle] as { visible?: boolean }
            const ouvert = ouverte === cle
            return (
              <section key={cle} className="a-carte a-pile" style={{ gap: ouvert ? 18 : 0 }}>
                <div className="a-ligne" style={{ justifyContent: 'space-between' }}>
                  <button type="button" className="ak-carte__go" onClick={() => setOuverte(ouvert ? ('' as Cle) : cle)} aria-expanded={ouvert}>
                    <b>{i + 1}. {nom} {sec.visible === false && <span className="a-badge a-badge--off">Cachée</span>}</b>
                    <span className="a-aide">{aide}</span>
                  </button>
                  {'visible' in sec && (
                    <label className="a-case"><input type="checkbox" checked={sec.visible !== false} onChange={(e) => changer((x) => { (x[cle] as { visible: boolean }).visible = e.target.checked })} /> Affichée</label>
                  )}
                  <button type="button" className="a-btn a-btn--icone" aria-label={ouvert ? `Replier ${nom}` : `Modifier ${nom}`} onClick={() => setOuverte(ouvert ? ('' as Cle) : cle)}>{ouvert ? '−' : '+'}</button>
                </div>
                {ouvert && (
                  <>
                    {corps(cle)}
                    <div>
                      <button type="button" className="a-btn" onClick={() => { if (window.confirm(`Remettre « ${nom} » comme à l’origine ?`)) changer((x) => { (x as Record<Cle, unknown>)[cle] = clone(origine[cle]) }) }}>Rétablir l’original</button>
                    </div>
                  </>
                )}
              </section>
            )
          })}
        </div>
      </main>
    </>
  )
}

function Champ({ label, valeur, onChange, aide }: { label: string; valeur: string; onChange: (v: string) => void; aide?: string }) {
  return (
    <label className="a-champ"><span>{label}</span>
      <input type="text" value={valeur} onChange={(e) => onChange(e.target.value)} />
      {aide && <small>{aide}</small>}
    </label>
  )
}

function Zone({ label, valeur, onChange }: { label: string; valeur: string; onChange: (v: string) => void }) {
  return <label className="a-champ"><span>{label}</span><textarea value={valeur} onChange={(e) => onChange(e.target.value)} /></label>
}

function ChampLien({ label, valeur, onChange, options }: { label: string; valeur: string; onChange: (v: string) => void; options: Lien[] }) {
  const connu = options.some((o) => o.valeur === valeur)
  const [autre, setAutre] = useState(!connu && valeur !== '')
  return (
    <div className="a-champ"><span>{label}</span>
      <select value={autre ? '__autre' : valeur} onChange={(e) => { if (e.target.value === '__autre') { setAutre(true) } else { setAutre(false); onChange(e.target.value) } }} aria-label={label}>
        {!connu && !autre && <option value={valeur}>{valeur || '—'}</option>}
        {options.map((o) => <option key={o.valeur} value={o.valeur}>{o.nom}</option>)}
        <option value="__autre">Autre adresse…</option>
      </select>
      {autre && <input type="text" value={valeur} placeholder="https://… ou #/produit/…" onChange={(e) => onChange(e.target.value.trim())} aria-label={`${label} (adresse)`} />}
    </div>
  )
}

function ChampImage({ src, onChange, onErreur, large }: { src: string; onChange: (v: string) => void; onErreur: (m: string) => void; large?: boolean }) {
  const [envoi, setEnvoi] = useState(false)
  async function choisir(f: File | undefined) {
    if (!f) return
    setEnvoi(true)
    try { onChange(await envoyerPhoto(f)) } catch (e) { onErreur((e as Error).message) } finally { setEnvoi(false) }
  }
  return (
    <div className="a-pile" style={{ gap: 8 }}>
      <div className="a-photo__img" style={{ aspectRatio: large ? '16 / 9' : '4 / 5', maxWidth: large ? 520 : undefined }}>
        {src ? <img src={apercu(src)} alt="" /> : <span className="a-aide" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>Pas de photo</span>}
      </div>
      <label className="a-btn" style={{ position: 'relative', justifySelf: 'start' }}>
        {envoi ? 'Envoi…' : src ? 'Changer la photo' : 'Ajouter une photo'}
        <input type="file" accept="image/*" disabled={envoi} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; choisir(f) }} />
      </label>
    </div>
  )
}

function EditeurCarte({ c, maj, lien, bouton, description, texte }: {
  c: Carte; maj: (c: Carte) => void
  lien?: (p: { valeur: string; onChange: (v: string) => void; label: string }) => ReactNode
  bouton?: boolean; description?: boolean; texte?: boolean
}) {
  const [err, setErr] = useState('')
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '140px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
      <ChampImage src={c.image} onChange={(v) => maj({ ...c, image: v })} onErreur={setErr} />
      <div className="a-pile" style={{ gap: 12 }}>
        {err && <p className="a-msg a-msg--erreur" role="alert">{err}</p>}
        <Champ label="Titre" valeur={c.titre} onChange={(v) => maj({ ...c, titre: v })} />
        {texte && <Champ label="Texte" valeur={c.texte} onChange={(v) => maj({ ...c, texte: v })} />}
        {description && <Champ label="Description de la photo" valeur={c.texte} onChange={(v) => maj({ ...c, texte: v })} aide="Lue par les personnes malvoyantes et par Google." />}
        {lien && lien({ label: 'La photo mène à', valeur: c.lien, onChange: (v) => maj({ ...c, lien: v }) })}
        {bouton && <Champ label="Texte du lien" valeur={c.bouton} onChange={(v) => maj({ ...c, bouton: v })} aide="Vide : seulement le titre." />}
      </div>
    </div>
  )
}

function Liste<T>({ items, max, nouveau, nom, onChange, rendu }: {
  items: T[]; max: number; nouveau: T; nom: string; onChange: (l: T[]) => void; rendu: (it: T, maj: (n: T) => void) => ReactNode
}) {
  const bouger = (i: number, d: number) => { const l = [...items]; [l[i], l[i + d]] = [l[i + d], l[i]]; onChange(l) }
  return (
    <div className="a-pile" style={{ gap: 12 }}>
      {items.map((it, i) => (
        <article key={i} className="ak-carte a-pile" style={{ gap: 12 }}>
          <div className="a-ligne" style={{ justifyContent: 'space-between' }}>
            <b>{nom.charAt(0).toUpperCase() + nom.slice(1)} {i + 1}</b>
            <div className="a-ligne" style={{ gap: 6 }}>
              <button type="button" className="a-btn a-btn--icone" aria-label="Monter" disabled={i === 0} onClick={() => bouger(i, -1)}>↑</button>
              <button type="button" className="a-btn a-btn--icone" aria-label="Descendre" disabled={i === items.length - 1} onClick={() => bouger(i, 1)}>↓</button>
              <button type="button" className="a-btn a-btn--icone a-btn--danger" aria-label={`Retirer ${nom} ${i + 1}`} onClick={() => { if (window.confirm(`Retirer ${nom} ${i + 1} ?`)) onChange(items.filter((_, k) => k !== i)) }}>×</button>
            </div>
          </div>
          {rendu(it, (n) => onChange(items.map((x, k) => (k === i ? n : x))))}
        </article>
      ))}
      {items.length < max && <div><button type="button" className="a-btn a-btn--plein" onClick={() => onChange([...items, clone(nouveau)])}>+ Ajouter {nom === 'photo' ? 'une' : 'un'} {nom}</button></div>}
    </div>
  )
}

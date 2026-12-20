'use client'

import { useEffect, useRef, useState } from 'react'

export type Jour = { jour: string; visiteurs: number; pages: number }

const H = 280, HAUT = 26, BAS = 30, DROITE = 14
const jourLong = (j: string) => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const jourCourt = (j: string) => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const nb = (n: number) => n.toLocaleString('fr-FR')

// graduations rondes et entières : 0 / 5 / 10…
function graduer(max: number) {
  const brut = Math.max(1, max) / 4
  const p = 10 ** Math.floor(Math.log10(brut))
  const pas = Math.max(1, [1, 2, 5, 10].map((k) => k * p).find((k) => k >= brut)!)
  const l: number[] = []
  for (let v = 0; v < max + pas; v += pas) l.push(v)
  return l
}

// Courbe à une série, remplie d'un dégradé qui s'efface vers le bas
export default function Courbe({ jours, en_cours = false }: { jours: Jour[]; en_cours?: boolean }) {
  const boite = useRef<HTMLDivElement>(null)
  const [L, setL] = useState(0)
  const [vise, setVise] = useState<number | null>(null)

  useEffect(() => {
    const o = new ResizeObserver(([e]) => setL(Math.round(e.contentRect.width)))
    o.observe(boite.current!)
    return () => o.disconnect()
  }, [])
  useEffect(() => setVise(null), [jours])

  const dernier = jours.length - 1
  const max = Math.max(...jours.map((j) => j.visiteurs))
  const grad = graduer(max), haut = grad[grad.length - 1]
  const gauche = 14 + nb(haut).length * 8
  const x = (i: number) => gauche + (i * (L - gauche - DROITE)) / Math.max(1, dernier)
  const y = (v: number) => H - BAS - (v / haut) * (H - HAUT - BAS)
  const pt = (i: number) => `${x(i).toFixed(1)} ${y(jours[i].visiteurs).toFixed(1)}`
  const trait = jours.map((_, i) => `${i ? 'L' : 'M'}${pt(i)}`).join('')
  const aire = `${trait}L${x(dernier)} ${y(0)}L${x(0)} ${y(0)}Z`
  // aujourd'hui n'est pas fini : son dernier bout est en pointillés, pour ne pas faire croire à une chute
  const fini = jours.slice(0, en_cours ? -1 : undefined).map((_, i) => `${i ? 'L' : 'M'}${pt(i)}`).join('')
  const pic = jours.findIndex((j) => j.visiteurs === max)
  const pas = Math.max(1, Math.ceil(jours.length / Math.max(2, Math.floor((L - gauche) / 78))))
  const borner = (i: number) => Math.min(dernier, Math.max(0, i))

  function viser(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect()
    setVise(borner(Math.round(((e.clientX - r.left - gauche) / (L - gauche - DROITE)) * dernier)))
  }
  function clavier(e: React.KeyboardEvent) {
    const d = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key]
    if (d) { e.preventDefault(); setVise((v) => borner((v ?? dernier) + d)) }
    if (e.key === 'Escape') setVise(null)
  }
  const j = vise == null ? null : jours[vise]

  return (
    <div ref={boite} className="v-courbe" tabIndex={0} role="group"
      aria-label={`Visiteurs par jour, du ${jourLong(jours[0].jour)} au ${jourLong(jours[dernier].jour)}. Flèches gauche et droite pour lire chaque jour.`}
      onPointerMove={viser} onPointerDown={viser} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setVise(null) }}
      onKeyDown={clavier} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setVise(dernier) }} onBlur={() => setVise(null)}>
      {L > 0 && (
        <svg width={L} height={H} aria-hidden="true">
          <defs>
            <linearGradient id="v-degrade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--serie)" stopOpacity=".42" />
              <stop offset="1" stopColor="var(--serie)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {grad.map((v) => (
            <g key={v}>
              <line x1={gauche} x2={L - DROITE} y1={y(v)} y2={y(v)} className="v-grille" />
              <text x={gauche - 8} y={y(v) + 4} textAnchor="end">{nb(v)}</text>
            </g>
          ))}
          {jours.map((d, i) => (dernier - i) % pas === 0 && x(i) > gauche + 18 &&
            <text key={d.jour} x={x(i)} y={H - 8} textAnchor={i === dernier ? 'end' : 'middle'}>{jourCourt(d.jour)}</text>)}
          <path d={aire} fill="url(#v-degrade)" />
          <path d={fini} fill="none" stroke="var(--serie)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {en_cours && dernier > 0 && <>
            <path d={`M${pt(dernier - 1)}L${pt(dernier)}`} fill="none" stroke="var(--serie)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
            {vise == null && <text x={x(dernier)} y={Math.min(y(jours[dernier].visiteurs) - 10, H - BAS - 10)} textAnchor="end" className="v-encours">en cours</text>}
          </>}
          {vise == null && max > 0 && (
            <>
              <circle cx={x(pic)} cy={y(max)} r="4" className="v-point" />
              <text x={Math.min(L - DROITE - 10, Math.max(gauche + 10, x(pic)))} y={y(max) - 10} textAnchor="middle" className="v-pic">{nb(max)}</text>
            </>
          )}
          {j && (
            <>
              <line x1={x(vise!)} x2={x(vise!)} y1={HAUT} y2={H - BAS} className="v-mire" />
              <circle cx={x(vise!)} cy={y(j.visiteurs)} r="5" className="v-point" />
            </>
          )}
        </svg>
      )}
      {j && (
        <div className="v-bulle" role="status" style={{ left: Math.min(L - 186, Math.max(0, x(vise!) - 93)) }}>
          <span>{jourLong(j.jour)}{en_cours && vise === dernier ? ' · en cours' : ''}</span>
          <b>{nb(j.visiteurs)} visiteur{j.visiteurs > 1 ? 's' : ''}</b>
          <span>{nb(j.pages)} page{j.pages > 1 ? 's' : ''} vue{j.pages > 1 ? 's' : ''}</span>
        </div>
      )}
    </div>
  )
}

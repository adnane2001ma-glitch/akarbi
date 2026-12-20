'use client'

import { ArrowLeft } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { supabaseNavigateur } from '@/lib/supabase/navigateur'

const BOUTIQUE = '/akarbi/index.html#/produits'

// Où mène « Retour » quand on n'arrive pas directement de la boutique
function destination(chemin: string) {
  if (chemin === '/compte/mot-de-passe-oublie' || chemin === '/compte/nouveau-mot-de-passe') return '/compte/connexion'
  const suite = new URLSearchParams(location.search).get('suite')
  return suite?.startsWith('/akarbi/') ? suite : BOUTIQUE
}

export default function Entete() {
  const chemin = usePathname()
  const [connecte, setConnecte] = useState(false)

  useEffect(() => {
    const supabase = supabaseNavigateur()
    supabase.auth.getSession().then(({ data }) => setConnecte(!!data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setConnecte(!!session))
    return () => data.subscription.unsubscribe()
  }, [])

  function retour(e: React.MouseEvent) {
    e.preventDefault()
    // venu de la boutique : on retrouve la pièce et l'endroit exact de la page
    const boutique = document.referrer.startsWith(location.origin + '/akarbi/')
    if (boutique && history.length > 1) history.back()
    else location.href = destination(chemin)
  }

  async function deconnexion() {
    await supabaseNavigateur().auth.signOut()
    location.href = '/compte/connexion?deconnecte=1'
  }

  return (
    <header className="a-top">
      <a className="a-btn c-retour" href={BOUTIQUE} onClick={retour}><ArrowLeft aria-hidden="true" /> Retour</a>
      <a href="/" className="c-logo" aria-label="AKARBI, retour au site"><img src="/emails/akarbi-logo.png?v=2" alt="AKARBI" /></a>
      <nav className="c-entete">
        {connecte && <button type="button" className="a-btn" onClick={deconnexion}>Se déconnecter</button>}
      </nav>
    </header>
  )
}

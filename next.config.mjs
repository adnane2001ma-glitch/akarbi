/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // une seule adresse : connexion et panier sont propres à chaque adresse
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'www.akarbi.fr' }], destination: 'https://akarbi.fr/:path*', permanent: true }]
  },
  // vidéos du site gardées 7 jours par le navigateur : pas d'attente à la visite suivante
  async headers() {
    return [{ source: '/akarbi/vid/:f*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] }]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

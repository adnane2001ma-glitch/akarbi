/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // une seule adresse : connexion et panier sont propres à chaque adresse
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'www.akarbi.fr' }], destination: 'https://akarbi.fr/:path*', permanent: true }]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

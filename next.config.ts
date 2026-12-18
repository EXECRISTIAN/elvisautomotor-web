import type { NextConfig } from 'next';
import { s3ForcePathStyle } from './features/keystone/lib/s3-storage';
import { ROUTE_FEATURES, isEnabled } from './features/site';

const s3Hostname = process.env.S3_ENDPOINT ? process.env.S3_ENDPOINT.replace(/^https?:\/\//, '').replace(/:\d+$/, '') : '/';

const nextConfig: NextConfig = {
  // Marca de cada compilación: la app del celular (/movil) se actualiza sola cuando cambia.
  // SITE_FEATURES (módulos encendidos/apagados, ver site.config.ts) se fija al compilar para que el
  // navegador vea lo mismo que el servidor.
  env: {
    APP_BUILD: process.env.APP_BUILD || new Date().toISOString().replace(/\D/g, '').slice(0, 14),
    SITE_FEATURES: process.env.SITE_FEATURES || '',
  },
  reactCompiler: true,
  // Exportación estática de demostración (STATIC_EXPORT=1).
  ...(process.env.STATIC_EXPORT === '1' ? { generateBuildId: async () => 'demo' } : {}),
  serverExternalPackages: ['graphql'],
  // Módulos apagados en site.config.ts (o SITE_FEATURES): sus páginas redirigen al inicio
  // (o al inicio del panel). Las API devuelven 404 desde la propia ruta.
  async redirects() {
    const off = ROUTE_FEATURES.filter(([prefix, key]) => !prefix.startsWith('/api/') && !isEnabled(key))
    return [
      ...off.flatMap(([prefix]) => {
        const destination = prefix.startsWith('/dashboard') ? '/dashboard' : '/'
        return [
          { source: prefix, destination, permanent: false },
          { source: `${prefix}/:path*`, destination, permanent: false },
        ]
      }),
      ...(isEnabled('apps.tv') ? [{ source: '/tv-app', destination: '/tv-app/index.html', permanent: false }] : []),
    ]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Workaround since we diverged from Keystone reltionship and document views
  // typescript: {
  //   ignoreBuildErrors: true,
  // },
  // Asistente del Smart TV (archivos estáticos en public/tv-app): "/tv-app" o "/tv-app/" abren el index.
  images: {
    // Exportación estática: imágenes directas, sin /_next/image (no hay servidor).
    unoptimized: process.env.STATIC_EXPORT === '1',
    remotePatterns: [
      {
        protocol: 'https',
        // Virtual-hosted buckets serve images from <bucket>.<endpoint host>
        hostname: s3ForcePathStyle(process.env.S3_ENDPOINT) ? s3Hostname : `${process.env.S3_BUCKET_NAME}.${s3Hostname}`,
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
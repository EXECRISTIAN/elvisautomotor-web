import type { NextConfig } from 'next';
import { s3ForcePathStyle } from './features/keystone/lib/s3-storage';

const s3Hostname = process.env.S3_ENDPOINT ? process.env.S3_ENDPOINT.replace(/^https?:\/\//, '').replace(/:\d+$/, '') : '/';

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Foto estática (Tweakmark): nombres de archivo solo en minúsculas.
  ...(process.env.ELVIS_STATIC === '1' ? { generateBuildId: async () => 'elvis-demo' } : {}),
  serverExternalPackages: ['graphql'],
  // El sitio es informativo: precios, financiación y tasación se ven en persona en el salón.
  async redirects() {
    const fuera = ['/inventory', '/inventory/:path*', '/ofertas', '/precalificador', '/compare', '/financing', '/trade-in', '/test-drive', '/service']
    return [
      ...fuera.map((source) => ({ source, destination: '/', permanent: false })),
      { source: '/rey', destination: '/rey/club', permanent: false },
      { source: '/rey/salon', destination: '/contact', permanent: false },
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
  images: {
    // Foto estática para Tweakmark: imágenes directas, sin /_next/image (no hay servidor).
    unoptimized: process.env.ELVIS_STATIC === '1',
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
import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cuadra POS',
    short_name: 'Cuadra',
    description: 'Inventory and Point of Sale system',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#14181D',
    theme_color: '#14181D',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
    ],
  };
}

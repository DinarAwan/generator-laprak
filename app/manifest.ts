import type { MetadataRoute } from 'next';
import iconPack from '@/public/pwa/favicon-for-app/manifest.json';

export default function manifest(): MetadataRoute.Manifest {
  return {
    ...iconPack,
    display: 'standalone',
    // Next's manifest type expects each icon entry to have one purpose.
    icons: iconPack.icons.flatMap(({ src, sizes, type }) =>
      (['any', 'maskable'] as const).map((purpose) => ({ src, sizes, type, purpose })),
    ),
  };
}

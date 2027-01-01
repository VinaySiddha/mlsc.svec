import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MLSC X SVEC — Microsoft Learn Student Club',
    short_name: 'MLSC SVEC',
    description:
      'A student-led technology community at Sri Vasavi Engineering College — events, workshops, study roadmaps, projects, and community.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#4285F4',
    icons: [
      {
        src: '/logo.png',
        sizes: '256x256',
        type: 'image/png',
      },
      {
        src: '/mlsc-preview.png',
        sizes: '1200x1200',
        type: 'image/png',
      },
    ],
  };
}

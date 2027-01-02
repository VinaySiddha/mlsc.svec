import type { MetadataRoute } from 'next';

const BASE_URL = 'https://mlscsvec.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: 'Mediapartners-Google',
        allow: '/',
      },
      {
        userAgent: '*',
        allow: [
          '/',
          '/about/',
          '/team/',
          '/events/',
          '/domains/',
          '/blog/',
          '/docs/',
          '/schedule/',
          '/apply/',
          '/projects/',
          '/community/',
          '/contributors/',
          '/contribute/',
          '/study/',
          '/jobs/',
          '/contact/',
          '/privacy-policy/',
          '/terms-and-conditions/',
          '/guidelines/',
        ],
        disallow: [
          '/admin/',
          '/api/',
          '/auth/',
          '/login/',
          '/profile/',
          '/onboard/',
          '/track/',
          '/mlsc-pay/',
          '/issue-tracker/',
          '/status/',
          '/quiz/',
          '/donate/',
          '/services/',
          '/community/new/',
          '/contribute/dashboard/',
          '/contribute/reverify/',
          '/id/',
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}

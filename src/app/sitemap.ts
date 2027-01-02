import type { MetadataRoute } from 'next';
import { blogPosts } from '@/lib/blog-posts';
import { courses } from '@/lib/study-data';
import { getAllDocsList } from '@/lib/docs';
import { getEvents } from '@/lib/go-client';

const BASE_URL = 'https://mlscsvec.com';

const DOMAIN_SLUGS = [
  'generative-ai',
  'data-science',
  'cloud-devops',
  'web-development',
  'events-operations',
  'public-relations',
  'media-marketing',
  'creativity-design',
];

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE_URL}/about/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/team/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/events/`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/domains/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/blog/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/docs/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/schedule/`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/apply/`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/contact/`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/projects/`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/community/`, lastModified: now, changeFrequency: 'daily', priority: 0.75 },
    { url: `${BASE_URL}/contributors/`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/contribute/`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/study/`, lastModified: now, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/jobs/`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE_URL}/privacy-policy/`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/terms-and-conditions/`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/guidelines/`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
  ];

  const domainRoutes: MetadataRoute.Sitemap = DOMAIN_SLUGS.map((slug) => ({
    url: `${BASE_URL}/domains/${slug}/`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const blogRoutes: MetadataRoute.Sitemap = blogPosts.map((post) => {
    const parsed = post.date ? new Date(post.date) : now;
    return {
      url: `${BASE_URL}/blog/${post.slug}/`,
      lastModified: Number.isNaN(parsed.getTime()) ? now : parsed,
      changeFrequency: 'weekly',
      priority: 0.85,
    };
  });

  const studyRoutes: MetadataRoute.Sitemap = courses.map((course) => ({
    url: `${BASE_URL}/study/${course.id}/`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.65,
  }));

  const docsRoutes: MetadataRoute.Sitemap = getAllDocsList().map((doc) => {
    const parsed = doc.publishedAt ? new Date(doc.publishedAt) : now;
    return {
      url: `${BASE_URL}${doc.path}/`,
      lastModified: Number.isNaN(parsed.getTime()) ? now : parsed,
      changeFrequency: 'monthly',
      priority: 0.75,
    };
  });

  let eventRoutes: MetadataRoute.Sitemap = ['static-1', 'static-2', 'static-3', 'static-4'].map((id) => ({
    url: `${BASE_URL}/events/${id}/`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.65,
  }));

  try {
    const { events } = await getEvents();
    if (Array.isArray(events) && events.length > 0) {
      const dynamicEvents: MetadataRoute.Sitemap = events
        .filter((e: any) => Boolean(e?.id))
        .map((e: any) => {
          const parsed = e.date ? new Date(e.date) : now;
          return {
            url: `${BASE_URL}/events/${encodeURIComponent(String(e.id))}/`,
            lastModified: Number.isNaN(parsed.getTime()) ? now : parsed,
            changeFrequency: 'weekly',
            priority: 0.8,
          };
        });
      eventRoutes = [...dynamicEvents, ...eventRoutes];
    }
  } catch {
    // Keep static event routes if the Go API is temporarily unreachable during build.
  }

  return [...staticRoutes, ...domainRoutes, ...blogRoutes, ...studyRoutes, ...docsRoutes, ...eventRoutes];
}

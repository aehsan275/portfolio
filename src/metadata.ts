import { localProjects, profile, thoughts } from './data';

export { thoughts };

export const siteUrl = 'https://abdullahehsan.vercel.app';
export const pagePaths = [
  '/',
  '/projects',
  '/thoughts',
  ...localProjects.map((project) => `/projects/${project.id}`),
  ...thoughts.map((post) => `/thoughts/${post.id}`),
];

function collectImagePaths(value: unknown, paths = new Set<string>()) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectImagePaths(item, paths));
  } else if (typeof value === 'object' && value !== null) {
    Object.entries(value).forEach(([key, child]) => {
      if (key === 'image' && typeof child === 'string' && child.startsWith('/')) {
        paths.add(child);
      }
      collectImagePaths(child, paths);
    });
  }
  return [...paths];
}

export function pageImagePaths(path: string) {
  if (path === '/') return collectImagePaths(localProjects);
  const detail = localProjects.find((project) => path === `/projects/${project.id}`);
  return detail ? collectImagePaths(detail) : [];
}

export function pageMetadata(path: string) {
  const detail = [...localProjects, ...thoughts].find(
    (item) => path === `/projects/${item.id}` || path === `/thoughts/${item.id}`,
  );
  const pages: Record<string, { title: string; description: string }> = {
    '/': {
      title: 'Abdullah Ehsan | Computer Science at University of Waterloo',
      description:
        'Abdullah Ehsan studies computer science at the University of Waterloo. Explore his software projects, work on AI agents and retrieval systems, and personal essays.',
    },
    '/projects': {
      title: 'Projects | Abdullah Ehsan',
      description:
        'Software projects by Abdullah Ehsan: a GPT-2 inference engine in Racket, enzyme kinetics fitting, and a Scrabble solver.',
    },
    '/thoughts': {
      title: 'Thoughts | Abdullah Ehsan',
      description: 'Short personal essays by Abdullah Ehsan, University of Waterloo computer science student.',
    },
  };
  const metadataLabels: Record<string, string> = {
    '/projects/mm-kinetics': 'MM Kinetics',
    '/projects/scrabble-solver': 'Scrabble Solver',
  };
  const page = detail
    ? {
        title: `${metadataLabels[path] ?? detail.title} | Abdullah Ehsan`,
        description: `${detail.summary} ${path.startsWith('/projects/') ? 'A software project' : 'An essay'} by Abdullah Ehsan, University of Waterloo computer science student.`,
      }
    : (pages[path] ?? { title: 'page not found · abdullah ehsan', description: 'page not found.' });
  return {
    ...page,
    url: `${siteUrl}${path === '/' ? '/' : path}`,
    openGraphType: path.startsWith('/thoughts/') ? 'article' : 'website',
  };
}

// One identity connects the portfolio, its author, and the public profiles already linked on site.
export function pageStructuredData(path: string) {
  if (!pagePaths.includes(path)) return null;
  const metadata = pageMetadata(path);
  const personId = `${siteUrl}/#person`;
  const websiteId = `${siteUrl}/#website`;
  const post = thoughts.find((item) => path === `/thoughts/${item.id}`);
  const section = path.startsWith('/projects')
    ? 'projects'
    : path.startsWith('/thoughts')
      ? 'thoughts'
      : 'experience';
  const breadcrumbs =
    path === '/'
      ? []
      : [
          { '@type': 'ListItem', position: 1, name: profile.name, item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: section, item: `${siteUrl}/${section}` },
          ...(path.split('/').length > 2
            ? [
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: metadata.title.split(' | ')[0],
                  item: metadata.url,
                },
              ]
            : []),
        ];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': personId,
        name: profile.name,
        givenName: 'Abdullah',
        familyName: 'Ehsan',
        alternateName: ['Abdullah', 'عبداللہ'],
        url: `${siteUrl}/`,
        image: `${siteUrl}/social-preview.png`,
        description:
          'Computer science student at the University of Waterloo with software engineering internship experience at NexaQuanta.',
        jobTitle: 'Computer science student',
        knowsAbout: [
          'software engineering',
          'AI agents',
          'retrieval-augmented generation',
          'machine learning',
        ],
        affiliation: {
          '@type': 'CollegeOrUniversity',
          name: 'University of Waterloo',
          url: 'https://uwaterloo.ca/',
        },
        sameAs: [profile.github, profile.linkedin, profile.x],
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: profile.name,
        alternateName: 'Abdullah Ehsan portfolio',
        url: `${siteUrl}/`,
        image: `${siteUrl}/social-preview.png`,
        inLanguage: 'en',
        publisher: { '@id': personId },
      },
      {
        '@type': path === '/' ? 'ProfilePage' : 'WebPage',
        '@id': `${metadata.url}#webpage`,
        url: metadata.url,
        name: metadata.title,
        description: metadata.description,
        inLanguage: 'en',
        isPartOf: { '@id': websiteId },
        ...(path === '/' ? { image: `${siteUrl}/social-preview.png` } : {}),
        ...(path.startsWith('/projects/') && pageImagePaths(path)[0]
          ? { image: `${siteUrl}${pageImagePaths(path)[0]}` }
          : {}),
        ...(path === '/'
          ? { mainEntity: { '@id': personId } }
          : { about: { '@id': personId }, breadcrumb: { '@id': `${metadata.url}#breadcrumb` } }),
      },
      ...(breadcrumbs.length
        ? [
            {
              '@type': 'BreadcrumbList',
              '@id': `${metadata.url}#breadcrumb`,
              itemListElement: breadcrumbs,
            },
          ]
        : []),
      ...(post
        ? [
            {
              '@type': 'BlogPosting',
              '@id': `${metadata.url}#article`,
              headline: post.title,
              description: post.summary,
              url: metadata.url,
              image: `${siteUrl}/social-preview.png`,
              articleSection: 'Thoughts',
              author: { '@id': personId },
              mainEntityOfPage: { '@id': `${metadata.url}#webpage` },
              inLanguage: 'en',
            },
          ]
        : []),
    ],
  };
}

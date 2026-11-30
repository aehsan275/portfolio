import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.tsx');
  const { pagePaths, pageMetadata, pageStructuredData, pageImagePaths, siteUrl, thoughts } =
    await vite.ssrLoadModule('/src/metadata.ts');
  const template = await fs.readFile('dist/index.html', 'utf8');
  const escape = (value) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  for (const route of [...pagePaths, '/404']) {
    const metadata = pageMetadata(route);
    const markup = renderToString(React.createElement(App, { initialPath: route }));
    const html = template
      .replace('<div id="root"></div>', `<div id="root">${markup}</div>`)
      .replace(/<title>.*?<\/title>/, `<title>${escape(metadata.title)}</title>`)
      .replace(
        /(<meta\s+name="description"\s+content=")[^"]*("\s*\/?>)/,
        `$1${escape(metadata.description)}$2`,
      )
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*/, `$1${escape(metadata.title)}`)
      .replace(/(<meta\s+property="og:type"\s+content=")[^"]*/, `$1${escape(metadata.openGraphType)}`)
      .replace(
        /(<meta\s+property="og:description"\s+content=")[^"]*/,
        `$1${escape(metadata.description)}`,
      )
      .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*/, `$1${escape(metadata.title)}`)
      .replace(
        /(<meta\s+name="twitter:description"\s+content=")[^"]*/,
        `$1${escape(metadata.description)}`,
      )
      .replace(/(<meta property="og:url" content=")[^"]*/, `$1${escape(metadata.url)}`)
      .replace(/(<link rel="canonical" href=")[^"]*/, `$1${escape(metadata.url)}`)
      .replace(
        /(<script id="structured-data" type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
        (_, start, end) =>
          `${start}${JSON.stringify(pageStructuredData(route)).replaceAll('<', '\\u003c')}${end}`,
      )
      .replace(
        /<meta name="robots" content="[^"]*"\s*\/>/,
        `<meta name="robots" content="${route === '/404' ? 'noindex' : 'index, follow, max-image-preview:large'}" />`,
      );
    const renderedHtml =
      route === '/404'
        ? html
            .replace(/\s*<meta property="og:url" content="[^"]*"\s*\/?>/, '')
            .replace(/\s*<link rel="canonical" href="[^"]*"\s*\/?>/, '')
        : html;
    const output =
      route === '/'
        ? 'dist/index.html'
        : route === '/404'
          ? 'dist/404.html'
          : path.join('dist', route.slice(1), 'index.html');
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, renderedHtml);
  }
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = pagePaths
    .map((route) => {
      const images = pageImagePaths(route)
        .map((image) => `    <image:image><image:loc>${siteUrl}${image}</image:loc></image:image>`)
        .join('\n');
      return `  <url>\n    <loc>${siteUrl}${route}</loc>\n${images ? `${images}\n` : ''}    <lastmod>${lastmod}</lastmod>\n  </url>`;
    })
    .join('\n');
  await fs.writeFile(
    'dist/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`,
  );
  await fs.writeFile(
    'dist/robots.txt',
    `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,
  );
  const escapeXml = (value) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;');
  const updated = new Date().toISOString();
  const entries = thoughts
    .map((post) => {
      const url = `${siteUrl}/thoughts/${post.id}`;
      return `  <entry>\n    <id>${url}</id>\n    <title>${escapeXml(post.title)}</title>\n    <link href="${url}" />\n    <updated>${updated}</updated>\n    <author><name>Abdullah Ehsan</name><uri>${siteUrl}/</uri></author>\n    <category term="Thoughts" />\n    <summary>${escapeXml(post.summary)}</summary>\n  </entry>`;
    })
    .join('\n');
  await fs.writeFile(
    'dist/feed.xml',
    `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <id>${siteUrl}/feed.xml</id>\n  <title>Abdullah Ehsan essays</title>\n  <link href="${siteUrl}/feed.xml" rel="self" />\n  <link href="${siteUrl}/" />\n  <updated>${updated}</updated>\n  <author><name>Abdullah Ehsan</name><uri>${siteUrl}/</uri></author>\n${entries}\n</feed>\n`,
  );
} finally {
  await vite.close();
}

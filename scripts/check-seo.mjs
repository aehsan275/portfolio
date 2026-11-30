import fs from 'node:fs';
import path from 'node:path';

const siteUrl = 'https://abdullahehsan.vercel.app';
const read = (file) => fs.readFileSync(path.join('dist', file), 'utf8');
const homepage = read('index.html');
const notFound = read('404.html');
const sitemap = read('sitemap.xml');
const feed = read('feed.xml');
const distPath = (file) => path.join('dist', file);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(homepage.includes('<title>Abdullah Ehsan'), 'homepage title is missing');
assert(homepage.includes(`rel="canonical" href="${siteUrl}/"`), 'homepage canonical is missing');
assert(homepage.includes('name="robots" content="index, follow'), 'homepage robots directive is missing');
assert(homepage.includes('property="og:type" content="website"'), 'homepage Open Graph type is missing');
assert(homepage.includes('rel="sitemap"'), 'sitemap discovery link is missing');
assert(homepage.includes('type="application/atom+xml"'), 'Atom feed discovery link is missing');
assert(homepage.includes('"@type":"Person"'), 'Person structured data is missing');
assert(homepage.includes('"@type":"ProfilePage"'), 'ProfilePage structured data is missing');
assert(homepage.includes('"@type":"ProfilePage"') && homepage.includes('"image":"https://abdullahehsan.vercel.app/social-preview.png"'), 'ProfilePage image structured data is missing');
assert(notFound.includes('name="robots" content="noindex"'), '404 noindex directive is missing');
assert(!notFound.includes('rel="canonical"'), '404 should not declare a canonical URL');
const essay = read('thoughts/why-success-feels-average/index.html');
assert(essay.includes('property="og:type" content="article"'), 'essay Open Graph type is missing');
assert(essay.includes('"@type":"BlogPosting"') && essay.includes('"image":"https://abdullahehsan.vercel.app/social-preview.png"'), 'essay article image structured data is missing');
const kinetics = read('projects/mm-kinetics/index.html');
const scrabble = read('projects/scrabble-solver/index.html');
assert(kinetics.includes('<title>MM Kinetics | Abdullah Ehsan</title>'), 'MM Kinetics metadata title is missing');
assert(scrabble.includes('<title>Scrabble Solver | Abdullah Ehsan</title>'), 'Scrabble Solver metadata title is missing');
assert(kinetics.includes('"image":"https://abdullahehsan.vercel.app/projects/mmkinetics/figure-1.png"'), 'project image structured data is missing');

const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert(urls.length > 0, 'sitemap contains no URLs');
assert(new Set(urls).size === urls.length, 'sitemap contains duplicate URLs');
assert(urls.every((url) => url.startsWith(siteUrl)), 'sitemap contains an external URL');
assert(sitemap.includes('<lastmod>'), 'sitemap lastmod is missing');
assert(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'), 'image sitemap namespace is missing');
assert((sitemap.match(/<image:image>/g) ?? []).length > 0, 'sitemap contains no image entries');
assert(feed.includes('<feed xmlns="http://www.w3.org/2005/Atom">'), 'Atom feed root is missing');
assert((feed.match(/<entry>/g) ?? []).length > 0, 'Atom feed contains no entries');
assert((feed.match(/<id>https:\/\/abdullahehsan\.vercel\.app\/thoughts\//g) ?? []).length === 3, 'Atom feed entry URLs are incomplete');
assert(feed.includes('<author><name>Abdullah Ehsan</name><uri>https://abdullahehsan.vercel.app/</uri></author>'), 'Atom feed author metadata is missing');
assert((feed.match(/<category term="Thoughts" \/>/g) ?? []).length === 3, 'Atom feed entry categories are incomplete');

for (const file of ['robots.txt', 'sitemap.xml', 'feed.xml', 'favicon.svg', 'google837f3b5850b43614.html']) {
  assert(fs.existsSync(distPath(file)), `static SEO endpoint is missing: ${file}`);
}

const canonicalPaths = new Set(urls.map((url) => new URL(url).pathname));
for (const url of urls) {
  const route = new URL(url).pathname;
  const file = route === '/' ? 'index.html' : path.join(route.slice(1), 'index.html');
  const html = read(file);
  assert(html.includes(`rel="canonical" href="${url}"`), `canonical is missing for ${route}`);
  assert(html.includes('name="robots" content="index, follow'), `robots directive is missing for ${route}`);
  assert(html.includes('<title>') && html.includes('Abdullah Ehsan'), `title is missing for ${route}`);
  assert(html.includes('"@type":"WebPage"') || html.includes('"@type":"ProfilePage"'), `page structured data is missing for ${route}`);

  const internalLinks = [...html.matchAll(/href="(\/[^"#?]*)/g)].map((match) => match[1]);
  for (const link of internalLinks) {
    if (link.startsWith('/assets/') || link.startsWith('/fonts/')) continue;
    if (canonicalPaths.has(link) || ['/', '/feed.xml', '/sitemap.xml', '/robots.txt', '/favicon.svg'].includes(link)) continue;
    assert(false, `internal link is outside the canonical route set: ${link} on ${route}`);
  }
}

console.log(`SEO checks passed for ${urls.length} canonical URLs.`);

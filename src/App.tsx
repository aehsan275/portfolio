import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, MotionConfig, motion, useInView } from 'motion/react';
import { localProjects, profile, thoughts } from './data';
import { CoastScene } from './components/CoastScene';
import { CommandPalette } from './components/CommandPalette';
import { DotBackground } from './components/DotBackground';
import { ProjectList } from './components/ProjectList';
import { SiteLink } from './components/SiteLink';
import { SiteNav } from './components/SiteNav';
import { ThoughtList } from './components/ThoughtList';
import { useTheme } from './useTheme';
import { pageMetadata, pageStructuredData } from './metadata';
import './styles/daisy.css';
import './styles.css';

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

const FLIP_EVERY = 6000;

function Name({ reduced }: { reduced: boolean }) {
  const [script, setScript] = useState<'english' | 'urdu'>('english');
  const heading = useRef<HTMLHeadingElement>(null);
  const dragged = useRef(false);
  const inView = useInView(heading);
  const flip = () => setScript((current) => (current === 'english' ? 'urdu' : 'english'));

  useEffect(() => {
    if (reduced || !inView) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) flip();
    }, FLIP_EVERY);
    return () => window.clearInterval(timer);
  }, [reduced, inView, script]);

  const shown = reduced ? 'english' : script;
  return (
    <motion.h1
      ref={heading}
      className="name"
      tabIndex={-1}
      aria-label="Abdullah Ehsan"
      drag={!reduced}
      dragSnapToOrigin
      dragElastic={0.4}
      dragMomentum={false}
      whileDrag={{ scale: 1.04, rotate: -2 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          dragged.current = false;
        }, 0);
      }}
    >
      <button
        type="button"
        className="name-button"
        aria-label="Switch name between English and Urdu"
        disabled={reduced}
        onClick={() => {
          if (!dragged.current) flip();
        }}
      >
        <AnimatePresence initial={false}>
          {shown === 'english' ? (
            <motion.span
              key="english"
              className="name-english"
              aria-hidden="true"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              abdullah<span className="name-dot">.</span>
            </motion.span>
          ) : (
            <motion.span
              key="urdu"
              className="name-urdu"
              lang="ur"
              dir="rtl"
              aria-hidden="true"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              عبداللہ
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </motion.h1>
  );
}

function ContactLinks() {
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const displayEmail = profile.email.replace('@', ' [at] ').replaceAll('.', ' [dot] ');

  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const timeout = window.setTimeout(() => setCopyStatus(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  async function copyEmail() {
    setCopyStatus(null);
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  return (
    <nav className="contact-links" aria-label="Contact">
      <span className="contact-email" data-copy-status={copyStatus ?? undefined}>
        <motion.button
          className="d-btn d-btn-link d-link contact-email-button"
          type="button"
          aria-label={`Copy email address: ${displayEmail}`}
          title="Copy email address"
          onClick={copyEmail}
          whileTap={{ scale: 0.96 }}
        >
          {displayEmail}
        </motion.button>
        <span className="contact-copy-status" role="status">
          {copyStatus === 'copied' && (
            <>
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m3.5 8 3 3 6-6" />
              </svg>
              <span>email copied</span>
            </>
          )}
          {copyStatus === 'failed' && `couldn’t copy automatically. email: ${profile.email}`}
        </span>
      </span>
      <SiteLink className="d-link" href={profile.github}>
        github
      </SiteLink>
      <SiteLink className="d-link" href={profile.linkedin}>
        linkedin
      </SiteLink>
      <SiteLink className="d-link" href={profile.x}>
        x
      </SiteLink>
    </nav>
  );
}

function CsWebring() {
  const ring = 'https://cs.uwatering.com/#abdullahehsan.vercel.app';
  return (
    <nav className="cs-webring" aria-label="Waterloo CS webring">
      <SiteLink href={`${ring}?nav=prev`} aria-label="Previous site in the Waterloo CS webring">
        ←
      </SiteLink>
      <SiteLink href={ring} className="cs-webring-mark" aria-label="Waterloo CS webring">
        <span aria-hidden="true" />
      </SiteLink>
      <SiteLink href={`${ring}?nav=next`} aria-label="Next site in the Waterloo CS webring">
        →
      </SiteLink>
    </nav>
  );
}

function BackToTop({ reduced }: { reduced: boolean }) {
  const [scrollable, setScrollable] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!active) return;
      const root = document.documentElement;
      const controlHeight = slot.current?.offsetHeight ?? 0;
      setScrollable(root.scrollHeight - controlHeight > root.clientHeight + 1);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    observer.observe(document.documentElement);
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    document.fonts.ready.then(() => {
      if (active) schedule();
    });
    schedule();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
    };
  }, []);
  return (
    <div ref={slot} className="back-to-top-slot" hidden={!scrollable}>
      <button
        className="d-btn d-btn-link d-link back-to-top"
        type="button"
        onClick={() => {
          window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
          document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
        }}
      >
        back to top ↑
      </button>
    </div>
  );
}

function OrganizationMark({ name }: { name: 'waterloo' | 'nexaquanta' }) {
  return <span className={`organization-mark organization-mark--${name}`} aria-hidden="true" />;
}

const FEATURED_PROJECTS = ['gpt2-rkt', 'scrabble-solver'] as const;
const FEATURED_THOUGHTS = ['who-are-we', 'the-more-you-know-the-less-you-do'] as const;

const bioLinks: Record<string, ReactNode> = {
  waterloo: (
    <SiteLink
      className="d-link organization-name marker-link marker-link--waterloo"
      href="https://uwaterloo.ca/"
    >
      <OrganizationMark name="waterloo" />
      uwaterloo
    </SiteLink>
  ),
  nexaquanta: (
    <SiteLink
      className="d-link organization-name marker-link marker-link--nexaquanta"
      href="https://nexaquanta.ai/"
    >
      <OrganizationMark name="nexaquanta" />
      nexaquanta
    </SiteLink>
  ),
  gpt2: (
    <SiteLink className="d-link" href="https://gpt2-rkt.vercel.app/?from=abdullah">
      gpt-2 inference engine in pure racket
    </SiteLink>
  ),
};

function Bio() {
  return (
    <>
      {profile.bio.map((paragraph) => (
        <p className="intro-bio" key={paragraph}>
          {paragraph.split(/(\{\w+\})/).map((part, index) => {
            const key = /^\{(\w+)\}$/.exec(part)?.[1];
            return <Fragment key={index}>{key ? bioLinks[key] : part}</Fragment>;
          })}
        </p>
      ))}
    </>
  );
}

function SectionLink({ id, href, label }: { id: string; href: string; label: string }) {
  return (
    <h2 id={id} className="home-section-title" data-reading tabIndex={-1}>
      <SiteLink className="d-link section-link" href={href}>
        {label}
        <span className="section-link-arrow" aria-hidden="true">
          →
        </span>
      </SiteLink>
    </h2>
  );
}

function PortfolioContent({ reduced }: { reduced: boolean }) {
  return (
    <main id="main" className="home" tabIndex={-1}>
      <section className="intro" data-reading aria-label="About Abdullah">
        <Name reduced={reduced} />
        <Bio />
      </section>
      <section className="home-section" aria-labelledby="projects">
        <SectionLink id="projects" href="/projects" label="projects" />
        <ProjectList ids={FEATURED_PROJECTS} compact />
      </section>
      <section className="home-section" aria-labelledby="thoughts">
        <SectionLink id="thoughts" href="/thoughts" label="thoughts" />
        <ThoughtList ids={FEATURED_THOUGHTS} />
      </section>
    </main>
  );
}

function IndexPage({ kind }: { kind: 'projects' | 'thoughts' }) {
  return (
    <main id="main" className="inner-page portfolio-details index-page" tabIndex={-1}>
      <h1 tabIndex={-1} data-reading>
        {kind}
      </h1>
      {kind === 'projects' ? <ProjectList /> : <ThoughtList />}
    </main>
  );
}

function getDetail(path: string) {
  const project = localProjects.find((item) => path === '/projects/' + item.id);
  if (project) return { ...project, parentLabel: 'projects' };
  const post = thoughts.find((item) => path === '/thoughts/' + item.id);
  if (post) return { ...post, parentLabel: 'thoughts' };
  return null;
}

type WriteupSection = {
  title: string;
  id?: string;
  label?: string;
  paragraphs: readonly string[];
  equations?: readonly { expression: string; note: string; afterParagraph?: number }[];
  image?: string;
  imageSize?: { width: number; height: number };
  imageAlt?: string;
  imageKind?: string;
  caption?: string;
  afterImage?: readonly string[];
  secondImage?: string;
  secondImageSize?: { width: number; height: number };
  secondImageAlt?: string;
  secondCaption?: string;
};

function ProjectWriteup({
  subtitle,
  sections,
}: {
  subtitle: string;
  sections: readonly WriteupSection[];
}) {
  const sectionIds = ['reaction', 'fitting', 'ml-workflow', 'results', 'bugs'];
  const sectionLabels = ['reaction', 'fitting', 'ml', 'results', 'bugs'];
  const dialog = useRef<HTMLDialogElement>(null);
  const [viewedImage, setViewedImage] = useState<{
    src: string;
    alt: string;
    screenshot: boolean;
  } | null>(null);
  useEffect(() => {
    if (viewedImage && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [viewedImage]);
  const openImage = (src: string, alt: string, screenshot = false) => {
    setViewedImage({ src, alt, screenshot });
  };
  return (
    <div className="project-writeup">
      {subtitle && <p className="writeup-subtitle">{subtitle}</p>}
      <nav className="writeup-nav" aria-label="On this page">
        {sections.map((section, index) => (
          <SiteLink
            className="d-link"
            key={section.title}
            href={`#${section.id ?? sectionIds[index]}`}
          >
            {section.label ?? sectionLabels[index]}
          </SiteLink>
        ))}
      </nav>
      {sections.map((section, index) => (
        <section className="writeup-section" key={section.title}>
          <h2 id={section.id ?? sectionIds[index]} tabIndex={-1}>
            {section.title}
          </h2>
          {section.paragraphs.map((paragraph, index) => {
            const equations = section.equations?.filter(
              (equation) => equation.afterParagraph === index + 1,
            );
            return (
              <Fragment key={paragraph}>
                <p>{paragraph}</p>
                {equations?.length ? (
                  <div className="equation-block" aria-label="equations">
                    {equations.map((equation) => (
                      <div className="equation-row" key={equation.expression}>
                        <span className="equation-expression">{equation.expression}</span>
                        <span className="equation-note">{equation.note}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </Fragment>
            );
          })}
          {section.image && (
            <figure>
              <button
                type="button"
                className="screenshot-link"
                aria-label={`enlarge ${section.imageKind === 'screenshot' ? 'scrabble solver screenshot' : section.title + ' chart'}`}
                onClick={() =>
                  openImage(
                    section.image!,
                    section.imageAlt ?? '',
                    section.imageKind === 'screenshot',
                  )
                }
              >
                <img
                  src={section.image}
                  {...section.imageSize}
                  alt={section.imageAlt ?? ''}
                  loading="lazy"
                  className={section.imageKind === 'screenshot' ? 'writeup-screenshot' : undefined}
                />
              </button>
              {section.caption && <figcaption>{section.caption}</figcaption>}
            </figure>
          )}
          {section.afterImage?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.secondImage && (
            <figure>
              <button
                type="button"
                className="screenshot-link"
                aria-label="enlarge bootstrap distributions and parameter correlation chart"
                onClick={() => openImage(section.secondImage!, section.secondImageAlt ?? '')}
              >
                <img
                  src={section.secondImage}
                  {...section.secondImageSize}
                  alt={section.secondImageAlt ?? ''}
                  loading="lazy"
                />
              </button>
              {section.secondCaption && <figcaption>{section.secondCaption}</figcaption>}
            </figure>
          )}
        </section>
      ))}
      <dialog
        ref={dialog}
        className="image-viewer"
        aria-label="Enlarged image"
        onClose={() => setViewedImage(null)}
      >
        <div className="image-viewer-toolbar">
          <button
            type="button"
            className="image-viewer-close"
            aria-label="close image viewer"
            onClick={() => dialog.current?.close()}
            autoFocus
          >
            ×
          </button>
        </div>
        {viewedImage && (
          <div className="image-viewer-content">
            <img
              src={viewedImage.src}
              alt={viewedImage.alt}
              className={viewedImage.screenshot ? 'writeup-screenshot' : undefined}
            />
          </div>
        )}
      </dialog>
    </div>
  );
}

function DetailPage({ detail }: { detail: NonNullable<ReturnType<typeof getDetail>> }) {
  const topBack = useRef<HTMLAnchorElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [showBottomBack, setShowBottomBack] = useState(false);
  const backHref = `/${detail.parentLabel}`;

  useEffect(() => {
    const top = topBack.current;
    const body = content.current;
    const main = top?.parentElement;
    if (!top || !body || !main) return;

    const viewport = window.visualViewport;
    const measure = () => {
      const viewportHeight = viewport?.height ?? document.documentElement.clientHeight;
      // Keep at least one viewport between the links.
      const readingDistance =
        body.getBoundingClientRect().bottom - top.getBoundingClientRect().bottom;
      setShowBottomBack(readingDistance >= viewportHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    window.addEventListener('resize', measure);
    viewport?.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      viewport?.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <main id="main" className="inner-page portfolio-details detail-entry" tabIndex={-1}>
      <SiteLink ref={topBack} className="d-link detail-back" href={backHref}>
        back
      </SiteLink>
      <div className="detail-title" data-reading>
        <h1 tabIndex={-1}>{detail.title}</h1>
        {'repository' in detail && detail.repository && (
          <SiteLink
            className="d-link project-source"
            href={detail.repository}
            aria-label={`${detail.title} on github`}
          >
            github ↗
          </SiteLink>
        )}
      </div>
      <div ref={content} className="detail-content" data-reading>
        {'writeup' in detail && detail.writeup ? (
          <ProjectWriteup {...detail.writeup} />
        ) : (
          detail.details.map((paragraph, index) =>
            paragraph.startsWith('### ') ? (
              <h2 key={index}>{paragraph.slice(4)}</h2>
            ) : (
              <p key={index}>
                {paragraph.startsWith('**') && paragraph.endsWith('**') ? (
                  <strong>{paragraph.slice(2, -2)}</strong>
                ) : (
                  paragraph
                )}
              </p>
            ),
          )
        )}
      </div>
      {showBottomBack && (
        <SiteLink className="d-link detail-back detail-back--end" href={backHref}>
          back
        </SiteLink>
      )}
    </main>
  );
}

function PageContent({ path, reduced }: { path: string; reduced: boolean }) {
  if (path === '/') return <PortfolioContent reduced={reduced} />;
  if (path === '/projects' || path === '/thoughts')
    return <IndexPage kind={path === '/projects' ? 'projects' : 'thoughts'} />;
  const detail = getDetail(path);
  if (detail) return <DetailPage key={path} detail={detail} />;
  return (
    <main id="main" className="inner-page portfolio-details" tabIndex={-1} data-reading>
      <h1 tabIndex={-1}>page not found</h1>
      <p>there isn’t a page at this address.</p>
      <SiteLink className="d-link" href="/">
        return to the homepage
      </SiteLink>
    </main>
  );
}

type Location = { path: string; hash: string; search: string };
function readLocation(): Location {
  const url = new URL(window.location.href);
  let path = url.pathname.replace(/\/+$/, '') || '/';
  const legacy: Record<string, string> = {
    '/about': '/',
    '/what-ive-done': '/',
    '/experience': '/',
    '/education': '/',
    '/projects/kinetics': '/projects/mm-kinetics',
    '/projects/scrabble': '/projects/scrabble-solver',
    '/projects/flashcards': '/projects',
    '/projects/flashcards-app': '/projects',
    '/thoughts/2am-thoughts-before-a-midterm': '/thoughts/why-success-feels-average',
    '/projects/raytracer': '/projects',
    '/projects/http': '/projects',
    '/projects/rag': '/projects',
  };
  const oldFragments: Record<string, string> = {
    '#education': '/',
    '#experience': '/',
    '#projects': '/projects',
    '#thoughts': '/thoughts',
    '#project-kinetics': '/projects/mm-kinetics',
    '#project-scrabble': '/projects/scrabble-solver',
    '#project-flashcards': '/projects',
    '#project-flashcards-app': '/projects',
    '#2am-thoughts-before-a-midterm': '/thoughts/why-success-feels-average',
  };
  let destination = legacy[path];
  if (oldFragments[url.hash] && ['/', '/experience', '/projects', '/thoughts'].includes(path))
    destination = oldFragments[url.hash];
  if (path === '/') {
    if (localProjects.some((p) => url.hash === '#project-' + p.id))
      destination = '/projects/' + url.hash.slice('#project-'.length);
    else if (['#project-raytracer', '#project-http', '#project-rag'].includes(url.hash))
      destination = '/projects';
  }
  if (path === '/projects' && localProjects.some((p) => url.hash === '#project-' + p.id))
    destination = '/projects/' + url.hash.slice('#project-'.length);
  if (path === '/thoughts' && thoughts.some((p) => url.hash === '#' + p.id))
    destination = '/thoughts/' + url.hash.slice(1);
  if (destination) {
    const target = new URL(destination, url);
    path = target.pathname;
    url.hash = target.hash;
  }
  url.pathname = path;
  const canonical = path + url.search + url.hash;
  if (canonical !== window.location.pathname + window.location.search + window.location.hash)
    history.replaceState(history.state, '', canonical);
  return { path, hash: url.hash, search: url.search };
}

export default function App({ initialPath }: { initialPath?: string } = {}) {
  const { theme, chooseTheme } = useTheme();
  const [route, setRoute] = useState(() =>
    initialPath ? { path: initialPath, hash: '', search: '' } : readLocation(),
  );
  const animatePages = useRef(false);
  const reduced = useReducedMotion();
  const intent = useRef<'load' | 'push' | 'pop' | 'hash'>('load');
  const previousPath = useRef(route.path);
  useEffect(() => {
    const pop = () => {
      intent.current = 'pop';
      setRoute(readLocation());
    };
    const hash = () => {
      if (intent.current !== 'pop') intent.current = 'hash';
      setRoute(readLocation());
    };
    window.addEventListener('popstate', pop);
    window.addEventListener('hashchange', hash);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('hashchange', hash);
    };
  }, []);
  useEffect(() => {
    animatePages.current = true;
    const mode = intent.current,
      changedPage = previousPath.current !== route.path;
    intent.current = 'load';
    previousPath.current = route.path;
    const metadata = pageMetadata(route.path);
    document.title = metadata.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', metadata.description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', metadata.title);
    document
      .querySelector('meta[property="og:type"]')
      ?.setAttribute('content', metadata.openGraphType);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute('content', metadata.description);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', metadata.url);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', metadata.url);
    const structuredData = document.getElementById('structured-data');
    if (structuredData) structuredData.textContent = JSON.stringify(pageStructuredData(route.path));
    let active = true;
    document.fonts.ready.then(() => {
      if (!active) return;
      let target: HTMLElement | null = null;
      try {
        target = route.hash
          ? document.getElementById(decodeURIComponent(route.hash.slice(1)))
          : null;
      } catch {}
      if (target) {
        if (mode !== 'pop')
          target.scrollIntoView({
            behavior: mode === 'push' && !reduced ? 'smooth' : 'instant',
            block: 'start',
          });
        target.focus({ preventScroll: true });
      } else if (mode === 'push' || changedPage) {
        if (mode !== 'pop') window.scrollTo({ top: 0, behavior: 'instant' });
        document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
      }
    });
    return () => {
      active = false;
    };
  }, [route.path, route.hash]);
  const go = useCallback((destination: string) => {
    if (destination === window.location.pathname + window.location.search + window.location.hash)
      return;
    history.pushState(null, '', destination);
    intent.current = 'push';
    setRoute(readLocation());
  }, []);
  const toggleTheme = useCallback(
    () => chooseTheme(theme === 'paper' ? 'charcoal' : 'paper'),
    [chooseTheme, theme],
  );
  const navigate = (event: MouseEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
    const url = new URL(anchor.href, window.location.href);
    if (
      url.origin !== window.location.origin ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.pathname === '/resume.pdf'
    )
      return;
    // Native same-page fragments retain their browser focus and scroll behavior.
    if (url.pathname === window.location.pathname && url.hash) return;
    event.preventDefault();
    go(url.pathname + url.search + url.hash);
  };
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease: 'easeOut' }}>
    <div
      id="top"
      tabIndex={-1}
      className="portfolio"
      data-theme={theme}
      data-route={route.path === '/' ? 'home' : 'page'}
      onClick={navigate}
    >
      <SiteLink className="skip-link d-link" href="#main">
        skip to content
      </SiteLink>
      {route.path === '/' && <CoastScene reduced={reduced} theme={theme} />}
      <DotBackground reduced={reduced} pageKey={route.path} theme={theme} />
      <div className="site-shell">
        <SiteNav
          path={route.path}
          actions={
            <>
              <CommandPalette
                onNavigate={go}
                onToggleTheme={toggleTheme}
                themeLabel={theme === 'paper' ? 'switch to dark mode' : 'switch to light mode'}
              />
              <button
                className="d-btn d-btn-link theme-toggle"
                type="button"
                aria-label={theme === 'paper' ? 'Switch to dark mode' : 'Switch to light mode'}
                title={theme === 'paper' ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-pressed={theme === 'charcoal'}
                onClick={toggleTheme}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {theme === 'paper' ? (
                    <>
                      <path d="M19.8 14.5A8.2 8.2 0 0 1 9.5 4.2a8.3 8.3 0 1 0 10.3 10.3Z" />
                      <path d="m17.5 3 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5Z" strokeWidth="1" />
                    </>
                  ) : (
                    <>
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42" />
                    </>
                  )}
                </svg>
              </button>
            </>
          }
        />
        <motion.div
          key={route.path}
          className="page-transition"
          initial={animatePages.current ? { opacity: 0, y: 4 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <PageContent path={route.path} reduced={reduced} />
        </motion.div>
        <footer className="site-footer" data-reading>
          <p className="footer-copyright">© {new Date().getFullYear()} abdullah ehsan</p>
          <CsWebring />
          <ContactLinks />

          <BackToTop key={route.path} reduced={reduced} />
        </footer>
      </div>
    </div>
    </MotionConfig>
  );
}

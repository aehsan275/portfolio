import { useEffect, useState, type ReactNode } from 'react';
import { SiteLink } from './SiteLink';

const LINKS = [
  { href: '/', label: 'about', urdu: 'میں' },
  { href: '/projects', label: 'projects', urdu: 'منصوبے' },
  { href: '/thoughts', label: 'thoughts', urdu: 'خیال' },
];

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
}

export function SiteNav({ path, actions }: { path: string; actions: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [path]);

  return (
    <header className="site-header" data-scrolled={scrolled || undefined}>
      <nav className="site-nav" aria-label="Primary">
        {LINKS.map((link) => {
          const active = isActive(path, link.href);
          return (
            <SiteLink
              key={link.href}
              className="d-link site-nav-link"
              href={link.href}
              aria-current={path === link.href ? 'page' : active ? 'true' : undefined}
              data-active={active || undefined}
            >
              <span className="nav-label">
                <span className="nav-english">{link.label}</span>
                <span className="nav-urdu" lang="ur" dir="rtl" aria-hidden="true">
                  {link.urdu}
                </span>
              </span>
            </SiteLink>
          );
        })}
      </nav>
      <div className="site-header-actions">{actions}</div>
    </header>
  );
}

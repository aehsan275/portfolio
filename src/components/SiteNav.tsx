import type { ReactNode } from 'react';
import { SiteLink } from './SiteLink';

const LINKS = [
  { href: '/', label: 'about' },
  { href: '/projects', label: 'projects' },
  { href: '/thoughts', label: 'thoughts' },
];

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
}

export function SiteNav({ path, actions }: { path: string; actions: ReactNode }) {
  return (
    <header className="site-header">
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
              {link.label}
            </SiteLink>
          );
        })}
      </nav>
      <div className="site-header-actions">{actions}</div>
    </header>
  );
}

import type { ComponentProps } from 'react';
import { siteUrl } from '../metadata';

export function SiteLink({
  href,
  ...props
}: Omit<ComponentProps<'a'>, 'href' | 'target' | 'rel'> & { href: string }) {
  const url = new URL(href, siteUrl);
  const external =
    (url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== siteUrl;
  return (
    <a
      {...props}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener' : undefined}
    />
  );
}

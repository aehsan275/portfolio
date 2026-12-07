import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useState, type FocusEvent, type PointerEvent } from 'react';
import { projects } from '../data';
import { GitHubIcon } from './GitHubIcon';
import { SiteLink } from './SiteLink';

type Project = (typeof projects)[number];
type Preview = { image: string; width: number; height: number; screenshot: boolean };

const CARD_WIDTH = 240;
const GAP = 16;

function previewFor(project: Project): Preview | null {
  if ('preview' in project && project.preview) {
    const { image, imageSize } = project.preview;
    return { image, ...imageSize, screenshot: 'imageKind' in project.preview };
  }
  if (project.id === 'mm-kinetics')
    return { image: '/projects/mmkinetics/figure-1.png', width: 1240, height: 792, screenshot: false };
  return null;
}

function hrefFor(project: Project) {
  return 'href' in project ? project.href : `/projects/${project.id}`;
}

function PreviewImage({ preview }: { preview: Preview }) {
  return (
    <img
      src={preview.image}
      width={preview.width}
      height={preview.height}
      style={{ aspectRatio: `${preview.width} / ${preview.height}` }}
      className={preview.screenshot ? 'writeup-screenshot' : undefined}
      alt=""
      decoding="async"
    />
  );
}

export function ProjectList({ ids, compact = false }: { ids?: readonly string[]; compact?: boolean } = {}) {
  const shown = ids ? ids.flatMap((id) => projects.filter((project) => project.id === id)) : projects;
  const [active, setActive] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const x = useMotionValue(-9999);
  const y = useMotionValue(-9999);
  const springX = useSpring(x, { stiffness: 520, damping: 40, mass: 0.6 });
  const springY = useSpring(y, { stiffness: 520, damping: 40, mass: 0.6 });

  const place = (clientX: number, clientY: number, preview: Preview, jump = false) => {
    const height = (CARD_WIDTH * preview.height) / preview.width + 8;
    const left = Math.min(clientX + GAP, document.documentElement.clientWidth - CARD_WIDTH - GAP);
    const below = clientY + GAP;
    const top = below + height < innerHeight - GAP ? below : Math.max(GAP, clientY - height - GAP);
    x.set(left);
    y.set(top);
    if (jump) {
      springX.jump(left);
      springY.jump(top);
    }
  };

  // Fallback for missed pointerleave events (fast moves, drags, scrolling under a still cursor).
  useEffect(() => {
    if (!active) return;
    const leave = (event: Event) => {
      const target = event.target as Element | null;
      if (event.type === 'pointermove' && target?.closest?.('.project-title')) return;
      if (event.type === 'pointermove' && document.activeElement?.closest?.('.project-title')?.matches(':focus-visible')) return;
      setActive(null);
    };
    window.addEventListener('pointermove', leave, { passive: true });
    window.addEventListener('scroll', leave, { passive: true });
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', leave);
      window.removeEventListener('scroll', leave);
      window.removeEventListener('blur', leave);
    };
  }, [active]);

  const activeProject = projects.find((project) => project.id === active);
  const activePreview = activeProject ? previewFor(activeProject) : null;

  return (
    <>
      {shown.map((project) => {
        const preview = previewFor(project);
        const open = expanded === project.id;
        const enter = (event: PointerEvent<HTMLAnchorElement>) => {
          if (!preview || event.pointerType !== 'mouse') return;
          place(event.clientX, event.clientY, preview, active === null);
          setActive(project.id);
        };
        const focus = (event: FocusEvent<HTMLAnchorElement>) => {
          if (!preview || !event.currentTarget.matches(':focus-visible')) return;
          const rect = event.currentTarget.getBoundingClientRect();
          place(rect.right, rect.top, preview, true);
          setActive(project.id);
        };
        return (
          <motion.article
            layout="position"
            className={compact ? 'project-entry project-entry--compact' : 'project-entry'}
            data-reading
            key={project.id}
            aria-labelledby={`project-${project.id}`}
          >
            <div className="project-heading">
              <h3 id={`project-${project.id}`} tabIndex={-1}>
                <motion.span className="tap-target" whileTap={{ scale: 0.97 }}>
                  <SiteLink
                    className="d-link project-title"
                    href={hrefFor(project)}
                    onPointerEnter={enter}
                    onPointerMove={(event) => {
                      if (preview && event.pointerType === 'mouse') place(event.clientX, event.clientY, preview);
                    }}
                    onPointerLeave={() => setActive(null)}
                    onFocus={focus}
                    onBlur={() => setActive(null)}
                  >
                    {project.title}
                  </SiteLink>
                </motion.span>
              </h3>
              {project.repository && (
                <SiteLink
                  className="project-source project-github"
                  href={project.repository}
                  aria-label={`${project.title} on github`}
                  title="View on GitHub"
                >
                  <GitHubIcon />
                </SiteLink>
              )}
              {preview && (
                <motion.button
                  type="button"
                  className="project-preview-toggle"
                  aria-expanded={open}
                  aria-label={`${open ? 'Hide' : 'Show'} preview of ${project.title}`}
                  onClick={() => setExpanded(open ? null : project.id)}
                  whileTap={{ scale: 0.9 }}
                  animate={{ rotate: open ? 180 : 0 }}
                >
                  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </motion.button>
              )}
            </div>
            <p className="project-description">
              {project.description}
              {'descriptionLink' in project && (
                <>
                  {' '}
                  <SiteLink className="d-link" href={project.descriptionLink.href}>
                    {project.descriptionLink.label}
                  </SiteLink>
                </>
              )}
              .
            </p>
            {!compact && (
              <div className="project-meta">
                <p className="technologies">{project.tech.join(' / ')}</p>
              </div>
            )}
            <AnimatePresence initial={false}>
              {open && preview && (
                <motion.figure
                  className="project-inline-preview"
                  aria-hidden="true"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <PreviewImage preview={preview} />
                </motion.figure>
              )}
            </AnimatePresence>
          </motion.article>
        );
      })}
      <AnimatePresence>
        {activePreview && (
          <motion.figure
            key="hover-card"
            className="project-hover-card"
            aria-hidden="true"
            style={{ x: springX, y: springY }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            <PreviewImage key={activePreview.image} preview={activePreview} />
          </motion.figure>
        )}
      </AnimatePresence>
    </>
  );
}

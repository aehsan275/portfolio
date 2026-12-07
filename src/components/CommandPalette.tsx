import { motion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { profile, projects, thoughts } from '../data';

type Command = { id: string; label: string; group: string; hint?: string; run: () => void };

export function CommandPalette({
  onNavigate,
  onToggleTheme,
  themeLabel,
}: {
  onNavigate: (destination: string) => void;
  onToggleTheme: () => void;
  themeLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const listId = useId();

  const close = () => dialog.current?.close();

  const commands = useMemo<Command[]>(() => {
    const external = (href: string) => () => {
      window.open(href, '_blank', 'noopener');
      close();
    };
    return [
      ...projects.map((project) => ({
        id: `project-${project.id}`,
        label: project.title,
        group: 'projects',
        hint: project.tech.join(' / '),
        run:
          'href' in project
            ? external(project.href)
            : () => {
                onNavigate(`/projects/${project.id}`);
                close();
              },
      })),
      ...thoughts.map((post) => ({
        id: `thought-${post.id}`,
        label: post.title,
        group: 'thoughts',
        run: () => {
          onNavigate(`/thoughts/${post.id}`);
          close();
        },
      })),
      {
        id: 'copy-email',
        label: 'copy email',
        group: 'contact',
        hint: profile.email.replace('@', ' [at] ').replaceAll('.', ' [dot] '),
        run: async () => {
          try {
            await navigator.clipboard.writeText(profile.email);
            setCopied(true);
            window.setTimeout(close, 700);
          } catch {
            window.location.href = `mailto:${profile.email}`;
          }
        },
      },
      { id: 'github', label: 'github', group: 'contact', hint: '↗', run: external(profile.github) },
      { id: 'linkedin', label: 'linkedin', group: 'contact', hint: '↗', run: external(profile.linkedin) },
      { id: 'x', label: 'x', group: 'contact', hint: '↗', run: external(profile.x) },
      {
        id: 'theme',
        label: themeLabel,
        group: 'site',
        run: () => {
          onToggleTheme();
          close();
        },
      },
      {
        id: 'all-projects',
        label: 'all projects',
        group: 'site',
        run: () => {
          onNavigate('/projects');
          close();
        },
      },
      {
        id: 'all-thoughts',
        label: 'all thoughts',
        group: 'site',
        run: () => {
          onNavigate('/thoughts');
          close();
        },
      },
      {
        id: 'home',
        label: 'go home',
        group: 'site',
        run: () => {
          onNavigate('/');
          close();
        },
      },
    ];
  }, [onNavigate, onToggleTheme, themeLabel]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.group} ${command.hint ?? ''}`.toLowerCase().includes(q),
    );
  }, [commands, query]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable]');
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) close();
        else setOpen(true);
      } else if (event.key === '/' && !typing && !dialog.current?.open) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      input.current?.focus();
    }
  }, [open]);

  useEffect(() => setIndex(0), [query]);

  const activeId = results[index] ? `${listId}-${results[index].id}` : undefined;

  return (
    <>
      <button
        type="button"
        className="d-btn d-btn-link palette-trigger"
        aria-label="Open command menu"
        title="Command menu (⌘K)"
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <kbd aria-hidden="true">⌘K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="palette"
        aria-label="Command menu"
        onClose={() => {
          setOpen(false);
          setQuery('');
          setCopied(false);
        }}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        {open && (
          <motion.div
            className="palette-panel"
            initial={{ opacity: 0, scale: 0.98, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <input
              ref={input}
              className="palette-input"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              placeholder="jump to a project, thought or link…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setIndex((i) => (results.length ? (i + 1) % results.length : 0));
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
                } else if (event.key === 'Enter') {
                  event.preventDefault();
                  results[index]?.run();
                }
              }}
            />
            <ul id={listId} role="listbox" className="palette-list" aria-label="Commands">
              {results.map((command, i) => (
                <li
                  key={command.id}
                  id={`${listId}-${command.id}`}
                  role="option"
                  aria-selected={i === index}
                  className="palette-option"
                  onPointerMove={() => setIndex(i)}
                  onClick={() => command.run()}
                >
                  <span className="palette-group">{command.group}</span>
                  <span className="palette-label">
                    {command.id === 'copy-email' && copied ? 'email copied ✓' : command.label}
                  </span>
                  {command.hint && <span className="palette-hint">{command.hint}</span>}
                </li>
              ))}
              {!results.length && <li className="palette-empty">nothing matches “{query}”</li>}
            </ul>
          </motion.div>
        )}
      </dialog>
    </>
  );
}

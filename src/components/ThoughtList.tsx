import { thoughts } from '../data';
import { SiteLink } from './SiteLink';

export function ThoughtList() {
  return (
    <>
      {thoughts.map((post) => (
        <article className="thought-entry" data-reading key={post.id} aria-labelledby={post.id}>
          <h3 id={post.id} tabIndex={-1}>
            <SiteLink className="d-link thought-title" href={`/thoughts/${post.id}`}>
              {post.title}
              <span className="thought-arrow" aria-hidden="true">
                →
              </span>
            </SiteLink>
          </h3>
          <p className="thought-summary">{post.summary}</p>
        </article>
      ))}
    </>
  );
}

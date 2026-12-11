import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from '../../shared/components';
import { useAgent } from '../lib/agent-context';
import { STATUS_LABEL } from './labels';

type Props = ComponentProps<'project_card'>;

export function ProjectCard(props: Props) {
  const { ask, busy } = useAgent();
  const [open, setOpen] = useState<number | null>(null);

  const followUp = (view: Props['views'][number]) => {
    const prompt =
      view.type === 'diagram'
        ? `Show the ${view.title} for ${props.name}.`
        : view.type === 'process'
          ? `Walk me through ${view.title.toLowerCase()} in ${props.name}.`
          : `Explain the decision to ${view.title.charAt(0).toLowerCase()}${view.title.slice(1)} in ${props.name}.`;
    ask(prompt);
  };

  return (
    <article className="gen project" aria-label={`${props.name} project`}>
      <header className="project__head">
        <div>
          <h3 className="project__name">{props.name}</h3>
          <p className="project__tagline">{props.tagline}</p>
        </div>
        <span className={`status status--${props.status}`}>
          {STATUS_LABEL[props.status]}
        </span>
      </header>

      <p className="project__status-detail">{props.statusDetail}</p>

      <div
        className={`project__body${props.media.length > 0 ? ' has-media' : ''}`}
      >
        {props.media.length > 0 && (
          <div className="project__media">
            {props.media.map((media, index) => (
              <figure key={media.url}>
                <button
                  type="button"
                  className="project__shot"
                  onClick={() => setOpen(index)}
                  aria-label={`Enlarge: ${media.alt}`}
                >
                  <img src={media.url} alt={media.alt} loading="lazy" />
                </button>
                {media.caption && <figcaption>{media.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}

        <div className="project__grid">
          {props.highlights.length > 0 && (
            <section>
              <h4>How it works</h4>
              <ul>
                {props.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </section>
          )}
          {props.demonstrates.length > 0 && (
            <section>
              <h4>What it shows about Jake</h4>
              <ul className="list--compact">
                {props.demonstrates.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </section>
          )}
          {props.limitations.length > 0 && (
            <section className="project__limits">
              <h4>Limitations</h4>
              <ul>
                {props.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {props.stack.length > 0 && (
        <ul className="chips" aria-label="Stack">
          {props.stack.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}

      <footer className="project__foot">
        <span className="muted">
          {props.ownership === 'independent'
            ? 'Independent project'
            : 'Employer project'}
          {props.maintainer ? `, maintained by ${props.maintainer}` : ''}
        </span>
        {props.views.length > 0 && (
          <div className="project__views">
            {props.views.map((view) => (
              <button
                key={`${view.type}-${view.id}`}
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => followUp(view)}
              >
                {view.title}
              </button>
            ))}
          </div>
        )}
      </footer>

      {open !== null && props.media[open] && (
        <Lightbox media={props.media[open]} onClose={() => setOpen(null)} />
      )}
    </article>
  );
}

function Lightbox({
  media,
  onClose,
}: {
  media: Props['media'][number];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
  }, []);
  return (
    <dialog
      ref={ref}
      className="lightbox"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <img src={media.url} alt={media.alt} />
      {media.caption && <p>{media.caption}</p>}
      <button
        type="button"
        className="lightbox__close"
        onClick={onClose}
        aria-label="Close"
      >
        Close
      </button>
    </dialog>
  );
}

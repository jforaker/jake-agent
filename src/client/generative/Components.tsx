import type { ComponentProps } from '../../shared/components';
import { useAgent } from '../lib/agent-context';
import { CONTEXT_LABEL, STATUS_LABEL } from './labels';

export function ProjectComparison({
  projects,
}: ComponentProps<'project_comparison'>) {
  const rows: Array<{
    label: string;
    render: (p: (typeof projects)[number]) => React.ReactNode;
  }> = [
    {
      label: 'Status',
      render: (p) => (
        <>
          <span className={`status status--${p.status}`}>
            {STATUS_LABEL[p.status]}
          </span>
          <p className="muted">{p.statusDetail}</p>
        </>
      ),
    },
    {
      label: 'Ownership',
      render: (p) =>
        p.ownership === 'independent' ? 'Independent' : 'Employer',
    },
    { label: 'Domains', render: (p) => p.domains.join(', ') },
    {
      label: 'Hard parts',
      render: (p) => (
        <ul>
          {p.highlights.slice(0, 4).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      ),
    },
    {
      label: 'Stack',
      render: (p) => (
        <ul className="chips">
          {p.stack.slice(0, 8).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      ),
    },
    {
      label: 'Limitations',
      render: (p) => (
        <ul>
          {p.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ),
    },
  ];
  return (
    <figure className="gen compare">
      <div className="compare__scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Dimension</span>
              </th>
              {projects.map((p) => (
                <th key={p.id} scope="col">
                  <span className="compare__name">{p.name}</span>
                  <span className="compare__tagline">{p.tagline}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {projects.map((p) => (
                  <td key={p.id}>{row.render(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function CapabilitySummary({
  areas,
  note,
  focus,
}: ComponentProps<'capability_summary'>) {
  const { ask, busy } = useAgent();
  const columns = (['professional', 'independent'] as const).filter(
    (c) => focus === 'all' || focus === c,
  );
  return (
    <figure className="gen capabilities">
      <div className={`capabilities__cols cols-${columns.length}`}>
        {columns.map((column) => (
          <section key={column}>
            <h3>
              {column === 'professional'
                ? 'At work'
                : 'In independent projects'}
            </h3>
            {areas
              .filter((a) => a.context === column || a.context === 'both')
              .map((area) => (
                <div key={area.area} className="capability">
                  <h4>
                    {area.area}
                    {area.context === 'both' && (
                      <span className="badge">
                        {CONTEXT_LABEL.both.toLowerCase()}
                      </span>
                    )}
                  </h4>
                  <p>{area.items.join(', ')}</p>
                  {area.evidence.length > 0 && (
                    <p className="capability__evidence">
                      Evidence:{' '}
                      {area.evidence.map((e, i) => (
                        <span key={e.id}>
                          {i > 0 && ', '}
                          <button
                            type="button"
                            className="link-button"
                            disabled={busy}
                            onClick={() => ask(`Tell me about ${e.title}.`)}
                          >
                            {e.title.split(' — ')[0]}
                          </button>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              ))}
          </section>
        ))}
      </div>
      <p className="gen__caveat">{note}</p>
    </figure>
  );
}

export function DecisionRecord(props: ComponentProps<'decision_record'>) {
  return (
    <figure className="gen decision">
      <figcaption className="gen__head">
        <span className="gen__kicker">Decision in {props.projectName}</span>
        <h3>{props.title}</h3>
      </figcaption>
      <dl>
        <dt>Context</dt>
        <dd>{props.context}</dd>
        <dt>Decision</dt>
        <dd className="decision__choice">{props.decision}</dd>
        <dt>Why</dt>
        <dd>
          <ul>
            {props.rationale.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </dd>
        {props.alternatives.length > 0 && (
          <>
            <dt>Alternatives</dt>
            <dd>
              <ul className="decision__alts">
                {props.alternatives.map((a) => (
                  <li key={a.option}>
                    <strong>{a.option}</strong> {a.tradeoff}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {props.consequences.length > 0 && (
          <>
            <dt>Consequences</dt>
            <dd>
              <ul>
                {props.consequences.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
    </figure>
  );
}

const ACTOR_LABEL = {
  automation: 'automated',
  model: 'model',
  human: 'human',
  data: 'data',
} as const;

export function ProcessBreakdown(props: ComponentProps<'process_breakdown'>) {
  return (
    <figure className="gen process">
      <figcaption className="gen__head">
        <span className="gen__kicker">{props.projectName}</span>
        <h3>{props.title}</h3>
        {props.description && <p>{props.description}</p>}
      </figcaption>
      <ol className="process__steps">
        {props.steps.map((step, i) => (
          <li key={`${i}-${step.label}`} className={`actor-${step.actor}`}>
            <span className="process__index" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <div className="process__label">
                {step.label}{' '}
                <span className={`badge badge--actor-${step.actor}`}>
                  {ACTOR_LABEL[step.actor]}
                </span>
              </div>
              <p>{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      {props.notes.length > 0 && (
        <ul className="gen__caveat">
          {props.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}

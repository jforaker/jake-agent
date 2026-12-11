import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps } from '../../shared/components';
import { layoutDiagram, wrapLabel } from './diagram-layout';

type Props = ComponentProps<'architecture_diagram'>;
type Node = Props['nodes'][number];

const NODE_W = 128;
const NODE_H = 46;
const GAP_Y = 18;
const PAD = 16;
const BAND_LABEL = 26;

interface Placed extends Node {
  x: number;
  y: number;
}

function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(860);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry?.contentRect.width ?? 860),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function ArchitectureDiagram(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const available = useWidth(containerRef);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const layout = useMemo(() => {
    const { layers, layerOf } = layoutDiagram(
      props.nodes,
      props.edges,
      props.groups.map((g) => g.id),
    );
    const byId = new Map(props.nodes.map((n) => [n.id, n]));
    const tallest = Math.max(...layers.map((l) => l.length));
    const labelled = props.edges.some((e) => e.label);

    // Left-to-right reads best, but only if it fits without shrinking text much. Otherwise go top-to-bottom.
    const gapH = labelled ? 84 : 48;
    const horizontalWidth = PAD * 2 + layers.length * (NODE_W + gapH) - gapH;
    const vertical = horizontalWidth * 0.85 > available;
    const gapAlong = vertical ? 56 : gapH;
    const across0 = vertical ? 0 : BAND_LABEL;

    const placed = new Map<string, Placed>();
    layers.forEach((layer, li) => {
      const offset =
        ((tallest - layer.length) *
          (vertical ? NODE_W + GAP_Y : NODE_H + GAP_Y)) /
        2;
      layer.forEach((id, oi) => {
        const node = byId.get(id)!;
        const along =
          PAD + li * (vertical ? NODE_H + gapAlong : NODE_W + gapAlong);
        const across =
          PAD +
          across0 +
          offset +
          oi * (vertical ? NODE_W + GAP_Y : NODE_H + GAP_Y);
        placed.set(id, {
          ...node,
          x: vertical ? across : along,
          y: vertical ? along + BAND_LABEL / 2 : across,
        });
      });
    });

    const width = vertical
      ? PAD * 2 + tallest * (NODE_W + GAP_Y) - GAP_Y
      : horizontalWidth;
    const height = vertical
      ? PAD * 2 +
        BAND_LABEL / 2 +
        layers.length * (NODE_H + gapAlong) -
        gapAlong
      : PAD * 2 + BAND_LABEL + tallest * (NODE_H + GAP_Y) - GAP_Y;

    // A band per group across the layers its nodes occupy.
    const step = vertical ? NODE_H + gapAlong : NODE_W + gapAlong;
    const bands = props.groups.flatMap((group) => {
      const used = props.nodes
        .filter((n) => n.group === group.id)
        .map((n) => layerOf.get(n.id)!);
      if (used.length === 0) return [];
      const start = Math.min(...used);
      const end = Math.max(...used);
      const from =
        PAD +
        start * step -
        gapAlong / 2 +
        4 +
        (vertical ? BAND_LABEL / 2 - 10 : 0);
      const size =
        (end - start) * step + (vertical ? NODE_H + 10 : NODE_W) + gapAlong - 8;
      return [{ ...group, from, size }];
    });

    return { placed, width, height, bands, vertical };
  }, [props.nodes, props.edges, props.groups, available]);

  const vertical = layout.vertical;
  const split = vertical && available - layout.width >= 240;

  const focus = hovered ?? selected;
  const connected = useMemo(() => {
    if (!focus) return null;
    const set = new Set([focus]);
    for (const e of props.edges) {
      if (e.from === focus) set.add(e.to);
      if (e.to === focus) set.add(e.from);
    }
    return set;
  }, [focus, props.edges]);

  const selectedNode = selected
    ? props.nodes.find((n) => n.id === selected)
    : undefined;
  const groupLabel = (id: string) =>
    props.groups.find((g) => g.id === id)?.label ?? id;

  return (
    <figure className="gen diagram" aria-label={`${props.title} diagram`}>
      <figcaption className="gen__head">
        <h3>{props.title}</h3>
        {props.description && <p>{props.description}</p>}
      </figcaption>

      <div
        className={`diagram__body${split ? ' is-split' : ''}`}
        ref={containerRef}
      >
        <div
          className="diagram__canvas"
          style={split ? { width: layout.width } : undefined}
        >
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            width="100%"
            style={{ maxWidth: layout.width }}
            role="group"
            aria-label="Architecture nodes. Use Tab to move between nodes and Enter to see details."
          >
            <defs>
              <marker
                id={`arrow-${props.projectId}`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L8,4 L0,8 z" className="diagram__arrow" />
              </marker>
            </defs>

            {layout.bands.map((band) =>
              vertical ? (
                <g key={band.id} className="diagram__band">
                  <rect
                    x={4}
                    y={band.from}
                    width={layout.width - 8}
                    height={band.size}
                    rx={6}
                  />
                  <text x={12} y={band.from + 14}>
                    {band.label}
                  </text>
                </g>
              ) : (
                <g key={band.id} className="diagram__band">
                  <rect
                    x={band.from}
                    y={4}
                    width={band.size}
                    height={layout.height - 8}
                    rx={6}
                  />
                  <text x={band.from + 10} y={22}>
                    {band.label}
                  </text>
                </g>
              ),
            )}

            {props.edges.map((edge) => {
              const a = layout.placed.get(edge.from);
              const b = layout.placed.get(edge.to);
              if (!a || !b) return null;
              const [x1, y1, x2, y2] = vertical
                ? [a.x + NODE_W / 2, a.y + NODE_H, b.x + NODE_W / 2, b.y]
                : [a.x + NODE_W, a.y + NODE_H / 2, b.x, b.y + NODE_H / 2];
              const bend = vertical ? (y2 - y1) / 2 : (x2 - x1) / 2;
              const d = vertical
                ? `M${x1},${y1} C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2 - 2}`
                : `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2 - 2},${y2}`;
              const active = focus
                ? edge.from === focus || edge.to === focus
                : false;
              const dim = focus && !active;
              return (
                <g
                  key={`${edge.from}-${edge.to}`}
                  className={`diagram__edge${active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`}
                >
                  <path d={d} markerEnd={`url(#arrow-${props.projectId})`} />
                  {edge.label &&
                    (vertical ? (
                      <text
                        x={(x1 + x2) / 2 + 7}
                        y={(y1 + y2) / 2 + 3}
                        textAnchor="start"
                      >
                        {edge.label}
                      </text>
                    ) : (
                      <text
                        x={(x1 + x2) / 2}
                        y={(y1 + y2) / 2 - 6}
                        textAnchor="middle"
                      >
                        {edge.label}
                      </text>
                    ))}
                </g>
              );
            })}

            {[...layout.placed.values()].map((node) => {
              const lines = wrapLabel(node.label);
              const dim = connected && !connected.has(node.id);
              return (
                <g
                  key={node.id}
                  className={`diagram__node kind-${node.kind}${selected === node.id ? ' is-selected' : ''}${dim ? ' is-dim' : ''}`}
                  transform={`translate(${node.x},${node.y})`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={selected === node.id}
                  aria-label={`${node.label}: ${node.detail}`}
                  onMouseEnter={() => setHovered(node.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(node.id)}
                  onBlur={() => setHovered(null)}
                  onClick={() =>
                    setSelected((s) => (s === node.id ? null : node.id))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected((s) => (s === node.id ? null : node.id));
                    }
                  }}
                >
                  <rect width={NODE_W} height={NODE_H} rx={4} />
                  <text
                    x={NODE_W / 2}
                    y={NODE_H / 2 - (lines.length - 1) * 7 + 4}
                    textAnchor="middle"
                  >
                    {lines.map((line, i) => (
                      <tspan key={i} x={NODE_W / 2} dy={i === 0 ? 0 : 14}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="diagram__detail" aria-live="polite">
          {selectedNode ? (
            <>
              <span className="diagram__detail-group">
                {groupLabel(selectedNode.group)}
              </span>
              <strong>{selectedNode.label}</strong>
              <p>{selectedNode.detail}</p>
            </>
          ) : (
            <p className="muted">Select a node to see what it does.</p>
          )}
        </div>
      </div>
      {props.caveat && <p className="gen__caveat">{props.caveat}</p>}
    </figure>
  );
}

/**
 * Layered layout for small DAGs (≤ 24 nodes). Longest-path layering, sources
 * pulled next to their first consumer, then one barycentre pass to reduce
 * crossings. Pure and deterministic so it can be unit tested.
 */

export interface LayoutNode {
  id: string;
  group: string;
}

export interface LayoutEdge {
  from: string;
  to: string;
}

export interface Layout {
  layers: string[][];
  layerOf: Map<string, number>;
}

export function layoutDiagram(
  nodes: LayoutNode[],
  edges: LayoutEdge[],
  groupOrder: string[],
): Layout {
  const ids = nodes.map((n) => n.id);
  const preds = new Map(ids.map((id) => [id, [] as string[]]));
  const succs = new Map(ids.map((id) => [id, [] as string[]]));
  for (const edge of edges) {
    if (!preds.has(edge.to) || !succs.has(edge.from) || edge.from === edge.to)
      continue;
    preds.get(edge.to)!.push(edge.from);
    succs.get(edge.from)!.push(edge.to);
  }

  // Longest path from any source. Bounded iterations make cycles harmless.
  const layerOf = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const edge of edges) {
      const from = layerOf.get(edge.from);
      const to = layerOf.get(edge.to);
      if (from === undefined || to === undefined || edge.from === edge.to)
        continue;
      if (to < from + 1) {
        layerOf.set(edge.to, from + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Pull pure sources (e.g. config stores) right, next to their earliest consumer.
  for (const id of ids) {
    const outs = succs.get(id)!;
    if (preds.get(id)!.length === 0 && outs.length > 0) {
      const earliest = Math.min(...outs.map((s) => layerOf.get(s)!));
      layerOf.set(id, Math.max(0, earliest - 1));
    }
  }

  const depth = Math.max(0, ...layerOf.values()) + 1;
  const groupRank = new Map(groupOrder.map((g, i) => [g, i]));
  const nodeIndex = new Map(ids.map((id, i) => [id, i]));
  const groupOf = new Map(nodes.map((n) => [n.id, n.group]));

  const layers: string[][] = Array.from({ length: depth }, () => []);
  for (const id of ids) layers[layerOf.get(id)!]!.push(id);
  for (const layer of layers) {
    layer.sort(
      (a, b) =>
        (groupRank.get(groupOf.get(a)!) ?? 0) -
          (groupRank.get(groupOf.get(b)!) ?? 0) ||
        nodeIndex.get(a)! - nodeIndex.get(b)!,
    );
  }

  // Barycentre: order each layer by the mean position of its predecessors.
  for (let i = 1; i < layers.length; i++) {
    const previous = new Map(layers[i - 1]!.map((id, index) => [id, index]));
    const weight = (id: string) => {
      const positions = preds
        .get(id)!
        .map((p) => previous.get(p))
        .filter((p): p is number => p !== undefined);
      return positions.length
        ? positions.reduce((a, b) => a + b, 0) / positions.length
        : Number.POSITIVE_INFINITY;
    };
    layers[i] = [...layers[i]!].sort((a, b) => {
      const wa = weight(a);
      const wb = weight(b);
      return wa === wb ? 0 : wa - wb;
    });
  }

  return { layers, layerOf };
}

/** Splits a label into at most `maxLines` lines of roughly `width` characters. */
export function wrapLabel(label: string, width = 16, maxLines = 2): string[] {
  const words = label.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) current = word;
    else if ((current + ' ' + word).length <= width) current += ` ${word}`;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
  return kept;
}

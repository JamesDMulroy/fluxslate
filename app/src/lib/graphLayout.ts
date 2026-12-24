/**
 * Graph Layout Engine
 *
 * Force-directed layout algorithm for the document graph view.
 * Handles node positioning, collision avoidance, clustering,
 * zoom/pan state, and mini-map generation.
 */

// ── Types ──

export interface LayoutNode {
  id: string;
  label: string;
  type: "note" | "doc" | "code" | "wiki" | "database";
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;  // Fixed x (when dragging)
  fy: number | null;  // Fixed y (when dragging)
  radius: number;
  degree: number;
  clusterId: number;
  /** Tags for filtering */
  tags: string[];
  /** Creation date ISO */
  created: string;
  /** Folder path if any */
  folder: string;
}

export interface LayoutEdge {
  source: string;
  target: string;
  type: "wikilink" | "reference" | "tag";
  strength: number;
}

export interface LayoutGraph {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
}

export interface ViewportState {
  x: number;
  y: number;
  scale: number;
}

export interface LayoutConfig {
  width: number;
  height: number;
  /** Repulsion force between nodes */
  repulsion: number;
  /** Attraction force along edges */
  attraction: number;
  /** Force pulling nodes toward center */
  centering: number;
  /** Velocity damping per iteration */
  damping: number;
  /** Minimum node radius */
  minRadius: number;
  /** Maximum node radius */
  maxRadius: number;
  /** Iterations per layout step */
  iterations: number;
}

export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
  width: 1200,
  height: 800,
  repulsion: 6000,
  attraction: 0.008,
  centering: 0.008,
  damping: 0.82,
  minRadius: 6,
  maxRadius: 24,
  iterations: 100,
};

// ── Layout Engine ──

/**
 * Create initial layout nodes from document data.
 */
export function createLayoutNodes(
  documents: Array<{
    id: string;
    title: string;
    type: string;
    tags?: string[];
    created?: string;
    folder?: string;
  }>,
  edges: LayoutEdge[],
  config: LayoutConfig = DEFAULT_LAYOUT_CONFIG,
): LayoutNode[] {
  // Calculate degree for each node
  const degreeMap = new Map<string, number>();
  for (const edge of edges) {
    degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
    degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
  }

  return documents.map((doc) => {
    const degree = degreeMap.get(doc.id) ?? 0;
    const radius = Math.min(
      config.maxRadius,
      config.minRadius + degree * 2
    );
    const docType = doc.type as LayoutNode["type"];
    const validType = ["note", "doc", "code", "wiki", "database"].includes(docType) ? docType : "note";

    return {
      id: doc.id,
      label: doc.title,
      type: validType,
      x: config.width / 2 + (Math.random() - 0.5) * config.width * 0.6,
      y: config.height / 2 + (Math.random() - 0.5) * config.height * 0.6,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      radius,
      degree,
      clusterId: -1,
      tags: doc.tags ?? [],
      created: doc.created ?? "",
      folder: doc.folder ?? "",
    };
  });
}

/**
 * Run force-directed layout simulation.
 * Mutates node positions in place for performance.
 */
export function simulateLayout(
  graph: LayoutGraph,
  config: LayoutConfig = DEFAULT_LAYOUT_CONFIG,
): void {
  const { nodes, edges } = graph;
  if (nodes.length === 0) return;

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const { repulsion, attraction, centering, damping, width, height, iterations } = config;
  const cx = width / 2;
  const cy = height / 2;

  for (let iter = 0; iter < iterations; iter++) {
    // Reset velocities
    for (const node of nodes) {
      if (node.fx !== null) {
        node.x = node.fx;
        node.vx = 0;
      }
      if (node.fy !== null) {
        node.y = node.fy;
        node.vy = 0;
      }
      if (node.fx !== null && node.fy !== null) continue;
      node.vx = 0;
      node.vy = 0;
    }

    // Repulsion between all pairs (Barnes-Hut would be better for large graphs)
    for (let i = 0; i < nodes.length; i++) {
      const n1 = nodes[i];
      if (n1.fx !== null && n1.fy !== null) continue;
      for (let j = i + 1; j < nodes.length; j++) {
        const n2 = nodes[j];
        const dx = n2.x - n1.x;
        const dy = n2.y - n1.y;
        const distSq = dx * dx + dy * dy + 1;
        const dist = Math.sqrt(distSq);
        const force = repulsion / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        if (n1.fx === null) n1.vx -= fx;
        if (n1.fy === null) n1.vy -= fy;
        if (n2.fx === null) n2.vx += fx;
        if (n2.fy === null) n2.vy += fy;
      }
    }

    // Attraction along edges
    for (const edge of edges) {
      const source = nodeMap.get(edge.source);
      const target = nodeMap.get(edge.target);
      if (!source || !target) continue;

      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const dist = Math.sqrt(dx * dx + dy * dy) + 1;
      const force = attraction * dist * edge.strength;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;

      if (source.fx === null) source.vx += fx;
      if (source.fy === null) source.vy += fy;
      if (target.fx === null) target.vx -= fx;
      if (target.fy === null) target.vy -= fy;
    }

    // Centering force
    for (const node of nodes) {
      if (node.fx !== null && node.fy !== null) continue;
      const dx = cx - node.x;
      const dy = cy - node.y;
      if (node.fx === null) node.vx += dx * centering;
      if (node.fy === null) node.vy += dy * centering;
    }

    // Apply velocities
    for (const node of nodes) {
      if (node.fx !== null && node.fy !== null) continue;
      if (node.fx === null) node.x += node.vx * damping;
      if (node.fy === null) node.y += node.vy * damping;
    }
  }
}

/**
 * Find connected components and assign cluster IDs.
 */
export function assignClusters(graph: LayoutGraph): void {
  const { nodes, edges } = graph;
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Build adjacency
  const adj = new Map<string, Set<string>>();
  for (const node of nodes) adj.set(node.id, new Set());
  for (const edge of edges) {
    adj.get(edge.source)?.add(edge.target);
    adj.get(edge.target)?.add(edge.source);
  }

  const visited = new Set<string>();
  let clusterId = 0;

  for (const node of nodes) {
    if (visited.has(node.id)) continue;

    // BFS
    const queue = [node.id];
    visited.add(node.id);
    while (queue.length > 0) {
      const current = queue.shift()!;
      const n = nodeMap.get(current);
      if (n) n.clusterId = clusterId;

      const neighbors = adj.get(current);
      if (neighbors) {
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
    }
    clusterId++;
  }
}

/**
 * Filter graph by criteria (folder, tag, date range).
 */
export function filterGraph(
  graph: LayoutGraph,
  filter: {
    folder?: string;
    tag?: string;
    dateFrom?: string;
    dateTo?: string;
  },
): LayoutGraph {
  let filteredNodes = graph.nodes;

  if (filter.folder) {
    const f = filter.folder.toLowerCase();
    filteredNodes = filteredNodes.filter(n => n.folder.toLowerCase().includes(f));
  }

  if (filter.tag) {
    const t = filter.tag.toLowerCase();
    filteredNodes = filteredNodes.filter(n => n.tags.some(tag => tag.toLowerCase() === t));
  }

  if (filter.dateFrom) {
    filteredNodes = filteredNodes.filter(n => n.created >= filter.dateFrom!);
  }

  if (filter.dateTo) {
    filteredNodes = filteredNodes.filter(n => n.created <= filter.dateTo!);
  }

  const nodeIds = new Set(filteredNodes.map(n => n.id));
  const filteredEdges = graph.edges.filter(
    e => nodeIds.has(e.source) && nodeIds.has(e.target),
  );

  return { nodes: filteredNodes, edges: filteredEdges };
}

/**
 * Generate mini-map data: scaled-down representation of the full graph.
 */
export function generateMiniMap(
  nodes: LayoutNode[],
  viewport: ViewportState,
  miniMapSize: { width: number; height: number },
  graphSize: { width: number; height: number },
): {
  nodePositions: Array<{ x: number; y: number; radius: number }>;
  viewRect: { x: number; y: number; width: number; height: number };
} {
  if (nodes.length === 0) {
    return {
      nodePositions: [],
      viewRect: { x: 0, y: 0, width: miniMapSize.width, height: miniMapSize.height },
    };
  }

  const scaleX = miniMapSize.width / graphSize.width;
  const scaleY = miniMapSize.height / graphSize.height;
  const scale = Math.min(scaleX, scaleY);

  const nodePositions = nodes.map(n => ({
    x: n.x * scale,
    y: n.y * scale,
    radius: Math.max(2, n.radius * scale),
  }));

  const viewRect = {
    x: -viewport.x * scale / viewport.scale,
    y: -viewport.y * scale / viewport.scale,
    width: graphSize.width * scale / viewport.scale,
    height: graphSize.height * scale / viewport.scale,
  };

  return { nodePositions, viewRect };
}

/**
 * Viewport helpers
 */
export function clampViewport(
  vp: ViewportState,
  _graphWidth?: number,
  _graphHeight?: number,
): ViewportState {
  void _graphWidth;
  void _graphHeight;
  const minScale = 0.1;
  const maxScale = 4;
  const scale = Math.max(minScale, Math.min(maxScale, vp.scale));
  return { x: vp.x, y: vp.y, scale };
}

export function screenToGraph(
  screenX: number,
  screenY: number,
  viewport: ViewportState,
): { x: number; y: number } {
  return {
    x: (screenX - viewport.x) / viewport.scale,
    y: (screenY - viewport.y) / viewport.scale,
  };
}

export function graphToScreen(
  graphX: number,
  graphY: number,
  viewport: ViewportState,
): { x: number; y: number } {
  return {
    x: graphX * viewport.scale + viewport.x,
    y: graphY * viewport.scale + viewport.y,
  };
}

// ── Cluster Colors ──

const CLUSTER_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
  "#ef4444", "#f97316", "#eab308", "#22c55e",
  "#14b8a6", "#06b6d4", "#3b82f6", "#a855f7",
];

export function getClusterColor(clusterId: number): string {
  return CLUSTER_COLORS[clusterId % CLUSTER_COLORS.length];
}

// ── Node Type Colors ──

const TYPE_COLORS: Record<string, string> = {
  note: "#6366f1",
  doc: "#3b82f6",
  code: "#22c55e",
  wiki: "#f97316",
  database: "#8b5cf6",
};

export function getNodeTypeColor(type: string): string {
  return TYPE_COLORS[type] ?? "#6366f1";
}

/**
 * Graph View Module
 * Interactive graph visualization for document connections
 */

export interface GraphNode {
  id: string;
  label: string;
  /** Document type */
  type: 'note' | 'doc' | 'code';
  /** Number of connections */
  degree: number;
  /** Position after layout */
  x: number;
  y: number;
  /** Velocity for force simulation */
  vx: number;
  vy: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  /** Type of link */
  type: 'wikilink' | 'reference' | 'tag';
  label?: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/**
 * Parse documents and build graph from wikilinks, tags, and references
 */
export function buildGraph(documents: { id: string; title: string; content: string; type: string }[]): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeMap = new Map<string, GraphNode>();

  // Create nodes for all documents
  for (const doc of documents) {
    const node: GraphNode = {
      id: doc.id,
      label: doc.title,
      type: (doc.type === 'note' || doc.type === 'doc' || doc.type === 'code') ? doc.type : 'note',
      degree: 0,
      x: Math.random() * 800,
      y: Math.random() * 600,
      vx: 0,
      vy: 0,
    };
    nodes.push(node);
    nodeMap.set(doc.id, node);
  }

  // Parse content for connections
  for (const doc of documents) {
    // Parse wikilinks: [[Page Name]] or [[page-id]]
    const wikilinkRegex = /\[\[([^\]]+)\]\]/g;
    let match;
    while ((match = wikilinkRegex.exec(doc.content)) !== null) {
      const targetName = match[1].trim();

      // Find target by title or ID
      const target = documents.find(d =>
        d.title.toLowerCase() === targetName.toLowerCase() ||
        d.id === targetName
      );

      if (target && target.id !== doc.id) {
        edges.push({
          source: doc.id,
          target: target.id,
          type: 'wikilink',
          label: targetName,
        });
      }
    }

    // Parse tags: #tagname or #tag-name
    const tagRegex = /#([\w-]+)/g;
    const tags = new Set<string>();
    while ((match = tagRegex.exec(doc.content)) !== null) {
      tags.add(match[1]);
    }

    // Create edges to other docs with same tags
    for (const tag of tags) {
      for (const other of documents) {
        if (other.id === doc.id) continue;
        const otherTagRegex = new RegExp(`#${tag}\\b`);
        if (otherTagRegex.test(other.content)) {
          // Avoid duplicate edges
          const existingEdge = edges.find(e =>
            (e.source === doc.id && e.target === other.id && e.type === 'tag' && e.label === tag) ||
            (e.source === other.id && e.target === doc.id && e.type === 'tag' && e.label === tag)
          );
          if (!existingEdge) {
            edges.push({
              source: doc.id,
              target: other.id,
              type: 'tag',
              label: tag,
            });
          }
        }
      }
    }

    // Parse explicit references (e.g., mentions of other doc titles)
    for (const other of documents) {
      if (other.id === doc.id) continue;
      // Case-insensitive search for title mentions
      const titleRegex = new RegExp(`\\b${other.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (titleRegex.test(doc.content)) {
        // Only add if not already connected by wikilink
        const hasWikilink = edges.some(e =>
          e.source === doc.id && e.target === other.id && e.type === 'wikilink'
        );
        if (!hasWikilink) {
          edges.push({
            source: doc.id,
            target: other.id,
            type: 'reference',
          });
        }
      }
    }
  }

  // Calculate degrees
  for (const edge of edges) {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);
    if (sourceNode) sourceNode.degree++;
    if (targetNode) targetNode.degree++;
  }

  return { nodes, edges };
}

/**
 * Run force-directed layout simulation
 */
export function runForceLayout(
  graph: GraphData,
  iterations: number,
  width: number,
  height: number
): GraphData {
  const nodes = graph.nodes.map(n => ({ ...n }));
  const edges = graph.edges.map(e => ({ ...e }));

  // Force constants
  const repulsionStrength = 5000;
  const attractionStrength = 0.01;
  const centeringStrength = 0.01;
  const damping = 0.85;

  for (let iter = 0; iter < iterations; iter++) {
    // Reset forces
    for (const node of nodes) {
      node.vx = 0;
      node.vy = 0;
    }

    // Repulsion between all nodes
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const n1 = nodes[i];
        const n2 = nodes[j];
        const dx = n2.x - n1.x;
        const dy = n2.y - n1.y;
        const distSq = dx * dx + dy * dy + 0.01; // Avoid division by zero
        const dist = Math.sqrt(distSq);
        const force = repulsionStrength / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        n1.vx -= fx;
        n1.vy -= fy;
        n2.vx += fx;
        n2.vy += fy;
      }
    }

    // Attraction along edges
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    for (const edge of edges) {
      const source = nodeMap.get(edge.source);
      const target = nodeMap.get(edge.target);
      if (!source || !target) continue;

      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const dist = Math.sqrt(dx * dx + dy * dy) + 0.01;
      const force = attractionStrength * dist;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      source.vx += fx;
      source.vy += fy;
      target.vx -= fx;
      target.vy -= fy;
    }

    // Centering force
    const centerX = width / 2;
    const centerY = height / 2;
    for (const node of nodes) {
      const dx = centerX - node.x;
      const dy = centerY - node.y;
      node.vx += dx * centeringStrength;
      node.vy += dy * centeringStrength;
    }

    // Apply velocities with damping
    for (const node of nodes) {
      node.x += node.vx * damping;
      node.y += node.vy * damping;
    }
  }

  return { nodes, edges };
}

/**
 * Get subgraph of neighbors within N hops
 */
export function getNeighbors(graph: GraphData, nodeId: string, depth: number = 1): GraphData {
  const visited = new Set<string>();
  const queue: Array<{ id: string; level: number }> = [{ id: nodeId, level: 0 }];
  visited.add(nodeId);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.level >= depth) continue;

    // Find adjacent nodes
    for (const edge of graph.edges) {
      let neighborId: string | null = null;
      if (edge.source === current.id) {
        neighborId = edge.target;
      } else if (edge.target === current.id) {
        neighborId = edge.source;
      }

      if (neighborId && !visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push({ id: neighborId, level: current.level + 1 });
      }
    }
  }

  // Filter nodes and edges
  const nodes = graph.nodes.filter(n => visited.has(n.id));
  const edges = graph.edges.filter(e => visited.has(e.source) && visited.has(e.target));

  return { nodes, edges };
}

/**
 * Find connected components (clusters) using DFS
 */
export function findClusters(graph: GraphData): GraphNode[][] {
  const visited = new Set<string>();
  const clusters: GraphNode[][] = [];
  const nodeMap = new Map(graph.nodes.map(n => [n.id, n]));

  // Build adjacency list
  const adjacency = new Map<string, Set<string>>();
  for (const node of graph.nodes) {
    adjacency.set(node.id, new Set());
  }
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.add(edge.target);
    adjacency.get(edge.target)?.add(edge.source);
  }

  // DFS to find components
  const dfs = (nodeId: string, cluster: GraphNode[]) => {
    visited.add(nodeId);
    const node = nodeMap.get(nodeId);
    if (node) cluster.push(node);

    const neighbors = adjacency.get(nodeId) || new Set();
    for (const neighborId of neighbors) {
      if (!visited.has(neighborId)) {
        dfs(neighborId, cluster);
      }
    }
  };

  for (const node of graph.nodes) {
    if (!visited.has(node.id)) {
      const cluster: GraphNode[] = [];
      dfs(node.id, cluster);
      clusters.push(cluster);
    }
  }

  return clusters;
}

/**
 * Find nodes with no connections (degree 0)
 */
export function findOrphanNodes(graph: GraphData): GraphNode[] {
  return graph.nodes.filter(n => n.degree === 0);
}

/**
 * Calculate graph statistics
 */
export function getGraphStats(graph: GraphData): {
  nodes: number;
  edges: number;
  clusters: number;
  orphans: number;
  avgDegree: number;
  density: number;
} {
  const nodes = graph.nodes.length;
  const edges = graph.edges.length;
  const clusters = findClusters(graph).length;
  const orphans = findOrphanNodes(graph).length;
  const totalDegree = graph.nodes.reduce((sum, n) => sum + n.degree, 0);
  const avgDegree = nodes > 0 ? totalDegree / nodes : 0;

  // Density: actual edges / possible edges (for undirected graph)
  const maxEdges = nodes * (nodes - 1) / 2;
  const density = maxEdges > 0 ? edges / maxEdges : 0;

  return {
    nodes,
    edges,
    clusters,
    orphans,
    avgDegree,
    density,
  };
}

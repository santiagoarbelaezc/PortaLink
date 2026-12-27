/**
 * Utilidades puras del bloque "Arquitectura" (pizarra vectorial ligera) para dash-library.
 * Sin dependencias de Angular para máxima portabilidad y pruebas rápidas en Node.
 *
 * Formato de persistencia dentro del Markdown cifrado del apunte:
 *
 *   :::architecture
 *   {"v":1,"title":"...","viewport":{...},"nodes":[...],"edges":[...]}
 *   :::
 */

export type ArchNodeKind =
  | 'group'
  | 'vpc'
  | 'cluster'
  | 'user'
  | 'client'
  | 'mobile'
  | 'gateway'
  | 'loadbalancer'
  | 'service'
  | 'worker'
  | 'lambda'
  | 'auth'
  | 'database'
  | 'cache'
  | 'storage'
  | 'queue'
  | 'cloud'
  | 'ai'
  | 'note';

export type ArchPort = 'auto' | 'top' | 'right' | 'bottom' | 'left';
export type ArchEdgeStyle = 'solid' | 'dashed' | 'dotted';
export type ArchArrowType = 'arrow' | 'both' | 'none';
export type ArchTone = 'neutral' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose';

export interface ArchNode {
  id: string;
  kind: ArchNodeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sublabel?: string;
  tone?: ArchTone;
}

export interface ArchEdge {
  id: string;
  from: string;
  to: string;
  fromPort?: ArchPort;
  toPort?: ArchPort;
  label?: string;
  style?: ArchEdgeStyle;
  arrow?: ArchArrowType;
}

export interface ArchViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface ArchitectureDiagram {
  v: 1;
  title: string;
  viewport: ArchViewport;
  nodes: ArchNode[];
  edges: ArchEdge[];
}

export interface ArchPoint {
  x: number;
  y: number;
}

export interface ArchEdgeGeometry {
  path: string;
  labelX: number;
  labelY: number;
  start: ArchPoint;
  end: ArchPoint;
  startPort: Exclude<ArchPort, 'auto'>;
  endPort: Exclude<ArchPort, 'auto'>;
}

const ARCH_FENCE_START = ':::architecture';
const ARCH_FENCE_END = ':::';

const VALID_KINDS: ReadonlySet<ArchNodeKind> = new Set([
  'group',
  'vpc',
  'cluster',
  'user',
  'client',
  'mobile',
  'gateway',
  'loadbalancer',
  'service',
  'worker',
  'lambda',
  'auth',
  'database',
  'cache',
  'storage',
  'queue',
  'cloud',
  'ai',
  'note'
]);

const CONTAINER_KINDS: ReadonlySet<ArchNodeKind> = new Set(['group', 'vpc', 'cluster']);

export function isContainerKind(kind: ArchNodeKind): boolean {
  return CONTAINER_KINDS.has(kind);
}

const VALID_PORTS: ReadonlySet<ArchPort> = new Set(['auto', 'top', 'right', 'bottom', 'left']);
const VALID_STYLES: ReadonlySet<ArchEdgeStyle> = new Set(['solid', 'dashed', 'dotted']);
const VALID_ARROWS: ReadonlySet<ArchArrowType> = new Set(['arrow', 'both', 'none']);
const VALID_TONES: ReadonlySet<ArchTone> = new Set(['neutral', 'blue', 'emerald', 'amber', 'violet', 'rose']);

export const ARCH_GRID_SIZE = 16;

export const ARCH_NODE_DEFAULTS: Record<ArchNodeKind, { w: number; h: number; label: string; sublabel: string; tone: ArchTone }> = {
  group: { w: 320, h: 208, label: 'Contenedor / Módulo', sublabel: 'Capa lógica', tone: 'neutral' },
  vpc: { w: 368, h: 240, label: 'VPC / Red Privada', sublabel: 'Subred segura', tone: 'blue' },
  cluster: { w: 336, h: 224, label: 'Cluster / K8s', sublabel: 'Nodos & Pods', tone: 'violet' },
  user: { w: 144, h: 64, label: 'Usuario / Actor', sublabel: 'Persona / Rol', tone: 'neutral' },
  client: { w: 160, h: 72, label: 'Cliente Web', sublabel: 'Angular / SPA', tone: 'neutral' },
  mobile: { w: 128, h: 80, label: 'App Móvil', sublabel: 'iOS / Android', tone: 'neutral' },
  gateway: { w: 176, h: 68, label: 'API Gateway', sublabel: 'Routing · Auth', tone: 'violet' },
  loadbalancer: { w: 176, h: 68, label: 'Load Balancer', sublabel: 'Nginx / ALB', tone: 'blue' },
  service: { w: 176, h: 72, label: 'Servicio API', sublabel: 'Laravel / Node', tone: 'neutral' },
  worker: { w: 168, h: 68, label: 'Worker / Cron', sublabel: 'Jobs Async', tone: 'amber' },
  lambda: { w: 168, h: 68, label: 'Serverless Fn', sublabel: 'Lambda / Edge', tone: 'amber' },
  auth: { w: 160, h: 72, label: 'Auth / IAM', sublabel: 'Sanctum / OAuth', tone: 'rose' },
  database: { w: 144, h: 80, label: 'Base de Datos', sublabel: 'MySQL / Postgres', tone: 'blue' },
  cache: { w: 144, h: 68, label: 'Caché', sublabel: 'Redis / CDN', tone: 'rose' },
  storage: { w: 160, h: 72, label: 'Storage / Bucket', sublabel: 'S3 / Archivos', tone: 'emerald' },
  queue: { w: 168, h: 64, label: 'Cola / Broker', sublabel: 'Kafka / Queue', tone: 'amber' },
  cloud: { w: 168, h: 72, label: 'Servicio Cloud', sublabel: 'API Externa', tone: 'emerald' },
  ai: { w: 176, h: 72, label: 'Modelo IA / LLM', sublabel: 'Groq / Gemini', tone: 'violet' },
  note: { w: 176, h: 64, label: 'Nota técnica', sublabel: 'Detalle clave', tone: 'amber' }
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function snapToGrid(value: number, grid = ARCH_GRID_SIZE): number {
  return Math.round(value / grid) * grid;
}

export function createDefaultArchitectureDiagram(title = 'Arquitectura de Software'): ArchitectureDiagram {
  return {
    v: 1,
    title,
    viewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'n-client', kind: 'client', x: 48, y: 128, w: 160, h: 72, label: 'Cliente Web', sublabel: 'SPA / Móvil', tone: 'neutral' },
      { id: 'n-gw', kind: 'gateway', x: 272, y: 128, w: 176, h: 72, label: 'API Gateway', sublabel: 'HTTPS · Auth', tone: 'violet' },
      { id: 'n-api', kind: 'service', x: 512, y: 128, w: 176, h: 72, label: 'Core Service', sublabel: 'REST API', tone: 'neutral' },
      { id: 'n-db', kind: 'database', x: 752, y: 124, w: 144, h: 80, label: 'Base de Datos', sublabel: 'MySQL', tone: 'blue' }
    ],
    edges: [
      { id: 'e-1', from: 'n-client', to: 'n-gw', fromPort: 'right', toPort: 'left', label: 'HTTPS', style: 'solid', arrow: 'arrow' },
      { id: 'e-2', from: 'n-gw', to: 'n-api', fromPort: 'right', toPort: 'left', label: 'REST', style: 'solid', arrow: 'arrow' },
      { id: 'e-3', from: 'n-api', to: 'n-db', fromPort: 'right', toPort: 'left', label: 'SQL', style: 'solid', arrow: 'both' }
    ]
  };
}

export function normalizeArchitectureData(raw: any): ArchitectureDiagram | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const nodes: ArchNode[] = [];
  const nodeIds = new Set<string>();

  for (let idx = 0; idx < rawNodes.length; idx++) {
    const item = rawNodes[idx];
    if (!item || typeof item !== 'object') continue;

    const kind: ArchNodeKind = VALID_KINDS.has(item.kind) ? item.kind : 'service';
    const defaults = ARCH_NODE_DEFAULTS[kind];
    const id = typeof item.id === 'string' && item.id.trim()
      ? item.id.trim().slice(0, 48)
      : `n-${idx + 1}`;

    if (nodeIds.has(id)) continue;
    nodeIds.add(id);

    const minW = isContainerKind(kind) ? 160 : 104;
    const minH = isContainerKind(kind) ? 112 : 48;
    const w = clamp(Math.round(finiteNumber(item.w, defaults.w)), minW, 1400);
    const h = clamp(Math.round(finiteNumber(item.h, defaults.h)), minH, 1000);
    const x = clamp(Math.round(finiteNumber(item.x, 48 + idx * 32)), -4000, 4000);
    const y = clamp(Math.round(finiteNumber(item.y, 48 + idx * 24)), -4000, 4000);
    const label = typeof item.label === 'string' && item.label.trim()
      ? item.label.trim().slice(0, 80)
      : defaults.label;
    const sublabel = typeof item.sublabel === 'string'
      ? item.sublabel.trim().slice(0, 80)
      : '';
    const tone: ArchTone = VALID_TONES.has(item.tone) ? item.tone : defaults.tone;

    nodes.push({
      id,
      kind,
      x,
      y,
      w,
      h,
      label,
      ...(sublabel ? { sublabel } : {}),
      tone
    });
  }

  const rawEdges = Array.isArray(raw.edges) ? raw.edges : [];
  const edges: ArchEdge[] = [];
  const edgeIds = new Set<string>();

  for (let idx = 0; idx < rawEdges.length; idx++) {
    const item = rawEdges[idx];
    if (!item || typeof item !== 'object') continue;
    const from = typeof item.from === 'string' ? item.from.trim() : '';
    const to = typeof item.to === 'string' ? item.to.trim() : '';
    if (!from || !to || from === to || !nodeIds.has(from) || !nodeIds.has(to)) continue;

    const id = typeof item.id === 'string' && item.id.trim()
      ? item.id.trim().slice(0, 48)
      : `e-${idx + 1}`;
    if (edgeIds.has(id)) continue;
    edgeIds.add(id);

    const fromPort: ArchPort = VALID_PORTS.has(item.fromPort) ? item.fromPort : 'auto';
    const toPort: ArchPort = VALID_PORTS.has(item.toPort) ? item.toPort : 'auto';
    const style: ArchEdgeStyle = VALID_STYLES.has(item.style) ? item.style : 'solid';
    const arrow: ArchArrowType = VALID_ARROWS.has(item.arrow) ? item.arrow : 'arrow';
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 48) : '';

    edges.push({
      id,
      from,
      to,
      fromPort,
      toPort,
      ...(label ? { label } : {}),
      style,
      arrow
    });
  }

  const vp = raw.viewport && typeof raw.viewport === 'object' ? raw.viewport : {};
  const viewport: ArchViewport = {
    x: clamp(Math.round(finiteNumber(vp.x, 0)), -4000, 4000),
    y: clamp(Math.round(finiteNumber(vp.y, 0)), -4000, 4000),
    zoom: Number(clamp(finiteNumber(vp.zoom, 1), 0.35, 2.2).toFixed(2))
  };

  return {
    v: 1,
    title: typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 100)
      : 'Arquitectura de Software',
    viewport,
    nodes,
    edges
  };
}

export function isArchitectureFenceStart(line: string): boolean {
  return line.trim() === ARCH_FENCE_START;
}

export function parseArchitectureFence(
  lines: string[],
  startIndex: number
): { diagram: ArchitectureDiagram | null; nextIndex: number; raw: string } {
  let i = startIndex + 1;
  const bodyLines: string[] = [];

  while (i < lines.length && lines[i].trim() !== ARCH_FENCE_END) {
    bodyLines.push(lines[i]);
    i++;
  }

  const nextIndex = i < lines.length ? i + 1 : i;
  const raw = bodyLines.join('\n').trim();

  if (!raw) {
    return { diagram: null, nextIndex, raw: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    return { diagram: normalizeArchitectureData(parsed), nextIndex, raw };
  } catch {
    return { diagram: null, nextIndex, raw };
  }
}

export function serializeArchitectureBlock(diagram: ArchitectureDiagram): string {
  const normalized = normalizeArchitectureData(diagram) || createDefaultArchitectureDiagram();
  return `${ARCH_FENCE_START}\n${JSON.stringify(normalized)}\n${ARCH_FENCE_END}`;
}

export function cloneArchitectureDiagram(diagram: ArchitectureDiagram): ArchitectureDiagram {
  return {
    v: 1,
    title: diagram.title,
    viewport: { ...diagram.viewport },
    nodes: diagram.nodes.map(n => ({ ...n })),
    edges: diagram.edges.map(e => ({ ...e }))
  };
}

export function getPortPoint(node: ArchNode, port: Exclude<ArchPort, 'auto'>): ArchPoint {
  switch (port) {
    case 'top':
      return { x: node.x + node.w / 2, y: node.y };
    case 'right':
      return { x: node.x + node.w, y: node.y + node.h / 2 };
    case 'bottom':
      return { x: node.x + node.w / 2, y: node.y + node.h };
    case 'left':
      return { x: node.x, y: node.y + node.h / 2 };
  }
}

export function resolveEdgePorts(
  fromNode: ArchNode,
  toNode: ArchNode,
  fromPort: ArchPort = 'auto',
  toPort: ArchPort = 'auto'
): { startPort: Exclude<ArchPort, 'auto'>; endPort: Exclude<ArchPort, 'auto'> } {
  const fcX = fromNode.x + fromNode.w / 2;
  const fcY = fromNode.y + fromNode.h / 2;
  const tcX = toNode.x + toNode.w / 2;
  const tcY = toNode.y + toNode.h / 2;
  const dx = tcX - fcX;
  const dy = tcY - fcY;

  let startPort: Exclude<ArchPort, 'auto'>;
  let endPort: Exclude<ArchPort, 'auto'>;

  if (fromPort !== 'auto') {
    startPort = fromPort;
  } else if (Math.abs(dx) >= Math.abs(dy)) {
    startPort = dx >= 0 ? 'right' : 'left';
  } else {
    startPort = dy >= 0 ? 'bottom' : 'top';
  }

  if (toPort !== 'auto') {
    endPort = toPort;
  } else if (Math.abs(dx) >= Math.abs(dy)) {
    endPort = dx >= 0 ? 'left' : 'right';
  } else {
    endPort = dy >= 0 ? 'top' : 'bottom';
  }

  return { startPort, endPort };
}

function portVector(port: Exclude<ArchPort, 'auto'>): ArchPoint {
  switch (port) {
    case 'top': return { x: 0, y: -1 };
    case 'right': return { x: 1, y: 0 };
    case 'bottom': return { x: 0, y: 1 };
    case 'left': return { x: -1, y: 0 };
  }
}

export function computeEdgeGeometry(
  fromNode: ArchNode,
  toNode: ArchNode,
  edge: Pick<ArchEdge, 'fromPort' | 'toPort'>
): ArchEdgeGeometry {
  const { startPort, endPort } = resolveEdgePorts(fromNode, toNode, edge.fromPort, edge.toPort);
  const start = getPortPoint(fromNode, startPort);
  const end = getPortPoint(toNode, endPort);

  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const handle = clamp(dist * 0.38, 36, 140);
  const sv = portVector(startPort);
  const ev = portVector(endPort);

  const c1x = start.x + sv.x * handle;
  const c1y = start.y + sv.y * handle;
  const c2x = end.x + ev.x * handle;
  const c2y = end.y + ev.y * handle;

  // Punto medio real de la curva Bézier cúbica en t = 0.5
  const labelX = 0.125 * start.x + 0.375 * c1x + 0.375 * c2x + 0.125 * end.x;
  const labelY = 0.125 * start.y + 0.375 * c1y + 0.375 * c2y + 0.125 * end.y;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

  return { path, labelX, labelY, start, end, startPort, endPort };
}

export function architectureToContextText(diagram: ArchitectureDiagram): string {
  const lines: string[] = [`[Diagrama de Arquitectura: ${diagram.title}]`];
  const nodeMap = new Map<string, ArchNode>();

  for (const node of diagram.nodes) {
    nodeMap.set(node.id, node);
    const sub = node.sublabel ? ` (${node.sublabel})` : '';
    lines.push(`- ${node.kind}: ${node.label}${sub}`);
  }

  for (const edge of diagram.edges) {
    const fromLabel = nodeMap.get(edge.from)?.label || edge.from;
    const toLabel = nodeMap.get(edge.to)?.label || edge.to;
    const arrow = edge.arrow === 'both' ? '<->' : edge.arrow === 'none' ? '---' : '-->';
    const rel = edge.label ? ` [${edge.label}]` : '';
    lines.push(`- Relación: ${fromLabel} ${arrow}${rel} ${toLabel}`);
  }

  return lines.join('\n');
}

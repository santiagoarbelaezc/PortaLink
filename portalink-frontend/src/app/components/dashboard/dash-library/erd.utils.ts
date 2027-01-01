/**
 * Utilidades puras del bloque "Modelo BD (ER)" para dash-library.
 * Sin dependencias de Angular para pruebas rápidas en Node y cero sobrecarga en RAM.
 *
 * Formato de persistencia dentro del Markdown cifrado del apunte:
 *
 *   :::erd
 *   {"v":1,"title":"...","viewport":{...},"tables":[...],"relations":[...]}
 *   :::
 */

export type ErdCardinality = '1:1' | '1:N' | 'N:1' | 'N:M';
export type ErdTone = 'neutral' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose';

export interface ErdColumn {
  id: string;
  name: string;
  type: string;
  pk?: boolean;
  fk?: boolean;
  unique?: boolean;
  nullable?: boolean;
}

export interface ErdTable {
  id: string;
  x: number;
  y: number;
  w: number;
  name: string;
  schema?: string;
  tone?: ErdTone;
  columns: ErdColumn[];
}

export interface ErdRelation {
  id: string;
  fromTable: string;
  fromColumn?: string;
  toTable: string;
  toColumn?: string;
  cardinality: ErdCardinality;
  label?: string;
  identifying?: boolean;
}

export interface ErdViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface ErdDiagram {
  v: 1;
  title: string;
  viewport: ErdViewport;
  tables: ErdTable[];
  relations: ErdRelation[];
}

export interface ErdPoint {
  x: number;
  y: number;
}

export interface ErdRelationGeometry {
  path: string;
  labelX: number;
  labelY: number;
  start: ErdPoint;
  end: ErdPoint;
  startSide: 'left' | 'right';
  endSide: 'left' | 'right';
  startMarks: string[];
  endMarks: string[];
}

const ERD_FENCE_START = ':::erd';
const ERD_FENCE_END = ':::';

const VALID_CARDINALITIES: ReadonlySet<ErdCardinality> = new Set(['1:1', '1:N', 'N:1', 'N:M']);
const VALID_TONES: ReadonlySet<ErdTone> = new Set(['neutral', 'blue', 'emerald', 'amber', 'violet', 'rose']);

export const ERD_GRID_SIZE = 16;
export const ERD_HEADER_HEIGHT = 38;
export const ERD_ROW_HEIGHT = 28;
export const ERD_BOTTOM_PAD = 10;

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function snapErdGrid(value: number, grid = ERD_GRID_SIZE): number {
  return Math.round(value / grid) * grid;
}

export function getErdTableHeight(table: Pick<ErdTable, 'columns'>): number {
  const rows = Math.max(1, table.columns?.length || 0);
  return ERD_HEADER_HEIGHT + rows * ERD_ROW_HEIGHT + ERD_BOTTOM_PAD;
}

export function createDefaultErdDiagram(title = 'Modelo Relacional'): ErdDiagram {
  return {
    v: 1,
    title,
    viewport: { x: 0, y: 0, zoom: 1 },
    tables: [
      {
        id: 't-users',
        x: 64,
        y: 80,
        w: 248,
        name: 'usuarios',
        tone: 'blue',
        columns: [
          { id: 'c-u1', name: 'id', type: 'BIGINT', pk: true },
          { id: 'c-u2', name: 'nombre', type: 'VARCHAR(120)' },
          { id: 'c-u3', name: 'email', type: 'VARCHAR(180)', unique: true },
          { id: 'c-u4', name: 'created_at', type: 'TIMESTAMP', nullable: true }
        ]
      },
      {
        id: 't-orders',
        x: 416,
        y: 64,
        w: 264,
        name: 'pedidos',
        tone: 'emerald',
        columns: [
          { id: 'c-o1', name: 'id', type: 'BIGINT', pk: true },
          { id: 'c-o2', name: 'usuario_id', type: 'BIGINT', fk: true },
          { id: 'c-o3', name: 'total', type: 'DECIMAL(12,2)' },
          { id: 'c-o4', name: 'estado', type: 'VARCHAR(30)' },
          { id: 'c-o5', name: 'fecha', type: 'TIMESTAMP' }
        ]
      }
    ],
    relations: [
      {
        id: 'r-1',
        fromTable: 't-users',
        fromColumn: 'id',
        toTable: 't-orders',
        toColumn: 'usuario_id',
        cardinality: '1:N',
        label: 'realiza',
        identifying: true
      }
    ]
  };
}

export function normalizeErdData(raw: any): ErdDiagram | null {
  if (!raw || typeof raw !== 'object') return null;

  const rawTables = Array.isArray(raw.tables) ? raw.tables : [];
  const tables: ErdTable[] = [];
  const tableIds = new Set<string>();

  for (let idx = 0; idx < rawTables.length; idx++) {
    const t = rawTables[idx];
    if (!t || typeof t !== 'object') continue;
    const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 48) : `t-${idx + 1}`;
    if (tableIds.has(id)) continue;
    tableIds.add(id);

    const rawCols = Array.isArray(t.columns) ? t.columns : [];
    const columns: ErdColumn[] = [];
    const colIds = new Set<string>();

    for (let cIdx = 0; cIdx < rawCols.length; cIdx++) {
      const c = rawCols[cIdx];
      if (!c || typeof c !== 'object') continue;
      const colId = typeof c.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 48) : `${id}-c${cIdx + 1}`;
      if (colIds.has(colId)) continue;
      colIds.add(colId);

      const name = typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 64) : `col_${cIdx + 1}`;
      const type = typeof c.type === 'string' && c.type.trim() ? c.type.trim().slice(0, 40) : 'VARCHAR(255)';

      columns.push({
        id: colId,
        name,
        type,
        ...(c.pk ? { pk: true } : {}),
        ...(c.fk ? { fk: true } : {}),
        ...(c.unique ? { unique: true } : {}),
        ...(c.nullable ? { nullable: true } : {})
      });
    }

    if (columns.length === 0) {
      columns.push({ id: `${id}-c1`, name: 'id', type: 'BIGINT', pk: true });
    }

    const schema = typeof t.schema === 'string' ? t.schema.trim().slice(0, 40) : '';
    tables.push({
      id,
      x: clamp(Math.round(finiteNumber(t.x, 64 + idx * 48)), -4000, 4000),
      y: clamp(Math.round(finiteNumber(t.y, 64 + idx * 32)), -4000, 4000),
      w: clamp(Math.round(finiteNumber(t.w, 256)), 220, 460),
      name: typeof t.name === 'string' && t.name.trim() ? t.name.trim().slice(0, 64) : `tabla_${idx + 1}`,
      ...(schema ? { schema } : {}),
      tone: VALID_TONES.has(t.tone) ? t.tone : 'neutral',
      columns
    });
  }

  const rawRelations = Array.isArray(raw.relations) ? raw.relations : [];
  const relations: ErdRelation[] = [];
  const relIds = new Set<string>();

  for (let idx = 0; idx < rawRelations.length; idx++) {
    const r = rawRelations[idx];
    if (!r || typeof r !== 'object') continue;
    const fromTable = typeof r.fromTable === 'string' ? r.fromTable.trim() : '';
    const toTable = typeof r.toTable === 'string' ? r.toTable.trim() : '';
    if (!fromTable || !toTable || !tableIds.has(fromTable) || !tableIds.has(toTable)) continue;

    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 48) : `r-${idx + 1}`;
    if (relIds.has(id)) continue;
    relIds.add(id);

    const cardinality: ErdCardinality = VALID_CARDINALITIES.has(r.cardinality) ? r.cardinality : '1:N';
    const label = typeof r.label === 'string' ? r.label.trim().slice(0, 48) : '';
    const fromColumn = typeof r.fromColumn === 'string' ? r.fromColumn.trim().slice(0, 64) : '';
    const toColumn = typeof r.toColumn === 'string' ? r.toColumn.trim().slice(0, 64) : '';

    relations.push({
      id,
      fromTable,
      ...(fromColumn ? { fromColumn } : {}),
      toTable,
      ...(toColumn ? { toColumn } : {}),
      cardinality,
      ...(label ? { label } : {}),
      identifying: r.identifying !== false
    });
  }

  const vp = raw.viewport && typeof raw.viewport === 'object' ? raw.viewport : {};
  const viewport: ErdViewport = {
    x: clamp(Math.round(finiteNumber(vp.x, 0)), -4000, 4000),
    y: clamp(Math.round(finiteNumber(vp.y, 0)), -4000, 4000),
    zoom: Number(clamp(finiteNumber(vp.zoom, 1), 0.35, 2.2).toFixed(2))
  };

  return {
    v: 1,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : 'Modelo Relacional',
    viewport,
    tables,
    relations
  };
}

export function isErdFenceStart(line: string): boolean {
  return line.trim() === ERD_FENCE_START;
}

export function parseErdFence(
  lines: string[],
  startIndex: number
): { diagram: ErdDiagram | null; nextIndex: number; raw: string } {
  let i = startIndex + 1;
  const bodyLines: string[] = [];

  while (i < lines.length && lines[i].trim() !== ERD_FENCE_END) {
    bodyLines.push(lines[i]);
    i++;
  }

  const nextIndex = i < lines.length ? i + 1 : i;
  const raw = bodyLines.join('\n').trim();
  if (!raw) return { diagram: null, nextIndex, raw: '' };

  try {
    return { diagram: normalizeErdData(JSON.parse(raw)), nextIndex, raw };
  } catch {
    return { diagram: null, nextIndex, raw };
  }
}

export function serializeErdBlock(diagram: ErdDiagram): string {
  const normalized = normalizeErdData(diagram) || createDefaultErdDiagram();
  return `${ERD_FENCE_START}\n${JSON.stringify(normalized)}\n${ERD_FENCE_END}`;
}

export function cloneErdDiagram(diagram: ErdDiagram): ErdDiagram {
  return {
    v: 1,
    title: diagram.title,
    viewport: { ...diagram.viewport },
    tables: diagram.tables.map(t => ({ ...t, columns: t.columns.map(c => ({ ...c })) })),
    relations: diagram.relations.map(r => ({ ...r }))
  };
}

function getColumnAnchorY(table: ErdTable, columnName?: string): number {
  if (columnName) {
    const idx = table.columns.findIndex(c => c.name.toLowerCase() === columnName.toLowerCase());
    if (idx >= 0) {
      return table.y + ERD_HEADER_HEIGHT + idx * ERD_ROW_HEIGHT + ERD_ROW_HEIGHT / 2;
    }
  }
  return table.y + getErdTableHeight(table) / 2;
}

function buildCrowFootMarks(tip: ErdPoint, dirX: number, kind: 'one' | 'many'): string[] {
  // dirX apunta hacia AFUERA de la tabla (+1 derecha, -1 izquierda)
  if (kind === 'one') {
    const x1 = tip.x + dirX * 8;
    const x2 = tip.x + dirX * 13;
    return [
      `M ${x1.toFixed(1)} ${(tip.y - 7).toFixed(1)} L ${x1.toFixed(1)} ${(tip.y + 7).toFixed(1)}`,
      `M ${x2.toFixed(1)} ${(tip.y - 7).toFixed(1)} L ${x2.toFixed(1)} ${(tip.y + 7).toFixed(1)}`
    ];
  }
  // Pata de gallo (many)
  const baseX = tip.x + dirX * 14;
  return [
    `M ${baseX.toFixed(1)} ${tip.y.toFixed(1)} L ${tip.x.toFixed(1)} ${(tip.y - 8).toFixed(1)}`,
    `M ${baseX.toFixed(1)} ${tip.y.toFixed(1)} L ${tip.x.toFixed(1)} ${(tip.y + 8).toFixed(1)}`,
    `M ${baseX.toFixed(1)} ${(tip.y - 6).toFixed(1)} L ${baseX.toFixed(1)} ${(tip.y + 6).toFixed(1)}`
  ];
}

export function computeErdRelationGeometry(
  fromTable: ErdTable,
  toTable: ErdTable,
  rel: ErdRelation
): ErdRelationGeometry {
  const fromCenter = fromTable.x + fromTable.w / 2;
  const toCenter = toTable.x + toTable.w / 2;

  let startSide: 'left' | 'right' = toCenter >= fromCenter ? 'right' : 'left';
  let endSide: 'left' | 'right' = toCenter >= fromCenter ? 'left' : 'right';

  if (fromTable.id === toTable.id) {
    startSide = 'right';
    endSide = 'right';
  }

  const start: ErdPoint = {
    x: startSide === 'right' ? fromTable.x + fromTable.w : fromTable.x,
    y: getColumnAnchorY(fromTable, rel.fromColumn)
  };
  const end: ErdPoint = {
    x: endSide === 'right' ? toTable.x + toTable.w : toTable.x,
    y: getColumnAnchorY(toTable, rel.toColumn)
  };

  const sDir = startSide === 'right' ? 1 : -1;
  const eDir = endSide === 'right' ? 1 : -1;
  const dist = Math.max(48, Math.abs(end.x - start.x));
  const handle = clamp(dist * 0.42, 42, 160);

  const c1x = start.x + sDir * handle;
  const c1y = start.y;
  const c2x = end.x + eDir * handle;
  const c2y = end.y;

  const labelX = 0.125 * start.x + 0.375 * c1x + 0.375 * c2x + 0.125 * end.x;
  const labelY = 0.125 * start.y + 0.375 * c1y + 0.375 * c2y + 0.125 * end.y;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

  const [leftCard, rightCard] = rel.cardinality.split(':') as ['1' | 'N', '1' | 'N' | 'M'];
  const startMarks = buildCrowFootMarks(start, sDir, leftCard === '1' ? 'one' : 'many');
  const endMarks = buildCrowFootMarks(end, eDir, rightCard === '1' ? 'one' : 'many');

  return { path, labelX, labelY, start, end, startSide, endSide, startMarks, endMarks };
}

/** Genera sentencias SQL DDL (CREATE TABLE + PRIMARY KEY + FOREIGN KEY) desde el diagrama */
export function erdToSqlDdl(diagram: ErdDiagram): string {
  const tableMap = new Map<string, ErdTable>();
  diagram.tables.forEach(t => tableMap.set(t.id, t));

  const statements: string[] = [];

  for (const table of diagram.tables) {
    const lines: string[] = [];
    const pkCols: string[] = [];

    for (const col of table.columns) {
      const parts = [`  ${col.name} ${col.type}`];
      if (!col.nullable && !col.pk) parts.push('NOT NULL');
      if (col.unique && !col.pk) parts.push('UNIQUE');
      lines.push(parts.join(' '));
      if (col.pk) pkCols.push(col.name);
    }

    if (pkCols.length > 0) {
      lines.push(`  PRIMARY KEY (${pkCols.join(', ')})`);
    }

    // Foreign keys donde esta tabla es destino (toTable) o tiene columna fk referenciada
    const rels = diagram.relations.filter(r => r.toTable === table.id && r.toColumn);
    for (const rel of rels) {
      const refTable = tableMap.get(rel.fromTable);
      if (!refTable) continue;
      const refCol = rel.fromColumn || refTable.columns.find(c => c.pk)?.name || 'id';
      lines.push(`  FOREIGN KEY (${rel.toColumn}) REFERENCES ${refTable.name}(${refCol})`);
    }

    const fullName = table.schema ? `${table.schema}.${table.name}` : table.name;
    statements.push(`CREATE TABLE ${fullName} (\n${lines.join(',\n')}\n);`);
  }

  return statements.join('\n\n');
}

/** Parsea sentencias CREATE TABLE SQL y construye un ErdDiagram automáticamente */
export function parseSqlDdlToErd(sql: string, title = 'Modelo Importado SQL'): ErdDiagram | null {
  if (!sql || !sql.trim()) return null;
  const cleaned = sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`|"|\[)?([a-zA-Z0-9_]+)(?:\.([a-zA-Z0-9_]+))?(?:`|"|\])?\s*\(([\s\S]*?)\)\s*;/gi;
  const tables: ErdTable[] = [];
  const pendingFks: { toTableName: string; toCol: string; refTableName: string; refCol: string }[] = [];

  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tableRegex.exec(cleaned)) !== null) {
    const schema = match[2] ? match[1] : undefined;
    const tableName = match[2] || match[1];
    const body = match[3];
    const tableId = `t-${idx + 1}-${tableName.toLowerCase()}`;

    // Dividir por comas de nivel superior (respetando paréntesis como DECIMAL(10,2))
    const entries: string[] = [];
    let current = '';
    let depth = 0;
    for (const ch of body) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (current.trim()) entries.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) entries.push(current.trim());

    const columns: ErdColumn[] = [];
    const tablePkNames = new Set<string>();

    for (const entry of entries) {
      const pkMatch = entry.match(/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      if (pkMatch) {
        pkMatch[1].split(',').forEach(c => tablePkNames.add(c.replace(/[`"\[\]\s]/g, '').toLowerCase()));
        continue;
      }

      const fkMatch = entry.match(/^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+(?:`|"|\[)?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\(([^)]+)\)/i);
      if (fkMatch) {
        pendingFks.push({
          toTableName: tableName.toLowerCase(),
          toCol: fkMatch[1].replace(/[`"\[\]\s]/g, ''),
          refTableName: fkMatch[2].toLowerCase(),
          refCol: fkMatch[3].replace(/[`"\[\]\s]/g, '')
        });
        continue;
      }

      if (/^(?:UNIQUE|KEY|INDEX|CHECK|CONSTRAINT)\b/i.test(entry)) continue;

      const colMatch = entry.match(/^(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s+([a-zA-Z0-9_]+(?:\s*\([^)]+\))?)/);
      if (!colMatch) continue;

      const colName = colMatch[1];
      const colType = colMatch[2].toUpperCase().replace(/\s+/g, '');
      const isPk = /\bPRIMARY\s+KEY\b/i.test(entry);
      const isUnique = /\bUNIQUE\b/i.test(entry);
      const isNotNull = /\bNOT\s+NULL\b/i.test(entry);
      const inlineRef = entry.match(/\bREFERENCES\s+(?:`|"|\[)?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\(([^)]+)\)/i);

      if (inlineRef) {
        pendingFks.push({
          toTableName: tableName.toLowerCase(),
          toCol: colName,
          refTableName: inlineRef[1].toLowerCase(),
          refCol: inlineRef[2].replace(/[`"\[\]\s]/g, '')
        });
      }

      columns.push({
        id: `${tableId}-c${columns.length + 1}`,
        name: colName,
        type: colType,
        ...(isPk ? { pk: true } : {}),
        ...(inlineRef ? { fk: true } : {}),
        ...(isUnique ? { unique: true } : {}),
        ...(!isNotNull && !isPk ? { nullable: true } : {})
      });
    }

    for (const col of columns) {
      if (tablePkNames.has(col.name.toLowerCase())) {
        col.pk = true;
        delete col.nullable;
      }
    }

    const col = idx % 3;
    const row = Math.floor(idx / 3);
    tables.push({
      id: tableId,
      x: snapErdGrid(48 + col * 320),
      y: snapErdGrid(48 + row * 256),
      w: 256,
      name: tableName,
      ...(schema ? { schema } : {}),
      tone: (['blue', 'emerald', 'violet', 'amber', 'neutral'] as ErdTone[])[idx % 5],
      columns: columns.length ? columns : [{ id: `${tableId}-c1`, name: 'id', type: 'BIGINT', pk: true }]
    });
    idx++;
  }

  if (tables.length === 0) return null;

  const byName = new Map<string, ErdTable>();
  tables.forEach(t => byName.set(t.name.toLowerCase(), t));

  const relations: ErdRelation[] = [];
  pendingFks.forEach((fk, fIdx) => {
    const fromT = byName.get(fk.refTableName);
    const toT = byName.get(fk.toTableName);
    if (!fromT || !toT) return;
    const targetCol = toT.columns.find(c => c.name.toLowerCase() === fk.toCol.toLowerCase());
    if (targetCol) targetCol.fk = true;
    relations.push({
      id: `r-sql-${fIdx + 1}`,
      fromTable: fromT.id,
      fromColumn: fk.refCol,
      toTable: toT.id,
      toColumn: fk.toCol,
      cardinality: '1:N',
      identifying: true
    });
  });

  return {
    v: 1,
    title,
    viewport: { x: 0, y: 0, zoom: 1 },
    tables,
    relations
  };
}

export function erdToContextText(diagram: ErdDiagram): string {
  const lines: string[] = [`[Modelo Relacional: ${diagram.title}]`];
  const map = new Map<string, ErdTable>();
  for (const t of diagram.tables) {
    map.set(t.id, t);
    const cols = t.columns.map(c => `${c.name}:${c.type}${c.pk ? ' PK' : ''}${c.fk ? ' FK' : ''}`).join(', ');
    lines.push(`- Tabla ${t.name} (${cols})`);
  }
  for (const r of diagram.relations) {
    const f = map.get(r.fromTable)?.name || r.fromTable;
    const t = map.get(r.toTable)?.name || r.toTable;
    lines.push(`- Relación ${r.cardinality}: ${f}.${r.fromColumn || 'id'} -> ${t}.${r.toColumn || 'fk'}${r.label ? ' [' + r.label + ']' : ''}`);
  }
  return lines.join('\n');
}

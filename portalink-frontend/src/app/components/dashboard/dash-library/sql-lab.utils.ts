/**
 * Motor SQL ligero en memoria + trazador visual de JOINs para dash-library.
 * Sin dependencias externas (0 KB) y 100% seguro en el navegador.
 *
 * Formato de persistencia dentro del Markdown cifrado del apunte:
 *
 *   :::sql-lab
 *   {"v":1,"title":"...","schemaSql":"...","querySql":"..."}
 *   :::
 */

export type SqlValue = string | number | boolean | null;

export interface SqlColumnDef {
  name: string;
  type: string;
  pk?: boolean;
  fk?: boolean;
  unique?: boolean;
  nullable?: boolean;
}

export interface SqlTableData {
  name: string;
  columns: SqlColumnDef[];
  rows: Record<string, SqlValue>[];
}

export interface SqlLabData {
  v: 1;
  title: string;
  schemaSql: string;
  querySql: string;
}

export interface SqlResultRow {
  values: Record<string, SqlValue>;
  /** Mapa tableName -> índice de fila original en la tabla fuente (null si vino de NULL en LEFT/RIGHT/FULL JOIN) */
  sources: Record<string, number | null>;
  /** Color de grupo visual para emparejamientos JOIN (0..5 o null) */
  joinGroup: number | null;
}

export interface SqlPipelineStep {
  key: 'from' | 'join' | 'where' | 'group' | 'result';
  label: string;
  description: string;
  rowCount: number;
  columns: string[];
  rows: SqlResultRow[];
}

export interface SqlExecutionResult {
  ok: boolean;
  error?: string;
  durationMs: number;
  tables: SqlTableData[];
  /** Mapa tableName -> (rowIndex -> joinGroup 0..5 | -1 sin match) */
  tableRowHighlights: Record<string, Record<number, number>>;
  involvedTables: string[];
  hasJoin: boolean;
  steps: SqlPipelineStep[];
  columns: string[];
  rows: SqlResultRow[];
}

export interface SqlPracticePreset {
  key: string;
  label: string;
  title: string;
  schemaSql: string;
  queries: { label: string; sql: string }[];
}

const SQL_FENCE_START = ':::sql-lab';
const SQL_FENCE_END = ':::';

export const SQL_PRACTICE_PRESETS: SqlPracticePreset[] = [
  {
    key: 'ecommerce',
    label: 'E-Commerce',
    title: 'Práctica SQL · E-Commerce',
    schemaSql: `CREATE TABLE usuarios (
  id INT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  ciudad VARCHAR(60)
);

CREATE TABLE pedidos (
  id INT PRIMARY KEY,
  usuario_id INT NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  estado VARCHAR(30),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

INSERT INTO usuarios (id, nombre, ciudad) VALUES
  (1, 'Ana Gómez', 'Medellín'),
  (2, 'Carlos Ruiz', 'Bogotá'),
  (3, 'Laura Pérez', 'Cali'),
  (4, 'Mateo Silva', 'Medellín');

INSERT INTO pedidos (id, usuario_id, total, estado) VALUES
  (101, 1, 250000, 'pagado'),
  (102, 1, 120000, 'pagado'),
  (103, 2, 480000, 'pendiente'),
  (104, 4, 95000, 'pagado');`,
    queries: [
      {
        label: 'INNER JOIN',
        sql: `SELECT u.nombre, u.ciudad, p.id AS pedido_id, p.total, p.estado
FROM usuarios u
INNER JOIN pedidos p ON u.id = p.usuario_id
ORDER BY p.total DESC;`
      },
      {
        label: 'LEFT JOIN (sin pedidos)',
        sql: `SELECT u.nombre, u.ciudad, p.id AS pedido_id, p.total
FROM usuarios u
LEFT JOIN pedidos p ON u.id = p.usuario_id;`
      },
      {
        label: 'GROUP BY + SUM',
        sql: `SELECT u.nombre, COUNT(p.id) AS total_pedidos, SUM(p.total) AS monto_total
FROM usuarios u
LEFT JOIN pedidos p ON u.id = p.usuario_id
GROUP BY u.nombre
ORDER BY monto_total DESC;`
      },
      {
        label: 'WHERE + Filtro',
        sql: `SELECT u.nombre, p.total, p.estado
FROM usuarios u
INNER JOIN pedidos p ON u.id = p.usuario_id
WHERE p.estado = 'pagado' AND p.total >= 100000;`
      }
    ]
  },
  {
    key: 'universidad',
    label: 'Universidad',
    title: 'Práctica SQL · Universidad',
    schemaSql: `CREATE TABLE estudiantes (
  id INT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  semestre INT NOT NULL
);

CREATE TABLE cursos (
  id INT PRIMARY KEY,
  titulo VARCHAR(80) NOT NULL,
  creditos INT NOT NULL
);

CREATE TABLE inscripciones (
  id INT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  curso_id INT NOT NULL,
  nota DECIMAL(3,1),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (curso_id) REFERENCES cursos(id)
);

INSERT INTO estudiantes (id, nombre, semestre) VALUES
  (1, 'Sofía', 5),
  (2, 'Diego', 3),
  (3, 'Valeria', 7);

INSERT INTO cursos (id, titulo, creditos) VALUES
  (10, 'Bases de Datos', 4),
  (20, 'Arquitectura SW', 3),
  (30, 'Redes', 3);

INSERT INTO inscripciones (id, estudiante_id, curso_id, nota) VALUES
  (1, 1, 10, 4.7),
  (2, 1, 20, 4.5),
  (3, 2, 10, 3.8);`,
    queries: [
      {
        label: 'Doble JOIN',
        sql: `SELECT e.nombre, c.titulo AS curso, i.nota
FROM estudiantes e
INNER JOIN inscripciones i ON e.id = i.estudiante_id
INNER JOIN cursos c ON c.id = i.curso_id
ORDER BY i.nota DESC;`
      },
      {
        label: 'LEFT JOIN',
        sql: `SELECT e.nombre, i.curso_id, i.nota
FROM estudiantes e
LEFT JOIN inscripciones i ON e.id = i.estudiante_id;`
      },
      {
        label: 'Promedio (AVG)',
        sql: `SELECT e.nombre, COUNT(i.id) AS materias, AVG(i.nota) AS promedio
FROM estudiantes e
INNER JOIN inscripciones i ON e.id = i.estudiante_id
GROUP BY e.nombre;`
      }
    ]
  },
  {
    key: 'empresa',
    label: 'Empresa',
    title: 'Práctica SQL · Empresa',
    schemaSql: `CREATE TABLE departamentos (
  id INT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL
);

CREATE TABLE empleados (
  id INT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  departamento_id INT,
  salario INT NOT NULL,
  FOREIGN KEY (departamento_id) REFERENCES departamentos(id)
);

INSERT INTO departamentos (id, nombre) VALUES
  (1, 'Ingeniería'),
  (2, 'Diseño'),
  (3, 'Legal');

INSERT INTO empleados (id, nombre, departamento_id, salario) VALUES
  (1, 'Santiago', 1, 8500),
  (2, 'Camila', 1, 9200),
  (3, 'Andrés', 2, 6400),
  (4, 'Elena', NULL, 5500);`,
    queries: [
      {
        label: 'INNER JOIN',
        sql: `SELECT e.nombre, d.nombre AS departamento, e.salario
FROM empleados e
INNER JOIN departamentos d ON e.departamento_id = d.id
ORDER BY e.salario DESC;`
      },
      {
        label: 'LEFT JOIN (sin depto)',
        sql: `SELECT e.nombre, d.nombre AS departamento, e.salario
FROM empleados e
LEFT JOIN departamentos d ON e.departamento_id = d.id;`
      },
      {
        label: 'RIGHT JOIN (deptos vacíos)',
        sql: `SELECT e.nombre, d.nombre AS departamento
FROM empleados e
RIGHT JOIN departamentos d ON e.departamento_id = d.id;`
      }
    ]
  }
];

export function createDefaultSqlLabData(title?: string): SqlLabData {
  const preset = SQL_PRACTICE_PRESETS[0];
  return {
    v: 1,
    title: title || preset.title,
    schemaSql: preset.schemaSql,
    querySql: preset.queries[0].sql
  };
}

export function normalizeSqlLabData(raw: any): SqlLabData | null {
  if (!raw || typeof raw !== 'object') return null;
  const fallback = createDefaultSqlLabData();
  return {
    v: 1,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : fallback.title,
    schemaSql: typeof raw.schemaSql === 'string' ? raw.schemaSql.slice(0, 50000) : fallback.schemaSql,
    querySql: typeof raw.querySql === 'string' ? raw.querySql.slice(0, 10000) : fallback.querySql
  };
}

export function isSqlLabFenceStart(line: string): boolean {
  return line.trim() === SQL_FENCE_START;
}

export function parseSqlLabFence(
  lines: string[],
  startIndex: number
): { lab: SqlLabData | null; nextIndex: number; raw: string } {
  let i = startIndex + 1;
  const bodyLines: string[] = [];
  while (i < lines.length && lines[i].trim() !== SQL_FENCE_END) {
    bodyLines.push(lines[i]);
    i++;
  }
  const nextIndex = i < lines.length ? i + 1 : i;
  const raw = bodyLines.join('\n').trim();
  if (!raw) return { lab: null, nextIndex, raw: '' };
  try {
    return { lab: normalizeSqlLabData(JSON.parse(raw)), nextIndex, raw };
  } catch {
    return { lab: null, nextIndex, raw };
  }
}

export function serializeSqlLabBlock(lab: SqlLabData): string {
  const norm = normalizeSqlLabData(lab) || createDefaultSqlLabData();
  return `${SQL_FENCE_START}\n${JSON.stringify(norm)}\n${SQL_FENCE_END}`;
}

export function cloneSqlLabData(lab: SqlLabData): SqlLabData {
  return { v: 1, title: lab.title, schemaSql: lab.schemaSql, querySql: lab.querySql };
}

// ═══════════════════════════════════════════════════════════════════════════
// UTILIDADES DE PARSEO SQL
// ═══════════════════════════════════════════════════════════════════════════

function stripComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

function splitTopLevel(input: string, delimiter: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\'' && !inDouble) {
      if (inSingle && input[i + 1] === '\'') {
        current += '\'\'';
        i++;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && ch === delimiter) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseSqlLiteral(raw: string): SqlValue {
  const t = raw.trim();
  if (/^NULL$/i.test(t)) return null;
  if (/^TRUE$/i.test(t)) return true;
  if (/^FALSE$/i.test(t)) return false;
  if ((t.startsWith('\'') && t.endsWith('\'')) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1).replace(/''/g, '\'');
  }
  const num = Number(t);
  if (t !== '' && Number.isFinite(num)) return num;
  return t;
}

function cleanIdent(raw: string): string {
  return raw.trim().replace(/^[`"\[]|[`"\]]$/g, '');
}

// ═══════════════════════════════════════════════════════════════════════════
// EJECUTOR DDL / DML (CREATE TABLE + INSERT INTO)
// ═══════════════════════════════════════════════════════════════════════════

export function buildTablesFromSchemaSql(schemaSql: string): { tables: SqlTableData[]; error?: string } {
  const cleaned = stripComments(schemaSql || '');
  const statements = splitTopLevel(cleaned, ';');
  const tableMap = new Map<string, SqlTableData>();

  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (!trimmed) continue;

    // CREATE TABLE
    const createMatch = trimmed.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`|"|\[)?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\(([\s\S]+)\)$/i);
    if (createMatch) {
      const tableName = createMatch[1];
      const entries = splitTopLevel(createMatch[2], ',');
      const columns: SqlColumnDef[] = [];
      const pkSet = new Set<string>();
      const fkSet = new Set<string>();

      for (const entry of entries) {
        const pkM = entry.match(/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
        if (pkM) {
          pkM[1].split(',').forEach(c => pkSet.add(cleanIdent(c).toLowerCase()));
          continue;
        }
        const fkM = entry.match(/^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\b/i);
        if (fkM) {
          fkM[1].split(',').forEach(c => fkSet.add(cleanIdent(c).toLowerCase()));
          continue;
        }
        if (/^(?:UNIQUE|KEY|INDEX|CHECK|CONSTRAINT)\b/i.test(entry)) continue;

        const colM = entry.match(/^(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s+([a-zA-Z0-9_]+(?:\s*\([^)]+\))?)/);
        if (!colM) continue;
        const name = colM[1];
        const type = colM[2].toUpperCase().replace(/\s+/g, '');
        columns.push({
          name,
          type,
          pk: /\bPRIMARY\s+KEY\b/i.test(entry),
          fk: /\bREFERENCES\b/i.test(entry),
          unique: /\bUNIQUE\b/i.test(entry),
          nullable: !/\bNOT\s+NULL\b/i.test(entry) && !/\bPRIMARY\s+KEY\b/i.test(entry)
        });
      }

      for (const col of columns) {
        if (pkSet.has(col.name.toLowerCase())) {
          col.pk = true;
          col.nullable = false;
        }
        if (fkSet.has(col.name.toLowerCase())) {
          col.fk = true;
        }
      }

      tableMap.set(tableName.toLowerCase(), { name: tableName, columns, rows: [] });
      continue;
    }

    // INSERT INTO
    const insertMatch = trimmed.match(/^INSERT\s+INTO\s+(?:`|"|\[)?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*(?:\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i);
    if (insertMatch) {
      const tableName = insertMatch[1];
      const table = tableMap.get(tableName.toLowerCase());
      if (!table) {
        return { tables: Array.from(tableMap.values()), error: `INSERT INTO: la tabla "${tableName}" no existe (crea primero con CREATE TABLE).` };
      }

      const targetCols = insertMatch[2]
        ? splitTopLevel(insertMatch[2], ',').map(cleanIdent)
        : table.columns.map(c => c.name);

      const tuples = splitTopLevel(insertMatch[3], ',');
      for (const tuple of tuples) {
        const t = tuple.trim();
        if (!t.startsWith('(') || !t.endsWith(')')) continue;
        const vals = splitTopLevel(t.slice(1, -1), ',').map(parseSqlLiteral);
        const row: Record<string, SqlValue> = {};
        for (const col of table.columns) row[col.name] = null;
        targetCols.forEach((colName, idx) => {
          const matchedCol = table.columns.find(c => c.name.toLowerCase() === colName.toLowerCase());
          const key = matchedCol ? matchedCol.name : colName;
          row[key] = idx < vals.length ? vals[idx] : null;
        });
        table.rows.push(row);
      }
      continue;
    }
  }

  return { tables: Array.from(tableMap.values()) };
}

// ═══════════════════════════════════════════════════════════════════════════
// EVALUADOR DE CONSULTAS SELECT + JOIN + WHERE + GROUP BY + ORDER BY + LIMIT
// ═══════════════════════════════════════════════════════════════════════════

interface CombinedRow {
  /** Claves calificadas (alias.col y table.col) + clave corta col */
  data: Record<string, SqlValue>;
  /** Fila original por tabla real (lower) */
  sources: Record<string, number | null>;
  joinGroup: number | null;
}

interface ParsedJoin {
  type: 'INNER' | 'LEFT' | 'RIGHT' | 'FULL' | 'CROSS';
  tableName: string;
  alias: string;
  leftExpr?: string;
  rightExpr?: string;
}

function getValueFromRow(row: CombinedRow, expr: string): SqlValue {
  const e = expr.trim();
  if (e === '') return null;
  if (/^NULL$/i.test(e)) return null;
  if (/^TRUE$/i.test(e)) return true;
  if (/^FALSE$/i.test(e)) return false;
  if ((e.startsWith('\'') && e.endsWith('\'')) || (e.startsWith('"') && e.endsWith('"'))) {
    return e.slice(1, -1).replace(/''/g, '\'');
  }
  const num = Number(e);
  if (!Number.isNaN(num) && /^-?\d+(?:\.\d+)?$/.test(e)) return num;

  const lower = e.toLowerCase();
  if (lower in row.data) return row.data[lower];
  const bare = lower.includes('.') ? lower.split('.').pop()! : lower;
  if (bare in row.data) return row.data[bare];
  return null;
}

function compareValues(a: SqlValue, op: string, b: SqlValue): boolean {
  if (a === null || b === null) return false;
  const bothNum = typeof a === 'number' && typeof b === 'number';
  const av = bothNum ? a : String(a).toLowerCase();
  const bv = bothNum ? b : String(b).toLowerCase();

  switch (op) {
    case '=': return av === bv;
    case '!=':
    case '<>': return av !== bv;
    case '>': return av > bv;
    case '<': return av < bv;
    case '>=': return av >= bv;
    case '<=': return av <= bv;
    default: return false;
  }
}

function evalSimpleCondition(row: CombinedRow, cond: string): boolean {
  const c = cond.trim();
  if (!c) return true;
  if (c.startsWith('(') && c.endsWith(')')) {
    return evalBooleanExpr(row, c.slice(1, -1));
  }
  if (/^NOT\s+/i.test(c)) {
    return !evalSimpleCondition(row, c.replace(/^NOT\s+/i, ''));
  }

  const isNullM = c.match(/^(.+?)\s+IS\s+(NOT\s+)?NULL$/i);
  if (isNullM) {
    const val = getValueFromRow(row, isNullM[1]);
    return isNullM[2] ? val !== null : val === null;
  }

  const betweenM = c.match(/^(.+?)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
  if (betweenM) {
    const val = getValueFromRow(row, betweenM[1]);
    const lo = getValueFromRow(row, betweenM[2]);
    const hi = getValueFromRow(row, betweenM[3]);
    return compareValues(val, '>=', lo) && compareValues(val, '<=', hi);
  }

  const inM = c.match(/^(.+?)\s+(NOT\s+)?IN\s*\((.+)\)$/i);
  if (inM) {
    const val = getValueFromRow(row, inM[1]);
    const list = splitTopLevel(inM[3], ',').map(parseSqlLiteral);
    const matched = list.some(item => compareValues(val, '=', item));
    return inM[2] ? !matched : matched;
  }

  const likeM = c.match(/^(.+?)\s+(NOT\s+)?LIKE\s+(.+)$/i);
  if (likeM) {
    const val = getValueFromRow(row, likeM[1]);
    const pat = String(getValueFromRow(row, likeM[3]) ?? '');
    if (val === null) return false;
    const regexStr = '^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$';
    const ok = new RegExp(regexStr, 'i').test(String(val));
    return likeM[2] ? !ok : ok;
  }

  const opM = c.match(/^(.+?)\s*(=|!=|<>|>=|<=|>|<)\s*(.+)$/);
  if (opM) {
    const left = getValueFromRow(row, opM[1]);
    const right = getValueFromRow(row, opM[3]);
    return compareValues(left, opM[2], right);
  }

  return Boolean(getValueFromRow(row, c));
}

function splitByLogical(expr: string, keyword: 'AND' | 'OR'): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  const kwLen = keyword.length;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '\'') inSingle = !inSingle;
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0) {
        const slice = expr.slice(i, i + kwLen).toUpperCase();
        const prevCh = i > 0 ? expr[i - 1] : ' ';
        const nextCh = i + kwLen < expr.length ? expr[i + kwLen] : ' ';
        if (slice === keyword && /\s/.test(prevCh) && /\s/.test(nextCh)) {
          parts.push(current.trim());
          current = '';
          i += kwLen - 1;
          continue;
        }
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function evalBooleanExpr(row: CombinedRow, expr: string): boolean {
  const orParts = splitByLogical(expr, 'OR');
  if (orParts.length > 1) {
    return orParts.some(p => evalBooleanExpr(row, p));
  }
  const andParts = splitByLogical(expr, 'AND');
  if (andParts.length > 1) {
    return andParts.every(p => evalBooleanExpr(row, p));
  }
  return evalSimpleCondition(row, expr);
}

function projectSnapshot(rows: CombinedRow[], limitCols?: string[]): { columns: string[]; rows: SqlResultRow[] } {
  const cols = limitCols && limitCols.length
    ? limitCols
    : Array.from(new Set(rows.flatMap(r => Object.keys(r.data).filter(k => k.includes('.')))));
  return {
    columns: cols,
    rows: rows.map(r => {
      const values: Record<string, SqlValue> = {};
      for (const c of cols) {
        values[c] = r.data[c] ?? r.data[c.toLowerCase()] ?? null;
      }
      return { values, sources: { ...r.sources }, joinGroup: r.joinGroup };
    })
  };
}

function computeAggregate(fnName: string, arg: string, groupRows: CombinedRow[]): SqlValue {
  const fn = fnName.toUpperCase();
  if (fn === 'COUNT') {
    if (arg.trim() === '*') return groupRows.length;
    return groupRows.filter(r => getValueFromRow(r, arg) !== null).length;
  }
  const nums = groupRows
    .map(r => getValueFromRow(r, arg))
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (nums.length === 0) return null;
  if (fn === 'SUM') return Number(nums.reduce((a, b) => a + b, 0).toFixed(2));
  if (fn === 'AVG') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
  if (fn === 'MIN') return Math.min(...nums);
  if (fn === 'MAX') return Math.max(...nums);
  return null;
}

export function executeSqlLab(schemaSql: string, querySql: string): SqlExecutionResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { tables, error: schemaError } = buildTablesFromSchemaSql(schemaSql);

  const fail = (msg: string): SqlExecutionResult => ({
    ok: false,
    error: msg,
    durationMs: Math.max(0.1, Number((((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started)).toFixed(2))),
    tables,
    tableRowHighlights: {},
    involvedTables: [],
    hasJoin: false,
    steps: [],
    columns: [],
    rows: []
  });

  if (schemaError) return fail(schemaError);

  const cleanedQuery = stripComments(querySql || '').trim().replace(/;+\s*$/, '');
  if (!cleanedQuery) return fail('Escribe una consulta SELECT para ejecutar.');

  const selectMatch = cleanedQuery.match(/^SELECT\s+(DISTINCT\s+)?([\s\S]+?)\s+FROM\s+([\s\S]+)$/i);
  if (!selectMatch) {
    return fail('Sintaxis no reconocida. Usa una consulta SELECT ... FROM ...');
  }

  const isDistinct = Boolean(selectMatch[1]);
  const selectClause = selectMatch[2].trim();
  let rest = selectMatch[3].trim();

  // Extraer cláusulas finales en orden inverso (LIMIT, ORDER BY, HAVING, GROUP BY, WHERE)
  let limitCount: number | null = null;
  let offsetCount = 0;
  const limitM = rest.match(/\s+LIMIT\s+(\d+)(?:\s+OFFSET\s+(\d+))?\s*$/i);
  if (limitM) {
    limitCount = Number(limitM[1]);
    offsetCount = limitM[2] ? Number(limitM[2]) : 0;
    rest = rest.slice(0, limitM.index).trim();
  }

  let orderClause = '';
  const orderM = rest.match(/\s+ORDER\s+BY\s+([\s\S]+)$/i);
  if (orderM) {
    orderClause = orderM[1].trim();
    rest = rest.slice(0, orderM.index).trim();
  }

  let havingClause = '';
  const havingM = rest.match(/\s+HAVING\s+([\s\S]+)$/i);
  if (havingM) {
    havingClause = havingM[1].trim();
    rest = rest.slice(0, havingM.index).trim();
  }

  let groupClause = '';
  const groupM = rest.match(/\s+GROUP\s+BY\s+([\s\S]+)$/i);
  if (groupM) {
    groupClause = groupM[1].trim();
    rest = rest.slice(0, groupM.index).trim();
  }

  let whereClause = '';
  const whereM = rest.match(/\s+WHERE\s+([\s\S]+)$/i);
  if (whereM) {
    whereClause = whereM[1].trim();
    rest = rest.slice(0, whereM.index).trim();
  }

  // Parsear FROM base + JOINs
  const joinRegex = /\b(INNER\s+JOIN|LEFT\s+(?:OUTER\s+)?JOIN|RIGHT\s+(?:OUTER\s+)?JOIN|FULL\s+(?:OUTER\s+)?JOIN|CROSS\s+JOIN|JOIN)\s+([a-zA-Z0-9_`"]+(?:\s+(?:AS\s+)?[a-zA-Z0-9_]+)?)(?:\s+ON\s+([\s\S]*?))?(?=\s+(?:INNER|LEFT|RIGHT|FULL|CROSS)?\s*(?:OUTER\s+)?JOIN\b|$)/gi;

  const firstJoinIdx = rest.search(/\b(?:INNER|LEFT|RIGHT|FULL|CROSS)?\s*(?:OUTER\s+)?JOIN\b/i);
  const fromPart = (firstJoinIdx >= 0 ? rest.slice(0, firstJoinIdx) : rest).trim();
  const joinsPart = firstJoinIdx >= 0 ? rest.slice(firstJoinIdx).trim() : '';

  const fromM = fromPart.match(/^(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?(?:\s+(?:AS\s+)?([a-zA-Z0-9_]+))?$/i);
  if (!fromM) return fail(`Cláusula FROM inválida: "${fromPart}"`);

  const baseTableName = fromM[1];
  const baseAlias = (fromM[2] || baseTableName).toLowerCase();
  const baseTable = tables.find(t => t.name.toLowerCase() === baseTableName.toLowerCase());
  if (!baseTable) return fail(`La tabla "${baseTableName}" no existe en el esquema.`);

  const aliasToTable = new Map<string, SqlTableData>();
  aliasToTable.set(baseAlias, baseTable);
  aliasToTable.set(baseTable.name.toLowerCase(), baseTable);

  const involvedTables: string[] = [baseTable.name];
  const steps: SqlPipelineStep[] = [];
  const tableRowHighlights: Record<string, Record<number, number>> = {};

  // 1. PASO FROM
  let working: CombinedRow[] = baseTable.rows.map((r, rIdx) => {
    const data: Record<string, SqlValue> = {};
    for (const col of baseTable.columns) {
      const val = r[col.name] ?? null;
      data[`${baseAlias}.${col.name.toLowerCase()}`] = val;
      data[`${baseTable.name.toLowerCase()}.${col.name.toLowerCase()}`] = val;
      data[col.name.toLowerCase()] = val;
    }
    return { data, sources: { [baseTable.name]: rIdx }, joinGroup: null };
  });

  const fromSnap = projectSnapshot(working, baseTable.columns.map(c => `${baseAlias}.${c.name.toLowerCase()}`));
  steps.push({
    key: 'from',
    label: `1. FROM ${baseTable.name}`,
    description: `${working.length} filas cargadas desde ${baseTable.name}`,
    rowCount: working.length,
    columns: fromSnap.columns,
    rows: fromSnap.rows
  });

  // 2. PASO JOINs
  const parsedJoins: ParsedJoin[] = [];
  let jm: RegExpExecArray | null;
  while ((jm = joinRegex.exec(joinsPart)) !== null) {
    const rawType = jm[1].toUpperCase();
    const type: ParsedJoin['type'] = rawType.startsWith('LEFT')
      ? 'LEFT'
      : rawType.startsWith('RIGHT')
        ? 'RIGHT'
        : rawType.startsWith('FULL')
          ? 'FULL'
          : rawType.startsWith('CROSS')
            ? 'CROSS'
            : 'INNER';

    const tblParts = jm[2].trim().match(/^(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?(?:\s+(?:AS\s+)?([a-zA-Z0-9_]+))?$/i);
    if (!tblParts) return fail(`Tabla JOIN inválida: "${jm[2]}"`);
    const tName = tblParts[1];
    const tAlias = (tblParts[2] || tName).toLowerCase();
    const onClause = (jm[3] || '').trim();
    const onMatch = onClause.match(/^(.+?)\s*=\s*(.+)$/);

    parsedJoins.push({
      type,
      tableName: tName,
      alias: tAlias,
      leftExpr: onMatch ? onMatch[1].trim() : undefined,
      rightExpr: onMatch ? onMatch[2].trim() : undefined
    });
  }

  let groupCounter = 0;
  for (const join of parsedJoins) {
    const rightTable = tables.find(t => t.name.toLowerCase() === join.tableName.toLowerCase());
    if (!rightTable) return fail(`La tabla JOIN "${join.tableName}" no existe en el esquema.`);

    aliasToTable.set(join.alias, rightTable);
    aliasToTable.set(rightTable.name.toLowerCase(), rightTable);
    if (!involvedTables.includes(rightTable.name)) involvedTables.push(rightTable.name);

    const nextRows: CombinedRow[] = [];
    const matchedRightIndices = new Set<number>();

    const buildRightData = (rowObj: Record<string, SqlValue> | null): Record<string, SqlValue> => {
      const d: Record<string, SqlValue> = {};
      for (const col of rightTable.columns) {
        const val = rowObj ? (rowObj[col.name] ?? null) : null;
        d[`${join.alias}.${col.name.toLowerCase()}`] = val;
        d[`${rightTable.name.toLowerCase()}.${col.name.toLowerCase()}`] = val;
        if (!(col.name.toLowerCase() in d)) d[col.name.toLowerCase()] = val;
      }
      return d;
    };

    const mergeData = (leftData: Record<string, SqlValue>, rightData: Record<string, SqlValue>): Record<string, SqlValue> => {
      const merged: Record<string, SqlValue> = { ...leftData };
      for (const [k, v] of Object.entries(rightData)) {
        if (k.includes('.') || !(k in merged)) {
          merged[k] = v;
        }
      }
      return merged;
    };

    working.forEach((leftRow, lIdx) => {
      let matchedAny = false;
      const groupColor = leftRow.joinGroup !== null ? leftRow.joinGroup : (groupCounter % 6);

      rightTable.rows.forEach((rightRaw, rIdx) => {
        const rightData = buildRightData(rightRaw);
        const candidate: CombinedRow = {
          data: mergeData(leftRow.data, rightData),
          sources: { ...leftRow.sources, [rightTable.name]: rIdx },
          joinGroup: groupColor
        };

        let isMatch = join.type === 'CROSS';
        if (!isMatch && join.leftExpr && join.rightExpr) {
          const lv = getValueFromRow(candidate, join.leftExpr);
          const rv = getValueFromRow(candidate, join.rightExpr);
          isMatch = lv !== null && rv !== null && compareValues(lv, '=', rv);
        }

        if (isMatch) {
          matchedAny = true;
          matchedRightIndices.add(rIdx);
          nextRows.push(candidate);

          // Registrar color de match en todas las tablas fuente
          for (const [tName, rowIdx] of Object.entries(candidate.sources)) {
            if (rowIdx === null) continue;
            if (!tableRowHighlights[tName]) tableRowHighlights[tName] = {};
            if (tableRowHighlights[tName][rowIdx] === undefined) {
              tableRowHighlights[tName][rowIdx] = groupColor;
            }
          }
        }
      });

      if (matchedAny && leftRow.joinGroup === null) {
        groupCounter++;
      } else if (!matchedAny && (join.type === 'LEFT' || join.type === 'FULL')) {
        const nullRight = buildRightData(null);
        nextRows.push({
          data: mergeData(leftRow.data, nullRight),
          sources: { ...leftRow.sources, [rightTable.name]: null },
          joinGroup: -1
        });
        for (const [tName, rowIdx] of Object.entries(leftRow.sources)) {
          if (rowIdx === null) continue;
          if (!tableRowHighlights[tName]) tableRowHighlights[tName] = {};
          if (tableRowHighlights[tName][rowIdx] === undefined) {
            tableRowHighlights[tName][rowIdx] = -1;
          }
        }
      }
      void lIdx;
    });

    if (join.type === 'RIGHT' || join.type === 'FULL') {
      const emptyLeftData: Record<string, SqlValue> = {};
      const emptyLeftSources: Record<string, number | null> = {};
      for (const tName of involvedTables) {
        if (tName === rightTable.name) continue;
        emptyLeftSources[tName] = null;
      }
      if (working[0]) {
        for (const k of Object.keys(working[0].data)) emptyLeftData[k] = null;
      }
      rightTable.rows.forEach((rightRaw, rIdx) => {
        if (matchedRightIndices.has(rIdx)) return;
        const rightData = buildRightData(rightRaw);
        nextRows.push({
          data: { ...emptyLeftData, ...rightData },
          sources: { ...emptyLeftSources, [rightTable.name]: rIdx },
          joinGroup: -1
        });
        if (!tableRowHighlights[rightTable.name]) tableRowHighlights[rightTable.name] = {};
        tableRowHighlights[rightTable.name][rIdx] = -1;
      });
    }

    working = nextRows;
    const joinSnap = projectSnapshot(working);
    steps.push({
      key: 'join',
      label: `2. ${join.type} JOIN ${rightTable.name}`,
      description: `${working.length} filas tras unir con ${rightTable.name}`,
      rowCount: working.length,
      columns: joinSnap.columns,
      rows: joinSnap.rows
    });
  }

  // 3. PASO WHERE
  if (whereClause) {
    const before = working.length;
    working = working.filter(row => evalBooleanExpr(row, whereClause));
    const whereSnap = projectSnapshot(working);
    steps.push({
      key: 'where',
      label: '3. WHERE',
      description: `${working.length} de ${before} filas cumplieron la condición`,
      rowCount: working.length,
      columns: whereSnap.columns,
      rows: whereSnap.rows
    });
  }

  // 4. PASO GROUP BY + SELECT (agregaciones o proyección directa)
  const rawSelectItems = splitTopLevel(selectClause, ',');
  const hasAggregates = rawSelectItems.some(item => /\b(?:COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(item));

  interface SelectExpr {
    raw: string;
    expr: string;
    alias: string;
    agg?: { fn: string; arg: string };
  }

  const expandedSelects: SelectExpr[] = [];
  for (const item of rawSelectItems) {
    if (item === '*') {
      const seen = new Set<string>();
      for (const tName of involvedTables) {
        const tbl = tables.find(t => t.name === tName);
        if (!tbl) continue;
        for (const col of tbl.columns) {
          const outName = seen.has(col.name) ? `${tbl.name}.${col.name}` : col.name;
          seen.add(col.name);
          expandedSelects.push({ raw: item, expr: `${tbl.name.toLowerCase()}.${col.name.toLowerCase()}`, alias: outName });
        }
      }
      continue;
    }

    const starPrefix = item.match(/^([a-zA-Z0-9_]+)\.\*$/);
    if (starPrefix) {
      const tbl = aliasToTable.get(starPrefix[1].toLowerCase());
      if (tbl) {
        for (const col of tbl.columns) {
          expandedSelects.push({ raw: item, expr: `${starPrefix[1].toLowerCase()}.${col.name.toLowerCase()}`, alias: col.name });
        }
      }
      continue;
    }

    const aliasM = item.match(/^([\s\S]+?)\s+AS\s+(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?$/i);
    const expr = (aliasM ? aliasM[1] : item).trim();
    const defaultAlias = expr.includes('.') ? expr.split('.').pop()! : expr;
    const alias = aliasM ? aliasM[2] : defaultAlias;
    const aggM = expr.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\((.+)\)$/i);

    expandedSelects.push({
      raw: item,
      expr,
      alias,
      ...(aggM ? { agg: { fn: aggM[1].toUpperCase(), arg: aggM[2].trim() } } : {})
    });
  }

  let finalRows: SqlResultRow[] = [];
  const finalCols = expandedSelects.map(s => s.alias);

  if (groupClause || hasAggregates) {
    const groupExprs = groupClause ? splitTopLevel(groupClause, ',') : [];
    const groups = new Map<string, CombinedRow[]>();

    for (const row of working) {
      const key = groupExprs.length
        ? groupExprs.map(ge => JSON.stringify(getValueFromRow(row, ge))).join('|')
        : '__ALL__';
      const arr = groups.get(key) || [];
      arr.push(row);
      groups.set(key, arr);
    }

    const groupedRows: CombinedRow[] = [];
    for (const groupList of groups.values()) {
      const sample = groupList[0];
      const outData: Record<string, SqlValue> = { ...sample.data };
      const outValues: Record<string, SqlValue> = {};

      for (const sel of expandedSelects) {
        const val = sel.agg
          ? computeAggregate(sel.agg.fn, sel.agg.arg, groupList)
          : getValueFromRow(sample, sel.expr);
        outValues[sel.alias] = val;
        outData[sel.alias.toLowerCase()] = val;
        if (sel.agg) {
          outData[sel.expr.toLowerCase()] = val;
        }
      }

      const combined: CombinedRow = {
        data: outData,
        sources: { ...sample.sources },
        joinGroup: sample.joinGroup
      };

      if (!havingClause || evalBooleanExpr(combined, havingClause)) {
        groupedRows.push(combined);
        finalRows.push({ values: outValues, sources: { ...sample.sources }, joinGroup: sample.joinGroup });
      }
    }

    steps.push({
      key: 'group',
      label: groupClause ? '4. GROUP BY' : '4. AGREGACIÓN',
      description: `${finalRows.length} grupos generados`,
      rowCount: finalRows.length,
      columns: finalCols,
      rows: finalRows
    });
  } else {
    finalRows = working.map(row => {
      const values: Record<string, SqlValue> = {};
      for (const sel of expandedSelects) {
        values[sel.alias] = getValueFromRow(row, sel.expr);
      }
      return { values, sources: { ...row.sources }, joinGroup: row.joinGroup };
    });
  }

  // DISTINCT
  if (isDistinct) {
    const seen = new Set<string>();
    finalRows = finalRows.filter(r => {
      const sig = JSON.stringify(finalCols.map(c => r.values[c]));
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }

  // ORDER BY
  if (orderClause) {
    const orderSpecs = splitTopLevel(orderClause, ',').map(spec => {
      const m = spec.match(/^(.+?)(?:\s+(ASC|DESC))?$/i);
      return { expr: (m ? m[1] : spec).trim(), desc: Boolean(m && m[2] && m[2].toUpperCase() === 'DESC') };
    });

    finalRows = [...finalRows].sort((a, b) => {
      for (const spec of orderSpecs) {
        const key = finalCols.find(c => c.toLowerCase() === spec.expr.toLowerCase())
          || finalCols.find(c => c.toLowerCase() === spec.expr.split('.').pop()?.toLowerCase())
          || spec.expr;
        const av = a.values[key] ?? null;
        const bv = b.values[key] ?? null;
        if (av === bv) continue;
        if (av === null) return 1;
        if (bv === null) return -1;
        const cmp = typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
        if (cmp !== 0) return spec.desc ? -cmp : cmp;
      }
      return 0;
    });
  }

  // LIMIT / OFFSET
  if (limitCount !== null) {
    finalRows = finalRows.slice(offsetCount, offsetCount + limitCount);
  }

  steps.push({
    key: 'result',
    label: `${steps.length + 1}. RESULTADO`,
    description: `${finalRows.length} filas proyectadas (${finalCols.length} columnas)`,
    rowCount: finalRows.length,
    columns: finalCols,
    rows: finalRows
  });

  const durationMs = Math.max(0.1, Number((((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started)).toFixed(2)));

  return {
    ok: true,
    durationMs,
    tables,
    tableRowHighlights,
    involvedTables,
    hasJoin: parsedJoins.length > 0,
    steps,
    columns: finalCols,
    rows: finalRows
  };
}

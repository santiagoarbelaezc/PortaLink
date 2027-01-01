/**
 * Test Suite: Motor SQL en memoria y trazador de JOINs (sql-lab.utils.ts)
 * Ejecutar: node portalink-frontend/src/app/components/dashboard/dash-library/test-sql-lab-utils.js
 */

const fs = require('fs');
const path = require('path');
const ts = require(path.resolve(__dirname, '../../../../../node_modules/typescript'));

const src = fs.readFileSync(path.join(__dirname, 'sql-lab.utils.ts'), 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const S = mod.exports;

let total = 0, passed = 0, failed = 0;
function test(name, fn) {
  total++;
  try { fn(); passed++; console.log(`  \x1b[32m✔ PASS\x1b[0m  ${name}`); }
  catch (e) { failed++; console.error(`  \x1b[31m✖ FAIL\x1b[0m  ${name}\n         \x1b[33m${e.message}\x1b[0m`); }
}
function assert(c, m = 'Assertion failed') { if (!c) throw new Error(m); }

console.log('\n🧪 SQL Lab Engine Test Suite\n');

const ecom = S.SQL_PRACTICE_PRESETS[0];

test('buildTablesFromSchemaSql crea tablas, columnas PK/FK y filas desde CREATE + INSERT', () => {
  const { tables, error } = S.buildTablesFromSchemaSql(ecom.schemaSql);
  assert(!error, `error inesperado: ${error}`);
  assert(tables.length === 2, 'debe crear 2 tablas');
  assert(tables[0].name === 'usuarios' && tables[0].rows.length === 4, '4 usuarios');
  assert(tables[1].name === 'pedidos' && tables[1].rows.length === 4, '4 pedidos');
  assert(tables[0].columns[0].pk === true, 'usuarios.id es PK');
  assert(tables[1].columns[1].fk === true, 'pedidos.usuario_id es FK');
});

test('INNER JOIN empareja filas, registra highlights por color y ordena DESC', () => {
  const res = S.executeSqlLab(ecom.schemaSql, ecom.queries[0].sql);
  assert(res.ok, `falló query: ${res.error}`);
  assert(res.hasJoin === true, 'detecta JOIN');
  assert(res.rows.length === 4, '4 filas en INNER JOIN');
  assert(res.rows[0].values.total === 480000, 'primera fila ordenada por total DESC');
  assert(res.tableRowHighlights['usuarios'][0] !== undefined, 'usuario 1 tiene highlight');
  assert(res.tableRowHighlights['usuarios'][2] === undefined, 'Laura (sin pedidos) no aparece en INNER JOIN');
});

test('LEFT JOIN preserva filas sin match (NULL) y las marca con -1', () => {
  const res = S.executeSqlLab(ecom.schemaSql, ecom.queries[1].sql);
  assert(res.ok, `falló query: ${res.error}`);
  assert(res.rows.length === 5, '5 filas en LEFT JOIN (incluye Laura)');
  const laura = res.rows.find(r => r.values.nombre === 'Laura Pérez');
  assert(laura && laura.values.pedido_id === null, 'Laura debe tener pedido_id NULL');
  assert(res.tableRowHighlights['usuarios'][2] === -1, 'Laura marcada como sin match (-1)');
});

test('GROUP BY + COUNT + SUM calcula agregaciones correctamente', () => {
  const res = S.executeSqlLab(ecom.schemaSql, ecom.queries[2].sql);
  assert(res.ok, `falló query: ${res.error}`);
  assert(res.rows.length === 4, '4 grupos de usuarios');
  const ana = res.rows.find(r => r.values.nombre === 'Ana Gómez');
  assert(ana.values.total_pedidos === 2, 'Ana tiene 2 pedidos');
  assert(ana.values.monto_total === 370000, 'Ana suma 370000');
});

test('RIGHT JOIN y doble JOIN funcionan en presets Empresa y Universidad', () => {
  const uni = S.SQL_PRACTICE_PRESETS[1];
  const rUni = S.executeSqlLab(uni.schemaSql, uni.queries[0].sql);
  assert(rUni.ok && rUni.rows.length === 3, 'doble JOIN en Universidad devuelve 3 filas');

  const emp = S.SQL_PRACTICE_PRESETS[2];
  const rEmp = S.executeSqlLab(emp.schemaSql, emp.queries[2].sql);
  assert(rEmp.ok && rEmp.rows.length === 4, 'RIGHT JOIN en Empresa incluye departamento Legal vacío');
  const legal = rEmp.rows.find(r => r.values.departamento === 'Legal');
  assert(legal && legal.values.nombre === null, 'Legal tiene empleado NULL');
});

test('serializeSqlLabBlock y parseSqlLabFence hacen round-trip en 3 líneas', () => {
  const orig = S.createDefaultSqlLabData('Lab SQL');
  const ser = S.serializeSqlLabBlock(orig);
  const lines = ser.split('\n');
  assert(S.isSqlLabFenceStart(lines[0]) && lines.length === 3, 'formato :::sql-lab válido');
  const parsed = S.parseSqlLabFence(lines, 0);
  assert(parsed.lab && parsed.lab.title === 'Lab SQL', 'round-trip exacto');
});

console.log(`\nResultado: ${passed}/${total} pruebas superadas${failed ? `, ${failed} fallidas` : ''}.\n`);
if (failed > 0) process.exit(1);

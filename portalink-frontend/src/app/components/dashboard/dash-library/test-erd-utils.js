/**
 * Test Suite: Utilidades del bloque Modelo BD / ER (erd.utils.ts)
 * Ejecutar: node portalink-frontend/src/app/components/dashboard/dash-library/test-erd-utils.js
 */

const fs = require('fs');
const path = require('path');
const ts = require(path.resolve(__dirname, '../../../../../node_modules/typescript'));

const src = fs.readFileSync(path.join(__dirname, 'erd.utils.ts'), 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const E = mod.exports;

let total = 0, passed = 0, failed = 0;
function test(name, fn) {
  total++;
  try { fn(); passed++; console.log(`  \x1b[32m✔ PASS\x1b[0m  ${name}`); }
  catch (e) { failed++; console.error(`  \x1b[31m✖ FAIL\x1b[0m  ${name}\n         \x1b[33m${e.message}\x1b[0m`); }
}
function assert(c, m = 'Assertion failed') { if (!c) throw new Error(m); }

console.log('\n🧪 ERD Utils Test Suite\n');

test('createDefaultErdDiagram crea tablas usuarios y pedidos con relación 1:N', () => {
  const d = E.createDefaultErdDiagram('E-Commerce');
  assert(d.v === 1, 'v debe ser 1');
  assert(d.tables.length === 2, 'debe tener 2 tablas');
  assert(d.relations.length === 1, 'debe tener 1 relación');
  assert(d.relations[0].cardinality === '1:N', 'cardinalidad 1:N');
});

test('serializeErdBlock y parseErdFence hacen round-trip exacto en 3 líneas', () => {
  const orig = E.createDefaultErdDiagram('Finanzas');
  const serialized = E.serializeErdBlock(orig);
  const lines = serialized.split('\n');
  assert(E.isErdFenceStart(lines[0]), 'detecta :::erd');
  assert(lines.length === 3, 'debe serializar en 3 líneas');
  const parsed = E.parseErdFence(lines, 0);
  assert(parsed.diagram !== null, 'diagrama recuperado');
  assert(parsed.diagram.title === 'Finanzas', 'título preservado');
  assert(parsed.diagram.tables[1].columns.length === 5, 'columnas preservadas');
});

test('computeErdRelationGeometry genera ruta Bézier y marcas Crow\'s Foot', () => {
  const d = E.createDefaultErdDiagram();
  const geom = E.computeErdRelationGeometry(d.tables[0], d.tables[1], d.relations[0]);
  assert(geom.path.startsWith('M ') && geom.path.includes(' C '), 'curva Bézier');
  assert(geom.startMarks.length === 2, 'extremo 1 tiene 2 líneas');
  assert(geom.endMarks.length === 3, 'extremo N tiene 3 líneas (pata de gallo)');
});

test('erdToSqlDdl genera CREATE TABLE con PRIMARY KEY y FOREIGN KEY', () => {
  const d = E.createDefaultErdDiagram();
  const ddl = E.erdToSqlDdl(d);
  assert(ddl.includes('CREATE TABLE usuarios'), 'contiene usuarios');
  assert(ddl.includes('CREATE TABLE pedidos'), 'contiene pedidos');
  assert(ddl.includes('PRIMARY KEY (id)'), 'contiene PK');
  assert(ddl.includes('FOREIGN KEY (usuario_id) REFERENCES usuarios(id)'), 'contiene FK');
});

test('parseSqlDdlToErd importa tablas, tipos DECIMAL(10,2), PK y FOREIGN KEY', () => {
  const sql = `
    CREATE TABLE clientes (
      id INT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      correo VARCHAR(150) UNIQUE
    );
    CREATE TABLE facturas (
      id INT PRIMARY KEY,
      cliente_id INT NOT NULL,
      monto DECIMAL(10,2) NOT NULL,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    );
  `;
  const erd = E.parseSqlDdlToErd(sql, 'Facturación');
  assert(erd !== null, 'parseo exitoso');
  assert(erd.tables.length === 2, '2 tablas');
  assert(erd.tables[1].columns.find(c => c.name === 'monto').type === 'DECIMAL(10,2)', 'preserva DECIMAL(10,2)');
  assert(erd.tables[1].columns.find(c => c.name === 'cliente_id').fk === true, 'marca FK');
  assert(erd.relations.length === 1, 'crea relación FK automática');
  assert(erd.relations[0].fromColumn === 'id' && erd.relations[0].toColumn === 'cliente_id', 'mapea columnas');
});

console.log(`\nResultado: ${passed}/${total} pruebas superadas${failed ? `, ${failed} fallidas` : ''}.\n`);
if (failed > 0) process.exit(1);

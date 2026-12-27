/**
 * Test Suite: Utilidades del bloque Arquitectura (architecture.utils.ts)
 * Ejecutar: node portalink-frontend/src/app/components/dashboard/dash-library/test-architecture-utils.js
 */

const fs = require('fs');
const path = require('path');
const ts = require(path.resolve(__dirname, '../../../../../node_modules/typescript'));

const src = fs.readFileSync(path.join(__dirname, 'architecture.utils.ts'), 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const A = mod.exports;

let total = 0, passed = 0, failed = 0;
function test(name, fn) {
  total++;
  try { fn(); passed++; console.log(`  \x1b[32m✔ PASS\x1b[0m  ${name}`); }
  catch (e) { failed++; console.error(`  \x1b[31m✖ FAIL\x1b[0m  ${name}\n         \x1b[33m${e.message}\x1b[0m`); }
}
function assert(c, m = 'Assertion failed') { if (!c) throw new Error(m); }

console.log('\n🧪 Architecture Utils Test Suite\n');

test('createDefaultArchitectureDiagram devuelve 4 nodos y 3 relaciones válidas', () => {
  const d = A.createDefaultArchitectureDiagram('Mi Sistema');
  assert(d.v === 1, 'v debe ser 1');
  assert(d.title === 'Mi Sistema', 'título incorrecto');
  assert(d.nodes.length === 4, 'debe tener 4 nodos');
  assert(d.edges.length === 3, 'debe tener 3 relaciones');
});

test('serializeArchitectureBlock y parseArchitectureFence hacen round-trip completo', () => {
  const original = A.createDefaultArchitectureDiagram('Microservicios');
  const serialized = A.serializeArchitectureBlock(original);
  const lines = serialized.split('\n');
  assert(A.isArchitectureFenceStart(lines[0]), 'debe detectar :::architecture');
  assert(lines.length === 3, 'debe serializar en exactamente 3 líneas (fence + JSON 1 línea + fence)');

  const parsed = A.parseArchitectureFence(lines, 0);
  assert(parsed.nextIndex === 3, 'nextIndex debe ser 3');
  assert(parsed.diagram !== null, 'diagram no debe ser null');
  assert(parsed.diagram.title === 'Microservicios', 'título preservado');
  assert(parsed.diagram.nodes.length === 4, 'nodos preservados');
  assert(parsed.diagram.edges.length === 3, 'relaciones preservadas');
});

test('normalizeArchitectureData filtra relaciones huérfanas, auto-bucles y acota zoom', () => {
  const normalized = A.normalizeArchitectureData({
    title: '  Prueba  ',
    viewport: { x: 99999, y: -99999, zoom: 10 },
    nodes: [
      { id: 'a', kind: 'service', x: 10, y: 20, w: 50, h: 10, label: 'API' },
      { id: 'b', kind: 'invalid_kind', x: 300, y: 20, w: 180, h: 72, label: 'DB' }
    ],
    edges: [
      { id: 'e1', from: 'a', to: 'b', label: 'HTTP' },
      { id: 'e2', from: 'a', to: 'a', label: 'self-loop' },
      { id: 'e3', from: 'a', to: 'missing', label: 'orphan' }
    ]
  });

  assert(normalized.title === 'Prueba', 'trim en título');
  assert(normalized.viewport.zoom === 2.2, 'zoom acotado a 2.2');
  assert(normalized.nodes[0].w >= 104 && normalized.nodes[0].h >= 48, 'tamaño mínimo aplicado');
  assert(normalized.nodes[1].kind === 'service', 'kind inválido cae en service');
  assert(normalized.edges.length === 1, 'solo debe conservar relación válida e1');
});

test('computeEdgeGeometry calcula ruta Bézier y punto medio válidos', () => {
  const d = A.createDefaultArchitectureDiagram();
  const geom = A.computeEdgeGeometry(d.nodes[0], d.nodes[1], d.edges[0]);
  assert(geom.path.startsWith('M '), 'ruta SVG debe iniciar con M');
  assert(geom.path.includes(' C '), 'ruta SVG debe ser Bézier cúbica');
  assert(Number.isFinite(geom.labelX) && Number.isFinite(geom.labelY), 'punto medio finito');
});

test('architectureToContextText genera resumen legible para el Copiloto IA', () => {
  const d = A.createDefaultArchitectureDiagram('PortaLink Cloud');
  const txt = A.architectureToContextText(d);
  assert(txt.includes('PortaLink Cloud'), 'incluye título');
  assert(txt.includes('Cliente Web --> [HTTPS] API Gateway'), 'incluye relación con etiqueta');
  assert(txt.includes('Core Service <-> [SQL] Base de Datos'), 'incluye flecha bidireccional');
});

console.log(`\nResultado: ${passed}/${total} pruebas superadas${failed ? `, ${failed} fallidas` : ''}.\n`);
if (failed > 0) process.exit(1);

# 07. Módulo de Finanzas UI (`dash-finances`)

## Estructura y Secciones

`src/app/components/dashboard/dash-finances/` implementa una suite completa de gestión financiera personal y freelance dividida en cuatro sub-vistas navegables:

1. **Resumen (Home Financiero):**
   - Tarjetas KPI de balance neto, ingresos acumulados, egresos y cuentas por cobrar.
   - Gráficos interactivos con **Chart.js / `ng2-charts`** filtrables por periodo.
   - Listado de movimientos recientes con edición y eliminación.
2. **Clientes:**
   - Directorio de clientes corporativos y personas naturales (sus campos sensibles se cifran en reposo en Laravel mediante `FinanceCipher`).
   - Alta, edición y eliminación protegida por modal de confirmación personalizado.
3. **Servicios y Propuestas Comerciales:**
   - Catálogo de servicios con precios base, entregables y modalidades.
   - Generación directa de **Propuesta Comercial en PDF** con contraste validado tanto en tema claro como oscuro.
4. **Cuentas de Cobro (Facturación / Abonos):**
   - Creación de cuentas de cobro asociadas a clientes (`invoice_number`, `total_amount`, saldo pendiente).
   - Registro de pagos parciales/totales con validación anti-sobrepago en el backend.
   - Exportación de documentos financieros con **`PdfReportService`** (`jsPDF` + `jspdf-autotable`).

## Seguridad de UX y Modales de Confirmación

Todas las acciones destructivas (eliminar servicios, clientes o cuentas de cobro) reemplazan los diálogos nativos del navegador (`confirm`/`alert`) por **modales monocromáticos integrados** con:
- Resumen explícito del registro a eliminar (nombre, número de cuenta de cobro o monto).
- Estado de carga deshabilitado durante la petición HTTP para evitar dobles envíos.
- Retroalimentación visual inmediata y sincronización reactiva de listas y totales.

## Experiencia Móvil

El diseño móvil de `dash-finances` adapta cada sección a pantallas angostas:
- Navegación superior con pestañas desplazables horizontalmente sin desbordamiento.
- Reemplazo de tablas densas por tarjetas estructuradas con jerarquía clara de título, estado, monto tabular y barra de acciones.
- Caché local controlada (`portalink_cached_finances`) que se purga automáticamente al cerrar sesión.

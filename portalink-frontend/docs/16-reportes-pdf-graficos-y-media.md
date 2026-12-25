# 16. Reportes PDF, Gráficos Analíticos y Optimización de Media

## Generación de Documentos PDF (`PdfReportService`)

`src/app/services/pdf-report.service.ts` construye documentos comerciales y financieros directamente en el cliente usando **`jsPDF ^4.2.1`** y **`jspdf-autotable ^5.0.8`** sin sobrecargar el servidor:

- **Cuentas de Cobro:** encabezado corporativo, numeración (`invoice_number`), datos del cliente, tabla de conceptos con totales y estado de abonos/saldo pendiente.
- **Propuestas Comerciales:** generadas desde la sección de servicios de `dash-finances`, con descripción de entregables, inversión, condiciones comerciales y branding monocromático limpio.
- **Resúmenes Financieros:** exportación tabular de movimientos filtrados por rango de fechas.

## Visualización de Datos (`Chart.js` + `ng2-charts`)

- **`chart.js ^4.5.1` + `ng2-charts ^10.0.0`** impulsan las gráficas del módulo de finanzas y métricas de actividad.
- Paleta adaptativa según `theme` (`'light' | 'dark'`) para mantener legibilidad en ejes, grillas y tooltips.
- Redimensionamiento responsivo (`responsive: true`, `maintainAspectRatio: false`) adaptado a contenedores móviles y escritorio.

## Optimización de Imágenes (`ImageOptimizerService`)

`src/app/services/image-optimizer.service.ts` optimiza los activos alojados en Cloudinary:

- **`getCachedOrOriginal(url, width, quality)`:** inyecta transformaciones dinámicas (`f_auto`, `q_auto`, `w_<px>`) y reutiliza la URL transformada en memoria para evitar recomputaciones en cada ciclo de detección de cambios.
- **Separación de privacidad de medios:**
  - **Imágenes públicas** (portafolio, avatar, banners de proyectos): servidas desde Cloudinary con `loading="lazy"` y `draggable="false"`.
  - **Imágenes privadas de apuntes** (Biblioteca): nunca se envían a Cloudinary; se cargan y sirven desde el almacenamiento privado cifrado de Laravel.

# 18. Rendimiento, Lazy Loading y Guía de UX Móvil

## Estrategias de Rendimiento

- **Code Splitting por Ruta (`loadComponent`):** las 20+ rutas de `app.routes.ts` se dividen en chunks independientes; el visitante que entra a `/` o `/cv-digital-software-enginering` no descarga el código de `/admin`, `Chart.js` ni `jsPDF`.
- **Carga Diferida de Medios:** imágenes de proyectos y tarjetas utilizan `loading="lazy"` y dimensiones transformadas vía `ImageOptimizerService`.
- **Aceleración por GPU en Animaciones:** carruseles y transiciones emplean `translate3d(...)` y `will-change: transform` evitando *layout thrashing*.
- **Estabilidad Tipográfica:** contadores dinámicos (`01 / 07`, `11h 58m 42s`, totales monetarios) aplican `font-variant-numeric: tabular-nums` para evitar reflujos horizontales.

## Estándares de Experiencia Móvil

| Área | Implementación |
|---|---|
| **Safe Areas (iOS/Android)** | `padding-top: calc(env(safe-area-inset-top, 0px) + 0.45rem)` en encabezados móviles |
| **Navegación del Dashboard** | Sidebar lateral tipo *drawer* monocromático con cierre táctil fuera del panel |
| **Finanzas en Móvil** | Pestañas deslizables y tarjetas apiladas en lugar de tablas de múltiples columnas |
| **Biblioteca en Móvil** | Encabezado compacto con botón volver, título truncado y `px-2 scroll-px-2` en carruseles |
| **Carrusel de Proyectos** | `touch-action: pan-y` con bloqueo de eje para distinguir scroll vertical de swipe horizontal |
| **Accesibilidad Táctil** | Controles interactivos con área mínima `36px–40px` (`w-9 h-9`, `w-10 h-10`) y feedback `active:scale-95` |

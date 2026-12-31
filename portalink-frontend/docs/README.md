# Documentación del Frontend — PortaLink (`portalink-frontend`)

Índice técnico completo de la aplicación SPA construida en **Angular 21**, **TypeScript 5.9** y **Tailwind CSS 3.4**.

## Guías Disponibles

| # | Documento | Contenido |
|---|---|---|
| 01 | [Arquitectura del Frontend](./01-arquitectura-frontend.md) | Stack tecnológico, estructura de directorios, diagrama de capas y scripts |
| 02 | [Enrutamiento, Guards e Interceptores](./02-enrutamiento-guards-interceptores.md) | Tabla de rutas lazy-loaded, `authGuard` por rol y `authInterceptor` |
| 03 | [Autenticación y Temporizador de Sesión](./03-autenticacion-y-temporizador-sesion.md) | Tokens opacos Laravel Sanctum, sync vía `/auth/verify` y `SessionTimerService` |
| 04 | [Páginas Públicas y CV Digital](./04-paginas-publicas-y-cv.md) | Portafolio de proyectos, CV interactiva, `/links`, planes y footer |
| 05 | [Sistema de Diseño y Temas](./05-sistema-diseno-y-temas.md) | Estética monocromática, modo claro/oscuro y diseño responsive |
| 06 | [Dashboard Administrativo](./06-dashboard-administrativo.md) | Shell `/admin`, sidebar, barra superior contextual y mapa de módulos |
| 07 | [Módulo de Finanzas UI](./07-modulo-finanzas-ui.md) | Resumen, clientes, servicios, cuentas de cobro, PDF y modales seguros |
| 08 | [Módulo de Biblioteca UI](./08-modulo-biblioteca-ui.md) | Carpetas, cuadernos, editor de bloques cifrados y Copiloto IA |
| 09 | [Itinerario, Rotbot y Perfil](./09-itinerario-rotbot-y-perfil.md) | Calendario, rachas, tutor de voz Rotbot y espacio `/perfil` |
| 10 | [Capa de Servicios y Estado](./10-capa-servicios-y-estado.md) | Catálogo de los 23 servicios singleton y entornos de ejecución |
| 11 | [Diagrama de Componentes y Clases](./11-diagrama-componentes-y-clases.md) | Árbol jerárquico standalone y diagrama de clases Mermaid (Core & Dashboard) |
| 12 | [Modelos de Datos e Interfaces](./12-modelos-datos-e-interfaces.md) | Contratos TypeScript de Auth, Finanzas, Biblioteca, CV y catálogo |
| 13 | [Componentes Compartidos, Pipes y Directivas](./13-componentes-compartidos-pipes-directivas.md) | Navbar, Footer, Contact, modales IA, `markdown-pipe` y animaciones de ruta |
| 14 | [Arquitectura de IA, Voz y Chat](./14-arquitectura-ia-voz-y-chat.md) | Flujos STT → LLM → TTS, Rotbot, Centro de Comando y Copiloto IA |
| 15 | [Carruseles, Gestos y Animaciones](./15-carruseles-gestos-y-animaciones.md) | Física de arrastre 1:1, rubber-band, bloqueo de eje móvil y AOS |
| 16 | [Reportes PDF, Gráficos y Media](./16-reportes-pdf-graficos-y-media.md) | `PdfReportService` (jsPDF), Chart.js adaptativo y `ImageOptimizerService` |
| 17 | [Seguridad Cliente y Almacenamiento](./17-seguridad-cliente-y-almacenamiento.md) | Inventario `localStorage`, purga en logout, anti-XSS y privacidad |
| 18 | [Rendimiento, Lazy Loading y Móvil](./18-rendimiento-lazy-loading-y-movil.md) | Code splitting por ruta, `safe-area-inset-top`, drawers y gestos táctiles |
| 19 | [Testing, Build y Despliegue CI/CD](./19-testing-build-y-despliegue-cicd.md) | `ngc`, pruebas unitarias, entornos y pipeline GitHub Pages (`deploy.yml`) |
| 20 | [Pizarra de Arquitectura de Software](./20-pizarra-arquitectura-software.md) | Motor SVG propio, 19 formas en 5 secciones, pantalla completa, `Ctrl+C/V` y cifrado |

## Documentación Relacionada

- **Backend Laravel 12:** [`../../backend-laravel/docs/README.md`](../../backend-laravel/docs/README.md)
- **Integración Full-Stack:** [`../../docs/arquitectura-fullstack-integracion.md`](../../docs/arquitectura-fullstack-integracion.md)

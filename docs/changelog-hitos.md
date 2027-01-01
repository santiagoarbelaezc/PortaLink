# Changelog y Hitos de Ingeniería — PortaLink

Resumen cronológico de los hitos arquitectónicos, funcionales y de seguridad consolidados en la plataforma.

## Diciembre 2026 — Pizarra de Arquitectura, Pulido UI y Documentación Integral

- **Pizarra de Arquitectura de Software en `dash-library`:**
  - Motor vectorial propio sin dependencias (`SVG + Pointer Events + OnPush`) con persistencia cifrada `:::architecture ... :::`.
  - Paleta ampliada a **19 componentes en 5 secciones desplegables** con buscador instantáneo, pantalla completa real (`document.body`) con paneles negros `#0a0a0a` y lienzo blanco `#ffffff`, atajos `Ctrl+C / Ctrl+V / Ctrl+D / Ctrl+Z / Ctrl+Y`, exportación `.svg` y prueba de integración en `LibraryTest` (`11/11`).
- **Menús de formato y accesos rápidos:**
  - Rediseño con fondo 100% sólido monocromático en el desplegable superior (`DashAiSearchComponent`) y en el menú individual de cada bloque (`DashLibraryComponent`), sumando **Arquitectura** con atajo `P`.
- **Sincronización de portafolio (`/`, `/cv-digital-software-enginering`, `/prototipos`):**
  - Carrusel interactivo en CV Web con tarjetas completamente clicables y arrastre horizontal 1:1 con física elástica, velocidad y bloqueo de eje móvil.
  - Sincronización de las 7 imágenes hero de proyectos en `/prototipos` y protagonismo de **Plaxtilíneas**.
- **Temporizador de Sesión Sanctum:**
  - `GET /api/auth/verify` expone `expires_at` y `expires_in`; `SessionTimerService` sincroniza sesiones opacas en vivo con barra de progreso de `2px` y tooltip de hora de expiración.
- **Rediseño Monocromático del Dashboard, Perfil y Footer:**
  - Barra superior, sidebar, `/perfil` a ancho completo (`max-w-[1440px]`), modales seguros de eliminación en Finanzas y footer con botón directo a `/links`.
- **Cutover a Producción Laravel 12 + Endurecimiento de Seguridad:**
  - Migración completa del pipeline CI/CD (`.github/workflows/deploy-backend.yml`) y `api-gateway/` de `backend-php/` a `backend-laravel/` con plataforma Composer fijada a `PHP 8.3.0`.
  - Auditoría de seguridad aprobada (`SecurityHeaders`, CORS con credenciales, política de 8+ caracteres, borrado en cascada, cuotas TTS y `68` pruebas PHPUnit).
- **Documentación Técnica Completa:**
  - 20 guías del frontend (`portalink-frontend/docs/`), 15 guías del backend (`backend-laravel/docs/`) y 5 guías full-stack/operativas (`docs/`).

# 01. Arquitectura del Frontend (`portalink-frontend`)

## Visión General

`portalink-frontend` es una aplicación **Single-Page Application (SPA)** construida con **Angular 21** (arquitectura 100% *standalone components*, sin `NgModule`), **TypeScript 5.9**, **Tailwind CSS 3.4** y **RxJS 7.8**. Combina un sitio público editorial (portafolio de proyectos, hoja de vida digital, enlaces rápidos, planes y vistas legales) con una **Consola Administrativa** privada orientada a productividad personal, finanzas, biblioteca cifrada y asistentes de IA.

## Stack Tecnológico

| Capa | Tecnología | Versión | Propósito |
|---|---|---|---|
| Framework UI | Angular (`@angular/core`, `@angular/router`) | `^21.2.18` | Componentes standalone, Signals, lazy loading |
| Lenguaje | TypeScript | `~5.9.0` | Tipado estricto y modelos de dominio |
| Estilos | Tailwind CSS + PostCSS + Autoprefixer | `^3.4.19` | Sistema de diseño monocromático y responsive |
| Estado Reactivo | Angular Signals + RxJS | `~7.8.0` | Estado de sesión, temporizador, flujos HTTP |
| Visualización | Chart.js + `ng2-charts` | `^4.5.1` / `^10.0.0` | Métricas y gráficos financieros |
| Exportación PDF | `jspdf` + `jspdf-autotable` | `^4.2.1` / `^5.0.8` | Cuentas de cobro, propuestas comerciales y reportes |
| Animaciones | `@angular/animations` + `aos` | `^21.2.18` / `^2.3.4` | Transiciones de ruta y entrada en scroll |
| UI Primitives | `@angular/cdk` | `^21.0.0` | Drag-and-drop y utilidades de accesibilidad |

## Estructura de Directorios

```text
portalink-frontend/src/app/
├── app.component.*          # Shell raíz (navbar condicional, router-outlet, loader global)
├── app.config.ts            # Proveedores globales (Router, HttpClient + authInterceptor, Animations)
├── app.routes.ts            # Árbol de rutas con lazy loading por componente
├── core/
│   ├── guards/
│   │   └── auth.guard.ts            # Protección de /admin y /perfil + control de rol
│   └── interceptors/
│       └── auth.interceptor.ts      # Inyección Bearer token y manejo global de 401/403
├── models/
│   └── interfaces.ts                # Contratos TypeScript compartidos
├── pages/                           # Vistas de nivel de ruta (públicas y privadas)
│   ├── proyectos/, cv-web/, link/, planes/, disenos/, certificados/
│   ├── login/, verify-email/, forgot-password/, reset-password/
│   ├── perfil/, admin/, rotbot/
│   └── terminos-condiciones/, politica-privacidad/, tratamiento-datos/, deslinde-ia/
├── components/
│   ├── navbar/, footer/, carrusel-destacados/, ...
│   └── dashboard/                   # Módulos internos de /admin
│       ├── dash-home/, dash-finances/, dash-library/, dash-itinerary/
│       ├── dash-rotbot/, dash-messages/, dash-users/, dash-config/
│       ├── dash-db-viewer/, dash-ai-search/, dash-streak-modal/
├── services/                        # 23 servicios inyectables (providedIn: 'root')
├── pipes/                           # Pipes de formateo reutilizables
└── shared/                          # Componentes y utilidades compartidas
```

## Diagrama de Capas

```mermaid
flowchart TB
    Browser["Navegador (SPA Angular 21)"]
    Shell["AppComponent + Router"]
    Guards["authGuard"]
    Pages["Pages Públicas & /admin /perfil"]
    Dash["Dashboard Modules (dash-*)"]
    Services["Services Layer (Auth, Finance, Library, Itinerary, AI)"]
    Interceptor["authInterceptor (Bearer + 401/403)"]
    API["Laravel 12 API (/api/*)"]

    Browser --> Shell
    Shell --> Guards
    Guards --> Pages
    Pages --> Dash
    Pages --> Services
    Dash --> Services
    Services --> Interceptor
    Interceptor --> API
```

## Scripts de Desarrollo y Build

```bash
# Servidor local en http://localhost:4201 (sin HMR)
npm start

# Compilación de producción (dist/portalink-frontend/browser)
npm run build

# Validación de tipos y plantillas Angular sin emitir archivos
./node_modules/.bin/ngc --noEmit -p tsconfig.app.json

# Pruebas unitarias de renderizado Markdown del copiloto
npm run test:copilot
```

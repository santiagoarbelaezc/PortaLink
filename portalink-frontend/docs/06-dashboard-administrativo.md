# 06. Dashboard Administrativo (`/admin`)

## Arquitectura del Shell (`AdminComponent`)

`src/app/pages/admin/admin.component.ts` actúa como contenedor principal de la consola administrativa. Gestiona:

- **Navegación por pestañas (`activeTab`):** conmuta de forma fluida entre los 10 módulos internos sin recargar la página.
- **Sidebar monocromático colapsable:** agrupado en **Navegación** (Inicio, Finanzas, Biblioteca, Calendario, Mensajes, Usuarios) y **Herramientas** (Rotbot IA, Visor BD, Configuración), rematado por una tarjeta minimalista de usuario con monograma, nombre, rol y cierre de sesión.
- **Estado de tema centralizado:** propaga `[theme]` (`'light' | 'dark'`) a todos los componentes hijos `dash-*`.

## Barra Superior (`DashAiSearchComponent`)

`src/app/components/dashboard/dash-ai-search/dash-ai-search.component.ts` funciona como barra superior contextual adaptable a tres modos:

1. **Modo Estándar (tabs generales):**
   - Izquierda: botón de colapso del sidebar + breadcrumb `CONSOLA / <Sección Activa>`.
   - Derecha: botón **Ver sitio** (`/`), indicador **Sesión** con reloj, cuenta regresiva tabular, tooltip de hora de expiración y barra de progreso integrada de `2px`, separador vertical, chip interactivo de usuario (abre `Configuración`) y conmutador de tema claro/oscuro.
2. **Modo Biblioteca — Vista de Apuntes (`activeTab === 'library' && isNotesView`):**
   - Izquierda: breadcrumbs clicables (`Biblioteca / Carpeta / Cuaderno`) y botón volver en móvil.
   - Derecha: barra contextual minimalista para transformar el bloque activo del editor (encabezados, listas, código, citas, duplicar y eliminar).
3. **Modo Rotbot (`activeTab === 'rotbot'`):**
   - Izquierda: identidad `Rotbot IA · Coach de Idiomas & Tutor Inteligente`.
   - Derecha: control rápido de silenciado/activación de voz (`Voz activa` / `Mudo`).

## Mapa de Módulos del Dashboard

| Pestaña | Componente | Función Principal |
|---|---|---|
| `dashboard` | `DashHomeComponent` | Centro de comando, resumen ejecutivo y consultas IA |
| `finances` | `DashFinancesComponent` | Ingresos, egresos, clientes, servicios, cuentas de cobro y PDF |
| `library` | `DashLibraryComponent` | Carpetas, cuadernos y editor de bloques cifrados + Copiloto IA |
| `itinerary` | `DashItineraryComponent` | Calendario de tareas, recordatorios por correo y rachas |
| `rotbot` | `DashRotbotComponent` | Tutor conversacional en inglés con voz y reconocimiento |
| `messages` | `DashMessagesComponent` | Bandeja de mensajes recibidos desde el sitio público |
| `users` | `DashUsersComponent` | Gestión de cuentas registradas, roles y eliminación en cascada |
| `config` | `DashConfigComponent` | Parámetros del sistema y configuración de perfil |
| `db-viewer` | `DashDbViewerComponent` | Inspección segura de registros y diagnóstico |
| *(modal)* | `DashStreakModalComponent` | Visualización de racha diaria de actividad |

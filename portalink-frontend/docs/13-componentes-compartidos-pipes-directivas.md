# 13. Componentes Compartidos, Pipes y Directivas

## Componentes Globales (`src/app/components/`)

Además de los módulos privados bajo `components/dashboard/`, el frontend incluye **10 bloques reutilizables** orientados al sitio público y la interacción transversal:

| Componente | Responsabilidad Principal |
|---|---|
| `navbar/` | Barra de navegación pública responsive con estado de sesión, enlaces principales y menú móvil |
| `footer/` | Pie de página editorial con tipografía ampliada, botón directo a `/links` y enlaces legales |
| `hero-design/` | Encabezado visual hero reutilizable para portadas y presentaciones de marca |
| `about/` | Bloque de presentación personal y propuesta de valor profesional |
| `contact/` | Formulario de contacto público conectado a `POST /api/messages/send` con validación |
| `erp-diagram/` | Visualización interactiva de arquitectura de sistemas empresariales |
| `ai-chat-floating/` | Widget flotante de chat IA disponible en el sitio público con gestión de sesión anónima |
| `ai-info-modal/` | Modal informativo de capacidades, límites y transparencia del asistente IA |
| `chat-limit-modal/` | Aviso controlado cuando un usuario alcanza la cuota diaria de consultas IA |
| `cookie-consent/` | Banner de consentimiento de cookies y enlace a política de privacidad |

## Pipes (`src/app/pipes/`)

- **`markdown-pipe.ts`:** transforma respuestas enriquecidas en formato Markdown (negritas, listas, encabezados y bloques de código) en HTML seguro para vistas conversacionales y del copiloto.

## Módulo Compartido (`src/app/shared/`)

- **`route-animations.ts`:** define transiciones suaves de cambio de ruta compatibles con `@angular/animations`, activadas a partir de `data.animation` en `app.routes.ts` (`ProyectosPage`, `CvWebPage`, `AdminPage`, `PerfilPage`, etc.).
- **`directives/`:** directivas de comportamiento reutilizables para mejorar accesibilidad, control de foco e interacciones en formularios y tarjetas.

## Convención de Reutilización

Todos los componentes compartidos son **standalone**, reciben configuración explícita mediante `@Input()` y comunican eventos hacia el padre mediante `@Output()`, evitando acoplamiento rígido con rutas concretas.

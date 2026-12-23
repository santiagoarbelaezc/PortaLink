# 02. Enrutamiento, Guards e Interceptores HTTP

## Tabla de Rutas (`app.routes.ts`)

Todas las vistas de `portalink-frontend` utilizan **lazy loading** mediante `loadComponent`, reduciendo el tamaño del bundle inicial y cargando el dashboard o el editor únicamente cuando el usuario navega hacia esas rutas.

| Ruta | Componente | Guard | `showNavbar` | Descripción |
|---|---|---|---|---|
| `/` | `ProyectosComponent` | Pública | `true` | Página principal con carrusel de proyectos destacados |
| `/proyectos`, `/portfolio` | Redirect → `/` | Pública | — | Alias de compatibilidad hacia la portada |
| `/proyecto/:id`, `/descripcion-proyecto/:id` | `DescripcionProyectoComponent` | Pública | `true` | Detalle individual de cada proyecto |
| `/cv-digital-software-enginering` | `CvWebComponent` | Pública | `true` | Hoja de vida digital interactiva + descarga PDF |
| `/cv-web` | Redirect → `/cv-digital-software-enginering` | Pública | — | Alias corto de la CV web |
| `/links` | `LinkComponent` | Pública | `true` | Hub de enlaces rápidos y perfil profesional |
| `/planes`, `/planes-galeria` | `PlanesComponent`, `PlanesGaleriaComponent` | Pública | `true` | Planes de servicio y galería de prototipos |
| `/prototipos` | `DisenosComponent` | Pública | `true` | Galería de prototipos y diseños UI/UX |
| `/certificados` | `CertificadosComponent` | Pública | `true` | Certificaciones verificables |
| `/rotbot` | `RotbotComponent` | Pública | `false` | Vista inmersiva del tutor conversacional |
| `/login`, `/register` | `LoginComponent` | Pública | `true` | Acceso y registro con CAPTCHA |
| `/verify-email`, `/forgot-password`, `/reset-password` | Flujo de recuperación/verificación | Pública | `false` | Flujos transaccionales de cuenta |
| `/perfil` | `PerfilComponent` | `authGuard` | `false` | Espacio personal del usuario autenticado |
| `/admin` | `AdminComponent` | `authGuard` (rol admin) | `false` | Consola administrativa completa |
| `/terminos`, `/privacidad`, `/tratamiento-datos`, `/deslinde-ia` | Páginas legales | Pública | `true` | Documentos normativos y política de datos |

## Control de Acceso (`authGuard`)

Ubicado en `src/app/core/guards/auth.guard.ts`, implementa `CanActivateFn`:

1. Verifica `authService.hasValidToken()`. Si el token falta o expiró, ejecuta `authService.clearSession(true)` y redirige a `/login?expired=1&returnUrl=<url>`.
2. Si la ruta solicitada contiene `/admin`, inspecciona `authService.currentUser()?.rol`. Si el rol no es `admin` ni `administrador`, redirige automáticamente a `/perfil`.
3. Permite el paso si la sesión y el rol cumplen los requisitos.

## Interceptor HTTP (`authInterceptor`)

Ubicado en `src/app/core/interceptors/auth.interceptor.ts`, implementa `HttpInterceptorFn`:

- **Inyección de credenciales:** lee `authService.getToken()` y clona cada solicitud saliente añadiendo el encabezado `Authorization: Bearer <token>`.
- **Manejo centralizado de expiración (`401` / `403`):**
  - Si la solicitud llevaba encabezado `Authorization` o el usuario está en una ruta protegida (`/admin` o `/perfil`), invoca `authService.handleSessionExpiration()`, limpiando el almacenamiento local y redirigiendo con debounce a `/login?expired=1`.
  - Si ocurre en una vista pública sin token válido, limpia el estado silenciosamente (`clearSession(false)`) sin interrumpir la navegación pública.

```mermaid
sequenceDiagram
    participant C as Componente
    participant I as authInterceptor
    participant A as AuthService
    participant API as Backend Laravel

    C->>I: HttpClient Request
    I->>A: getToken()
    A-->>I: Bearer Sanctum Token
    I->>API: Request + Authorization Header
    alt 200 OK
        API-->>C: Respuesta JSON
    else 401 / 403
        API-->>I: HttpErrorResponse
        I->>A: handleSessionExpiration()
        A-->>C: Redirect /login?expired=1
    end
```

# 03. Autenticación, Tokens Sanctum y Temporizador de Sesión

## Flujo de Autenticación (`AuthService`)

`src/app/services/auth.service.ts` administra el ciclo de vida completo de la sesión contra el backend Laravel 12 con **Sanctum**:

- **Señales reactivas:** `isAuthenticated = signal<boolean>()` y `currentUser = signal<any>()` permiten a cualquier componente reaccionar a cambios de sesión sin suscripciones manuales.
- **Claves de `localStorage`:**
  - `portalink_jwt_token`: almacena el token opaco de Sanctum (`<id>|<secret>`) o JWT legado.
  - `portalink_token_expires_at`: marca de tiempo Unix (segundos) de expiración exacta enviada por el backend (`expires_at` / `expires_in`).
  - `portalink_token_duration`: duración total original del token en segundos (por defecto 12h = `43200s`), usada para calcular el porcentaje de barra de progreso.
  - `portalink_user`: perfil en caché (`id`, `nombre`, `rol`, `email`, `telefono`).
  - `portalink_remembered_account`: cuenta recordada para inicio rápido con contraseña.

## Soporte Dual: Tokens Sanctum y Expiración Sincronizada

A diferencia de los JWT clásicos, los tokens personales de Laravel Sanctum son **opacos** (no contienen payload decodificable en el cliente). Por ello:

1. `isSanctumToken(token)` identifica tokens con formato `/^\d+\|[A-Za-z0-9]+$/`.
2. Al hacer `login`, `register` o `updateProfile`, `storeTokenExpiry(expires_at, expires_in)` persiste la expiración exacta entregada por el servidor.
3. Si el usuario ya tenía un token activo antes de que existiera `portalink_token_expires_at`, `syncSessionExpiry()` consulta `GET /api/auth/verify` y sincroniza `expires_at` y `expires_in` automáticamente sin exigir re-login.
4. `isTokenExpired()` aplica un margen de seguridad de **5 segundos** para evitar condiciones de carrera en peticiones en tránsito.

## Temporizador de Sesión en Vivo (`SessionTimerService`)

`src/app/services/session-timer.service.ts` ejecuta un intervalo de 1 segundo sincronizado con `AuthService`:

| Observable | Tipo | Propósito |
|---|---|---|
| `sessionTimeLeft$` | `BehaviorSubject<number>` | Segundos restantes de la sesión activa |
| `sessionProgress$` | `BehaviorSubject<number>` | Porcentaje restante (`0–100`) para la barra visual del header |
| `sessionExpiresAt$` | `BehaviorSubject<Date \| null>` | Hora exacta de expiración para tooltips |
| `sessionExpired$` | `Subject<void>` | Evento emitido al vencer el tiempo |

- **Reinicio automático:** escucha el evento global `window` `'auth-change'` para limpiar estados previos y reiniciar el contador al iniciar sesión o rotar el token.
- **Cierre seguro al expirar:** al llegar a `0`, detiene el intervalo y ejecuta `authService.handleSessionExpiration()`, limpiando cachés locales (`portalink_cached_finances`, `portalink_copilot_chat`, pestañas de biblioteca) y redirigiendo a `/login?expired=1`.

```mermaid
flowchart LR
    Login["POST /api/auth/login"] --> Store["Guardar token + expires_at + duration"]
    Store --> Event["Dispatch 'auth-change'"]
    Event --> Timer["SessionTimerService (1s)"]
    Timer -->|Falta expires_at| Verify["GET /api/auth/verify"]
    Verify --> Store
    Timer -->|timeLeft > 0| UI["Header: reloj + barra 2px + tooltip"]
    Timer -->|timeLeft <= 0| Expire["handleSessionExpiration() -> /login?expired=1"]
```

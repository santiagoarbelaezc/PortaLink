# 05. Autenticación, Sesiones Sanctum y Seguridad RBAC

## 1. Modelo Híbrido de Autenticación (Sanctum 4)

PortaLink Laravel soporta **dos modos simultáneos** de autenticación a través de `laravel/sanctum` y `$middleware->statefulApi()` en `bootstrap/app.php`:

1. **Bearer Token (`POST /api/auth/login`)**: emite un token personal en `personal_access_tokens` con expiración configurable (`SANCTUM_EXPIRATION`, por defecto 720 minutos = 12 horas). Ideal para clientes móviles, pruebas API o integraciones.
2. **Sesión SPA por Cookie (`POST /api/auth/session/login`)**: inicia sesión web sobre cookies cifradas (`SESSION_DRIVER=database`, `SESSION_ENCRYPT=true`, `SESSION_LIFETIME=30` min, `SESSION_EXPIRE_ON_CLOSE=true`) para dominios listados en `SANCTUM_STATEFUL_DOMAINS`. Necesario para cargar imágenes privadas de biblioteca mediante `<img src="/api/library/images/{uuid}">`.

## 2. Flujo de Autenticación y Expiración Absoluta

```mermaid
sequenceDiagram
    actor U as Usuario (SPA)
    participant A as AuthController
    participant M as EnforceSessionLifetime
    participant R as EnsureAdministrator
    participant DB as MySQL (usuarios / sessions)

    U->>A: GET /api/auth/captcha
    A-->>U: { captchaId, question/image }
    U->>A: POST /api/auth/session/login (email, password)
    A->>DB: Verifica intentos recientes (login_attempts)
    A->>DB: Valida credenciales (Bcrypt 12 rounds) y verified=true
    A->>DB: Crea sesión + auth_absolute_expires_at (+AUTH_SESSION_MAX_HOURS)
    A-->>U: 200 OK + Cookie de sesión cifrada

    U->>M: GET /api/config (con Cookie o Bearer)
    M->>M: ¿now() >= auth_absolute_expires_at?
    alt Sesión expirada
        M->>DB: logout() + invalidate() + regenerateToken()
        M-->>U: 401 { valid: false, message: "La sesión expiró..." }
    else Sesión vigente
        M->>R: Valida $user->isAdministrator()
        alt Rol != admin/administrador
            R-->>U: 403 { message: "No tienes permisos de administrador." }
        else Administrador
            R-->>U: 200 OK (respuesta del controlador)
        end
    end
```

## 3. Middlewares Personalizados

### `EnforceSessionLifetime`
- Ubicación: `app/Http/Middleware/EnforceSessionLifetime.php`.
- Verifica la clave de sesión `auth_absolute_expires_at` (calculada con `AUTH_SESSION_MAX_HOURS`, por defecto 12h).
- Incluso si el usuario mantiene actividad continua, al superar el límite absoluto cierra la sesión (`Auth::guard('web')->logout()`), invalida la sesión, regenera el token CSRF y responde `401`.

### `EnsureAdministrator`
- Ubicación: `app/Http/Middleware/EnsureAdministrator.php`.
- Valida `User::isAdministrator()`, que acepta únicamente los roles `admin` o `administrador` (case-insensitive).
- Protege:
  - Gestión de usuarios (`/api/auth/users`, cambio de rol y eliminación).
  - Configuración global (`/api/config`, `/api/config/settings`).
  - Bandeja administrativa de mensajes (`/api/messages` GET/PUT/DELETE).
  - Subida de imágenes públicas a Cloudinary (`/api/integrations/public-images`).

## 4. Controles Anti-Abuso y Verificación

| Control | Implementación |
|---|---|
| **CAPTCHA** | `GET /api/auth/captcha` (`throttle:20,1`) para prevenir registros automatizados |
| **Fuerza bruta** | Registro de intentos fallidos en `login_attempts` indexado por `(email, attempted_at)` e `(ip_address, attempted_at)` |
| **Rate Limiting** | `login`: `20/min`, `register`: `10/min`, `resend-verification`: `5/min`, `forgot-password`: `5/min`, `reset-password`: `10/min`, `messages/send`: `5/min` |
| **Verificación de correo** | Tabla `email_verifications` + `EmailVerificationLink` Notification con expiración y bandera `used` |
| **Recuperación de contraseña** | Tabla `password_resets` + `PasswordResetLink` Notification de un solo uso |
| **Hashing de contraseñas** | Bcrypt con `BCRYPT_ROUNDS=12` y cast `'password' => 'hashed'` en `User` |

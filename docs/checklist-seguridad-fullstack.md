# Checklist de Seguridad Full-Stack — PortaLink

Guía de verificación de seguridad para auditorías, lanzamientos y revisiones de código en `backend-laravel/` y `portalink-frontend/`.

## 1. Autenticación, Sesiones y Control de Acceso

- [x] **Tokens Sanctum con expiración:** `SANCTUM_EXPIRATION=720` (12 horas) y revocación inmediata en logout y cambio de contraseña.
- [x] **Expiración absoluta de sesión SPA:** `EnforceSessionLifetime` exige re-autenticación al vencer `auth_absolute_expires_at`.
- [x] **RBAC estricto:** middleware `EnsureAdministrator` en rutas de usuarios, configuración global, moderación de mensajes y subida pública a Cloudinary.
- [x] **Política de contraseñas:** mínimo 8 caracteres con mayúscula, dígito y carácter especial; hashing Bcrypt de 12 rondas.
- [x] **Anti-abuso:** CAPTCHA de un solo uso en registro y rate limiting en login, registro, recuperación de contraseña y contacto.
- [x] **Eliminación en cascada:** `AuthController::deleteUser()` purga finanzas, itinerario, sitios, chat, biblioteca cifrada, tokens y sesiones dentro de transacción.

## 2. Criptografía y Privacidad de Datos

- [x] **Bóveda de Biblioteca (`ENCv1:`):** apuntes y bloques `:::architecture` cifrados en reposo con AES-256-GCM (`LIBRARY_VAULT_KEY`, fail-closed).
- [x] **Imágenes privadas:** almacenadas cifradas en `storage/app/private/library/` y servidas por UUID únicamente al propietario (nunca subidas a Cloudinary público).
- [x] **Cifrado Financiero (`FINv1:`):** campos sensibles de clientes cifrados con clave dedicada (`FINANCE_VAULT_KEY`).
- [x] **Redacción antes de IA (`SecretRedactor`):** encabezados `Authorization`, claves PEM, JWT y API keys se redactan antes de invocar Groq o Gemini.
- [x] **Cuotas diarias en voz e IA:** `RobotChatController` y chat anónimo aplican límites diarios y longitud máxima.

## 3. Infraestructura HTTP y Cliente SPA

- [x] **Encabezados de seguridad (`SecurityHeaders`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` y `HSTS` en HTTPS.
- [x] **CORS restrictivo:** lista blanca explícita de orígenes en `config/cors.php` con `supports_credentials = true`.
- [x] **Código fuera de `public_html`:** en Hostinger, `backend-laravel-portalink/` vive fuera de la raíz web pública; solo `api-gateway/` es accesible vía HTTP.
- [x] **Higiene de secretos:** `.env` ignorado en Git; producción inyectada exclusivamente mediante secreto `LARAVEL_ENV` en GitHub Actions.
- [x] **Higiene del navegador:** `AuthService.clearSession()` purga tokens, cachés financieras, estado de copiloto y pestañas de biblioteca al cerrar sesión o vencer el temporizador.
- [x] **Prevención XSS:** sanitización en `ContentEditableDirective`, `CopilotMarkdownService` y `markdown-pipe.ts`.

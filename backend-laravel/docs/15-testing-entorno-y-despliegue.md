# 15. Testing, Variables de Entorno y Guía de Cutover a Producción

## 1. Matriz de Pruebas Automatizadas (PHPUnit 12)

La suite de pruebas en `backend-laravel/tests/` ejecuta contra SQLite en memoria (sin requerir MySQL ni credenciales reales de terceros, simulando proveedores externos mediante `Http::fake()`).

### Pruebas de Integración (`tests/Feature/`)

| Archivo de Prueba | Dominio Verificado |
|---|---|
| `HealthTest.php` | Disponibilidad de `GET /api/health` |
| `AuthTest.php` | Registro, CAPTCHA, login Bearer/Cookie, expiración absoluta, RBAC admin, verificación y reset de contraseña |
| `LibraryTest.php` | Carpetas, cuadernos, reordenamiento, páginas cifradas `ENCv1:`, búsqueda, imágenes privadas UUID y `validate-code` |
| `FinanceTest.php` | Clientes cifrados `FINv1:`, servicios, propuestas, facturas, abonos, transacciones, dashboard y aislamiento por usuario |
| `ItineraryTest.php` | Tareas, vistas `week`/`today`, toggle, notificaciones y envío de recordatorios |
| `SiteAndMessagesTest.php` | Publicación de sitios por slug, envío público de contacto y moderación admin |
| `ChatAiTest.php` | Chat público/autenticado, cuotas diarias, failover Groq → Gemini y `ChatAdminController` |
| `CommandCenterTest.php` | Consultas texto/audio, actividad reciente, radar y sugerencias |
| `IntegrationMediaTest.php` | Subida firmada a Cloudinary, TTS ElevenLabs y STT Whisper/Gemini |
| `SystemConfigTest.php` | Lectura/escritura de `system_settings` restringida a administradores |
| `SecurityHardeningTest.php` | Encabezados globales de seguridad, CORS, política de contraseñas, cascada de borrado y cuotas TTS |

### Pruebas Unitarias (`tests/Unit/`)

| Archivo de Prueba | Componente Verificado |
|---|---|
| `LibraryVaultCipherTest.php` | Cifrado/descifrado `ENCv1:`, rotación con `LIBRARY_VAULT_LEGACY_KEY` y detección de manipulación GCM |
| `FinanceCipherTest.php` | Cifrado/descifrado `FINv1:`, retrocompatibilidad `ENCv1:` y validación fail-closed de clave |
| `SecretRedactorTest.php` | Redacción de claves privadas PEM, JWT, API keys, URIs con contraseña y variables sensibles |

### Ejecución Local

```powershell
cd backend-laravel
php artisan test
```

## 2. Referencia de Variables de Entorno Críticas (`.env`)

| Grupo | Variables Requeridas | Notas |
|---|---|---|
| **Aplicación** | `APP_KEY`, `APP_ENV`, `APP_DEBUG=false`, `APP_URL`, `FRONTEND_URL` | `APP_KEY` generado con `php artisan key:generate` |
| **Base de Datos** | `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Compatible con el esquema MySQL de Hostinger |
| **Sanctum & Sesión** | `SESSION_DRIVER=database`, `SESSION_ENCRYPT=true`, `SESSION_SECURE_COOKIE=true` (prod), `SANCTUM_STATEFUL_DOMAINS`, `SANCTUM_EXPIRATION=720`, `AUTH_SESSION_MAX_HOURS=12` | Incluir dominio real del frontend en `SANCTUM_STATEFUL_DOMAINS` |
| **Criptografía** | `LIBRARY_VAULT_KEY`, `LIBRARY_VAULT_LEGACY_KEY` (opcional en transición), `FINANCE_VAULT_KEY` | Claves independientes >= 32 caracteres aleatorios |
| **IA (LLM)** | `GROQ_API_KEY_PRIMARY` (y pool opcional), `GROQ_MODEL`, `GROQ_CODE_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL` | Failover automático Groq → Gemini |
| **Voz y Media** | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_PUBLIC_FOLDER` | `CLOUDINARY_*` solo para imágenes públicas |
| **Correo (SMTP)** | `MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Requerido para verificación, reset y recordatorios |

## 3. Plan de Transición (Cutover) y Reversión

### Checklist Pre-Cutover
1. Generar respaldo completo (`mysqldump`) de la base de datos de producción.
2. Configurar el `.env` de producción de `backend-laravel/` con las claves independientes (`LIBRARY_VAULT_KEY`, `LIBRARY_VAULT_LEGACY_KEY`, `FINANCE_VAULT_KEY`).
3. Ejecutar `composer install --no-dev --optimize-autoloader` y `php artisan migrate --force` (todas las migraciones son idempotentes).
4. Ejecutar `php artisan config:cache && php artisan route:cache`.
5. Validar `GET /api/health`, login SPA/Bearer, lectura de notas `ENCv1:` y facturas existentes.
6. Actualizar `api-gateway/` y `.github/workflows/deploy-backend.yml` para apuntar a `backend-laravel/public/index.php`.

### Plan de Reversión (Rollback)
- Dado que ninguna migración de `backend-laravel/` elimina tablas ni columnas usadas por `backend-php/`, el rollback inmediato consiste únicamente en **reapuntar el gateway (`api-gateway/`) de vuelta a `backend-php/index.php`**.
- **Nota**: si durante la ventana en Laravel se crearon registros cifrados con `FINv1:` o imágenes privadas en `storage/app/private/library/`, estos requieren `backend-laravel/` para ser descifrados.

## 4. Pipeline CI/CD Activo en Producción (Hostinger + GitHub Actions)

El cutover de `backend-php/` a `backend-laravel/` se encuentra activo en `.github/workflows/deploy-backend.yml`:

- **Compatibilidad PHP 8.3:** `composer.json` fija `"config": { "platform": { "php": "8.3.0" } }` para mantener `composer.lock` compatible con Hostinger (`PHP 8.3.x`), bloqueando dependencias `symfony/*` en `v7.4.x`.
- **Gate de Pruebas CI:** antes de desplegar, GitHub Actions ejecuta `composer install` y la suite completa de `php artisan test` (67 pruebas / 488+ aserciones). Si alguna falla, el despliegue se cancela.
- **Despliegue fuera de `public_html`:** sincroniza `backend-laravel/` hacia `./backend-laravel-portalink/` mediante `rsync` sobre SSH y despliega el puente `api-gateway/` (`index.php` + `.htaccess`) dentro de `./public_html/api-gateway/`.
- **Secretos de GitHub requeridos:** `SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_PASSWORD` y `LARAVEL_ENV` (archivo `.env` de producción inyectado de forma segura sin commitear credenciales).
- **Post-despliegue y Health Check:** ejecuta `php artisan migrate --force`, reconstruye cachés (`config:cache`, `route:cache`) y verifica `https://colchonesdistricol.com/api-gateway/health`.
- **Entorno local Windows:** `start-backend.bat` inicia `php artisan serve --port=8081` sobre `backend-laravel/` (conservando `start-backend-php.bat` como respaldo legado).

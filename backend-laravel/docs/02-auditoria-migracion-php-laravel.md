# 02. Auditoría de Migración: `backend-php` → `backend-laravel`

## 1. Conclusión Ejecutiva

La migración funcional de código desde `backend-php/` hacia `backend-laravel/` está **100% completa** a nivel de dominios, controladores, endpoints REST, persistencia y pruebas automatizadas.

- **Controladores heredados activos en `backend-php/`**: 11 activos (`StreakController` ya estaba marcado `@deprecated` y vacío).
- **Controladores migrados en `backend-laravel/`**: 12 (`IntegrationController` fue extraído como nuevo controlador dedicado para imágenes públicas en Cloudinary).
- **Rutas de negocio migradas**: 100% de paridad en Auth, Chat IA, Robot/Voz, Centro de Comando, Itinerario, Finanzas, Configuración, Mensajes, Sitios de Usuario y Biblioteca, más mejoras de seguridad y nuevos endpoints (`session/login`, `reorder`, `images/{uuid}`, `integrations/public-images`).

## 2. Matriz de Paridad por Módulo

| Módulo | `backend-php/` | `backend-laravel/` | Estado | Cambios / Mejoras en Laravel |
|---|---|---|---|---|
| **Salud y Base** | `GET /`, `GET /api/setup-db` | `GET /api/health`, `GET /up`, `php artisan migrate` | ✅ Completo | `setup-db` se reemplaza intencionalmente por migraciones idempotentes (`artisan migrate`). |
| **Autenticación** | `AuthController` (14 rutas) | `AuthController` (16 rutas + `/api/user`) | ✅ Completo | Sanctum 4 (Bearer + Cookie SPA `/session/login`), `EnforceSessionLifetime`, `EnsureAdministrator`, throttling por ruta, Notifications. |
| **Chat & IA** | `ChatController`, `ChatAdminController` (5 rutas) | `ChatController`, `ChatAdminController` (5 rutas) | ✅ Completo | `AiGateway` con failover Groq (multi-key/multi-model) → Gemini, `AiContentSanitizer` + `SecretRedactor`. |
| **Robot & Voz** | `RobotChatController` (4 rutas incl. `/robot_chat.php`) | `RobotChatController` (4 rutas incl. `/robot_chat.php`) | ✅ Completo | `SpeechSynthesizer` (ElevenLabs multi-key) y `AudioTranscriber` (Groq Whisper → Gemini). |
| **Centro de Comando** | `CommandCenterController` (6 rutas) | `CommandCenterController` (6 rutas) | ✅ Completo | Sanitización de contexto y throttling en `query` y `query-audio`. |
| **Itinerario** | `ItineraryController` (11 rutas) | `ItineraryController` (11 rutas) | ✅ Completo | Modelos Eloquent `ItineraryTask` / `ItineraryNotification` + `ItineraryTaskReminder` Notification. |
| **Finanzas** | `FinanceController` (28 rutas) | `FinanceController` (28 rutas) | ✅ Completo | Nuevo `FinanceCipher` (`FINv1:` AES-256-GCM con `FINANCE_VAULT_KEY` dedicada + lectura retrocompatible `ENCv1:`). |
| **Configuración** | `ConfigController` (2 rutas) | `SystemConfigController` (4 rutas: `/config` y `/config/settings`) | ✅ Completo* | **Mejora de seguridad**: `GET /api/config/settings` ahora exige autenticación de administrador (antes era público en PHP). |
| **Mensajes Contacto** | `MessagesController` (7 rutas) | `MessagesController` (7 rutas) | ✅ Completo | Throttling `5,1` en recepción pública y RBAC admin en bandeja. |
| **Sitios de Usuario** | `SiteController` (3 rutas) | `SiteController` (3 rutas) | ✅ Completo | Modelo `UserSite` con cast JSON nativo y validación estricta de `slug` (`[a-z0-9-]+`). |
| **Biblioteca** | `LibraryController` (15 rutas) | `LibraryController` (18 rutas) | ✅ Completo | Añade `PUT /folders/reorder`, `PUT /notebooks/reorder`, almacenamiento privado cifrado de imágenes (`/images/{uuid}`) y `CodeAnalyzer` + `SecretRedactor`. |
| **Integraciones** | Integrado en `LibraryController` | `IntegrationController` (`POST /integrations/public-images`) | ✅ Mejorado | Separa imágenes públicas (Cloudinary, solo admin) de imágenes privadas de estudio (disco cifrado). |
| **Racha Diaria** | `StreakController` (`@deprecated`, vacío) | Omitido deliberadamente | ✅ N/A | Eliminado previamente a petición del usuario. |

## 3. Verificación de Tablas de Base de Datos

| Grupo | Tablas en `backend-php/schema_mysql.sql` | Migración en `backend-laravel/database/migrations/` | Compatibilidad |
|---|---|---|---|
| Usuarios y Auth | `usuarios`, `email_verifications`, `password_resets`, `captchas` | `0001_01_01_000000_create_users_table`, `2026_12_07_151002_create_personal_access_tokens_table`, `2026_12_07_160000_create_auth_support_tables` | Idempotente (`captchas` reemplazado por Cache/Session segura; añade `login_attempts`, `sessions`, `personal_access_tokens`). |
| Biblioteca | `notebook_folders`, `notebook_modules`, `notebook_pages` | `2026_12_07_170000_create_library_tables` | Idempotente + nueva tabla `library_images` (UUID). |
| Sitios y Contacto | `user_sites`, `contact_messages` | `2026_12_07_180000_create_site_and_contact_tables` | Idempotente. |
| Itinerario | `itinerary_tasks`, `itinerary_notifications` | `2026_12_07_190000_create_itinerary_tables` | Idempotente. |
| Finanzas | `finance_clients`, `finance_services`, `finance_software_proposals`, `finance_invoices`, `finance_invoice_items`, `finance_invoice_payments`, `finance_transactions` | `2026_12_07_200000_create_finance_tables` | Idempotente + amplía `finance_clients.tax_id` a `TEXT` para valores cifrados `FINv1:`. |
| Chat e IA | `chat_sessions`, `chat_messages`, `chat_usage_daily`, `dashboard_activity_logs` | `2026_12_07_210000_create_chat_ai_tables` | Idempotente. |
| Configuración | `system_settings` | `2026_12_11_220000_create_system_settings_table` | Idempotente. |

## 4. Puntos de Atención Antes del Cutover a Producción

Aunque el **código del backend está completo**, quedan tareas operativas de transición antes de apagar `backend-php/`:

1. **Verificar `GET /api/config/settings` en el frontend**: en `backend-laravel/` esta ruta requiere sesión de administrador (`EnsureAdministrator`). Confirmar que ninguna vista pública de `portalink-frontend/` dependa de leerla sin autenticación.
2. **Imágenes privadas de Biblioteca (`<img>`)**: `GET /api/library/images/{uuid}` requiere autenticación; si el frontend usa `<img src="...">` directamente, debe operar con sesión SPA por cookie (`POST /api/auth/session/login`) o cargar blobs con Bearer token.
3. **Claves de cifrado en producción**: configurar `LIBRARY_VAULT_KEY`, `LIBRARY_VAULT_LEGACY_KEY` (si hay notas `ENCv1:` cifradas con el antiguo `JWT_SECRET`) y `FINANCE_VAULT_KEY` (>= 32 caracteres).
4. **CI/CD y scripts locales**: `.github/workflows/deploy-backend.yml` y `start-backend.bat` todavía apuntan a `backend-php/` por diseño hasta aprobar el cutover final.

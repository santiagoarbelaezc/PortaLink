# 14. Referencia Completa de Endpoints REST (`/api/*`)

Catálogo consolidado de todas las rutas registradas en `backend-laravel/routes/api.php` (prefijo `/api`).

## 1. Salud del Servicio

| Método | Ruta | Auth / Middleware | Controlador |
|---|---|---|---|
| `GET` | `/api/health` | Público | Closure (`{ ok: true, service: "PortaLink API" }`) |
| `GET` | `/up` | Público | Laravel Health Check (`bootstrap/app.php`) |

## 2. Autenticación y Usuarios (`/api/auth`)

| Método | Ruta | Auth / Throttle | Acción |
|---|---|---|---|
| `GET` | `/api/auth/captcha` | Público · `throttle:20,1` | `AuthController::captcha` |
| `POST` | `/api/auth/register` | Público · `throttle:10,1` | `AuthController::register` |
| `POST` | `/api/auth/login` | Público · `throttle:20,1` | `AuthController::login` |
| `POST` | `/api/auth/session/login` | Público · `throttle:20,1` | `AuthController::sessionLogin` |
| `GET` | `/api/auth/verify-email` | Público · `throttle:20,1` | `AuthController::verifyEmail` |
| `POST` | `/api/auth/resend-verification` | Público · `throttle:5,1` | `AuthController::resendVerification` |
| `POST` | `/api/auth/forgot-password` | Público · `throttle:5,1` | `AuthController::forgotPassword` |
| `POST` | `/api/auth/reset-password` | Público · `throttle:10,1` | `AuthController::resetPassword` |
| `GET` | `/api/auth/verify` · `/api/user` | `auth:sanctum` + `EnforceSessionLifetime` | `AuthController::verify` |
| `POST` | `/api/auth/logout` · `/api/auth/session/logout` | `auth:sanctum` + `EnforceSessionLifetime` | `AuthController::logout` |
| `PUT` | `/api/auth/profile` | `auth:sanctum` + `EnforceSessionLifetime` | `AuthController::updateProfile` |
| `PUT` | `/api/auth/password` | `auth:sanctum` + `EnforceSessionLifetime` | `AuthController::updatePassword` |
| `GET` | `/api/auth/users` | Admin (`EnsureAdministrator`) | `AuthController::users` |
| `PUT` | `/api/auth/users/{id}/role` | Admin (`EnsureAdministrator`) | `AuthController::updateUserRole` |
| `DELETE` | `/api/auth/users/{id}` | Admin (`EnsureAdministrator`) | `AuthController::deleteUser` |

## 3. Chat IA, Centro de Comando y Robot

| Método | Ruta | Auth / Throttle | Acción |
|---|---|---|---|
| `POST` | `/api/chat/send` | Público/Auth · `throttle:10,1` | `ChatController::sendMessage` |
| `GET` | `/api/chat/usage` | Público/Auth · `throttle:30,1` | `ChatController::usage` |
| `DELETE` | `/api/chat/clear` | Público/Auth · `throttle:10,1` | `ChatController::clearHistory` |
| `GET` | `/api/chat/history` | `auth:sanctum` + `EnforceSessionLifetime` | `ChatController::history` |
| `POST` | `/api/admin/chat` | `auth:sanctum` · `throttle:20,1` | `ChatAdminController::handle` |
| `POST` | `/api/robot/chat` · `/api/robot_chat.php` | Público · `throttle:10,1` | `RobotChatController::chat` |
| `POST` | `/api/robot/tts` | Público · `throttle:5,1` | `RobotChatController::generateTts` |
| `POST` | `/api/robot/transcribe` | Público · `throttle:5,1` | `RobotChatController::transcribe` |
| `POST` | `/api/command-center/query` | `auth:sanctum` · `throttle:10,1` | `CommandCenterController::query` |
| `POST` | `/api/command-center/query-audio` | `auth:sanctum` · `throttle:5,1` | `CommandCenterController::queryAudio` |
| `POST` | `/api/command-center/activity` | `auth:sanctum` | `CommandCenterController::logActivity` |
| `GET` | `/api/command-center/suggestions` · `/radar` · `/recent-activities` | `auth:sanctum` | `CommandCenterController` |

## 4. Finanzas (`/api/finance` — `auth:sanctum` + `EnforceSessionLifetime`)

| Método | Ruta | Acción |
|---|---|---|
| `GET` | `/api/finance/dashboard` | `FinanceController::dashboard` |
| `GET/POST/PUT/DELETE` | `/api/finance/clients[/{id}]` | CRUD de clientes cifrados |
| `GET/POST/PUT/DELETE` | `/api/finance/services[/{id}]` | CRUD de servicios |
| `GET/POST/PUT/DELETE` | `/api/finance/software-proposals[/{id}]` | CRUD de propuestas comerciales |
| `GET/POST/PUT/DELETE` | `/api/finance/invoices[/{id}]` | CRUD + detalle de cuentas de cobro |
| `PATCH/PUT` | `/api/finance/invoices/{id}/status` | Cambio de estado de factura |
| `GET/POST` | `/api/finance/invoices/{id}/payments` | Abonos de factura |
| `DELETE` | `/api/finance/invoices/payments/{paymentId}` | Eliminar abono |
| `GET` | `/api/finance/control-summary` | Resumen financiero |
| `GET/POST/PUT/DELETE` | `/api/finance/transactions[/{id}]` | CRUD de transacciones |

## 5. Biblioteca (`/api/library` — `auth:sanctum` + `EnforceSessionLifetime`)

| Método | Ruta | Throttle / Regla | Acción |
|---|---|---|---|
| `GET/POST/PUT/DELETE` | `/api/library/folders[/{id}]` | `whereNumber('id')` | CRUD de carpetas |
| `PUT` | `/api/library/folders/reorder` | — | Reordenamiento de carpetas |
| `GET/POST/PUT/DELETE` | `/api/library/notebooks[/{id}]` | `whereNumber('id')` | CRUD de cuadernos |
| `PUT` | `/api/library/notebooks/reorder` | — | Reordenamiento de cuadernos |
| `GET/POST/PUT/DELETE` | `/api/library/pages[/{id}]` | `whereNumber('id')` | CRUD de páginas cifradas |
| `GET` | `/api/library/search` | — | Buscador global descifrado |
| `GET` | `/api/library/images/{image}` | `whereUuid('image')` | Servir imagen privada |
| `POST` | `/api/library/upload-image` | `throttle:10,1` | Subir imagen privada cifrada |
| `POST` | `/api/library/validate-code` | `throttle:10,1` | Análisis de código con IA |

## 6. Itinerario, Sitios, Mensajes, Configuración e Integraciones

| Método | Ruta | Auth / Throttle | Acción |
|---|---|---|---|
| `GET/POST/PUT/DELETE` | `/api/itinerary[/{id}]` | `auth:sanctum` (`POST` `30,1`) | CRUD de tareas |
| `GET` | `/api/itinerary/week` · `/today` · `/notifications` | `auth:sanctum` | Vistas y alertas |
| `PATCH` | `/api/itinerary/{id}/toggle` | `auth:sanctum` | Alternar completada |
| `POST` | `/api/itinerary/notifications/{taskId}/seen` | `auth:sanctum` | Marcar vista |
| `GET/POST` | `/api/itinerary/reminders/check` | `auth:sanctum` · `throttle:10,1` | Evaluar recordatorios |
| `GET/POST` | `/api/site/my` · `/api/site/save` | `auth:sanctum` | Sitio propio |
| `GET` | `/api/site/{slug}` | Público (`[a-z0-9-]+`) | Sitio público |
| `POST` | `/api/messages/send` · `/api/messages` | Público · `throttle:5,1` | Enviar contacto |
| `GET/PUT/DELETE` | `/api/messages[/{id}[/status\|/read]]` | Admin (`EnsureAdministrator`) | Bandeja de mensajes |
| `GET/PUT` | `/api/config` · `/api/config/settings` | Admin (`EnsureAdministrator`) | Configuración global |
| `POST` | `/api/integrations/public-images` | Admin · `throttle:10,1` | Subida a Cloudinary |

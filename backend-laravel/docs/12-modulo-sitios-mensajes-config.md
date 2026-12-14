# 12. Módulos de Sitios de Usuario, Mensajes de Contacto y Configuración del Sistema

## 1. Sitios de Usuario (`SiteController`)

Administra la publicación de páginas de perfil / portafolio personalizadas almacenadas como documento JSON en `user_sites` (modelo `UserSite`):

- **`GET /api/site/my`** (`auth:sanctum`): recupera el sitio del usuario autenticado (`user_id` único).
- **`POST /api/site/save`** (`auth:sanctum`): guarda o actualiza `site_data` (cast `array`/JSON) y el `slug` único normalizado.
- **`GET /api/site/{slug}`** (público, restricción de ruta `where('slug', '[a-z0-9-]+')`): expone la versión pública del sitio para visitantes externos.

## 2. Mensajes de Contacto (`MessagesController`)

Gestiona el formulario público de contacto y la bandeja administrativa en `contact_messages` (modelo `ContactMessage`):

- **Recepción pública (`POST /api/messages/send` y `POST /api/messages`)**:
  - Protegido con `throttle:5,1` para mitigar spam.
  - Persiste `name`, `email`, `subject` (default `Contacto desde PortaLink Web`), `message` y estado inicial `UNREAD`.
- **Moderación administrativa (`auth:sanctum` + `EnforceSessionLifetime` + `EnsureAdministrator`)**:
  - `GET /api/messages`: listado de mensajes indexado por `(status, created_at)`.
  - `PUT /api/messages/{id}/status`, `PUT /api/messages/{id}/read`, `PUT /api/messages/{id}`: actualización de estado (conserva los 3 alias heredados para compatibilidad con el frontend).
  - `DELETE /api/messages/{id}`: eliminación permanente del mensaje.

## 3. Configuración Global del Sistema (`SystemConfigController`)

Almacena pares clave-valor en `system_settings` (`key` único, `value`, `updated_at`):

| Método | Ruta | Acceso | Propósito |
|---|---|---|---|
| `GET` | `/api/config` | Admin (`EnsureAdministrator`) | Lectura de configuración en formato actual |
| `PUT` | `/api/config` | Admin (`EnsureAdministrator`) | Actualización de parámetros del sistema |
| `GET` | `/api/config/settings` | Admin (`EnsureAdministrator`) | Alias de compatibilidad heredado (`showLegacy`) |
| `PUT` | `/api/config/settings` | Admin (`EnsureAdministrator`) | Actualización vía ruta heredada |

> **Nota de seguridad frente a `backend-php/`**: en el backend PHP anterior, `GET /api/config/settings` era accesible sin autenticación. En `backend-laravel/` se endureció detrás de `auth:sanctum` + `EnforceSessionLifetime` + `EnsureAdministrator` para evitar exposición accidental de configuraciones internas.

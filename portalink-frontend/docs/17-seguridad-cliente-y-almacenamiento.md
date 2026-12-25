# 17. Seguridad del Lado del Cliente, Almacenamiento y Privacidad

## Inventario de Almacenamiento Local (`localStorage` / `sessionStorage`)

| Clave | Ubicación | Propósito | Purga en Logout |
|---|---|---|---|
| `portalink_jwt_token` | `localStorage` | Token Bearer activo (Sanctum) | Sí (`clearSession`) |
| `portalink_token_expires_at` | `localStorage` | Timestamp Unix de expiración sincronizado | Sí (`clearSession`) |
| `portalink_token_duration` | `localStorage` | Duración original para barra de sesión | Sí (`clearSession`) |
| `portalink_user` | `localStorage` | Datos básicos del usuario autenticado | Sí (`clearSession`) |
| `portalink_cached_finances` | `localStorage` / `sessionStorage` | Caché temporal de vistas financieras | Sí (`clearSession`) |
| `portalink_copilot_chat` | `localStorage` / `sessionStorage` | Estado temporal del copiloto IA | Sí (`clearSession`) |
| `portalink_lib_tabs`, `portalink_lib_active_tab_id` | `localStorage` | Pestañas abiertas de biblioteca | Sí (`clearSession`) |
| `portalink_admin_theme` | `localStorage` | Preferencia `'light'` / `'dark'` | Restablece a `'light'` |
| `portalink_remembered_account` | `localStorage` | Correo y nombre recordados (sin contraseña) | Solo vía `forgetRememberedAccount()` |

## Controles de Seguridad en el Cliente

- **Validación al arrancar (`validateSessionOnBoot`):** limpia automáticamente cualquier sesión vencida al iniciar la SPA antes de renderizar rutas protegidas.
- **Defensa ante expiración remota (`401`/`403`):** `authInterceptor` intercepta errores de autenticación y dispara `handleSessionExpiration()` con debounce (`1200ms`) para evitar bucles de redirección.
- **Renderizado seguro de Markdown:** `CopilotMarkdownService` y `markdown-pipe.ts` escapan HTML arbitrario para prevenir inyección XSS en respuestas de IA y apuntes.
- **Enlaces externos seguros:** todos los enlaces `target="_blank"` incluyen `rel="noopener noreferrer"`.
- **Cumplimiento normativo y transparencia:** rutas dedicadas `/terminos`, `/privacidad`, `/tratamiento-datos`, `/deslinde-ia` y componente `CookieConsentComponent`.

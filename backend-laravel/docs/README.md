# Documentación de Arquitectura — PortaLink Backend Laravel

Documentación técnica oficial del backend **`backend-laravel/`** (Laravel 12 + PHP 8.2 + Sanctum 4), diseñado para reemplazar de forma segura, auditable y con paridad funcional al backend heredado `backend-php/`.

## Índice de Documentos

| # | Documento | Contenido principal |
|---|---|---|
| 01 | [Arquitectura General](./01-arquitectura-general.md) | Capas del sistema, ciclo de vida HTTP, stack tecnológico y principios de diseño |
| 02 | [Auditoría de Migración PHP → Laravel](./02-auditoria-migracion-php-laravel.md) | Comparativa completa de rutas, controladores, tablas, mejoras de seguridad y checklist de cutover |
| 03 | [Diagrama de Clases UML](./03-diagrama-clases.md) | Diagrama Mermaid de Modelos, Controladores, Middlewares, Servicios y Notificaciones |
| 04 | [Modelo de Datos y Diagrama ER](./04-modelo-datos-er.md) | Diagrama Entidad-Relación completo y estrategia de migraciones idempotentes |
| 05 | [Autenticación, Sesiones y Seguridad](./05-autenticacion-y-seguridad.md) | Sanctum híbrido (Bearer + Cookie SPA), RBAC, expiración absoluta, CAPTCHA y throttling |
| 06 | [Criptografía y Bóvedas](./06-criptografia-y-bovedas.md) | `VaultCipher` (`ENCv1:`), `FinanceCipher` (`FINv1:`), HKDF-SHA256, rotación de claves y `SecretRedactor` |
| 07 | [Arquitectura de IA y Failover](./07-arquitectura-ia-y-failover.md) | `AiGateway` (Groq → Gemini), sanitización de prompts/pizarra y análisis de código |
| 08 | [Módulo de Finanzas](./08-modulo-finanzas.md) | Clientes, servicios, propuestas de software, facturas, abonos, transacciones y KPIs |
| 09 | [Módulo de Biblioteca Cifrada](./09-modulo-biblioteca.md) | Jerarquía Carpetas → Cuadernos → Páginas, reordenamiento, imágenes privadas y validador de código |
| 10 | [Módulo de Itinerario y Notificaciones](./10-modulo-itinerario-notificaciones.md) | Tareas, vistas semanales/diarias, recordatorios y notificaciones por correo |
| 11 | [Módulo de Chat, Centro de Comando y Robot IA](./11-modulo-chat-y-comando-ia.md) | Chat público/admin, cuotas diarias, radar de actividad y pipeline de voz |
| 12 | [Módulo de Sitios, Mensajes y Configuración](./12-modulo-sitios-mensajes-config.md) | Landing pages por slug, bandeja de contacto y parámetros del sistema |
| 13 | [Integraciones Externas y Multimedia](./13-integraciones-externas.md) | Cloudinary firmado, ElevenLabs TTS y Groq Whisper / Gemini STT |
| 14 | [Referencia Completa de Endpoints REST](./14-referencia-api-endpoints.md) | Catálogo consolidado de rutas `/api/*`, middlewares y límites de tasa |
| 15 | [Testing, Variables de Entorno y Despliegue](./15-testing-entorno-y-despliegue.md) | Matriz de pruebas PHPUnit, referencia `.env`, plan de transición y reversión |

## Estado de la Migración

- **Paridad funcional de API**: **100% migrada** (12 controladores de dominio, 80+ endpoints, 8 archivos de migración idempotentes).
- **Pendiente operativo (pre-cutover)**: actualizar el workflow de CI/CD, scripts locales (`start-backend.bat`) y apuntar el frontend Angular al nuevo backend tras validar las variables de entorno en producción.

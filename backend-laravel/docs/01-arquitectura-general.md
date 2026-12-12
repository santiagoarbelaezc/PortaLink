# 01. Arquitectura General — PortaLink Laravel API

## 1. Visión General

`backend-laravel/` es una API REST stateless/híbrida construida sobre **Laravel 12** y **PHP 8.2+** que centraliza todos los dominios de negocio de PortaLink: autenticación, finanzas personales/empresariales, biblioteca de estudio cifrada, itinerario con recordatorios, centro de comando con IA, asistente conversacional y de voz, sitios públicos por slug, mensajería de contacto y configuración del sistema.

## 2. Stack Tecnológico

| Capa | Tecnología / Paquete | Propósito |
|---|---|---|
| Lenguaje | PHP `^8.2` | Tipado estricto, `readonly` properties, `openssl` AES-256-GCM |
| Framework | `laravel/framework: ^12.0` | Enrutamiento API, Eloquent ORM, Query Builder, Validación, Mail/Notifications |
| Autenticación | `laravel/sanctum: ^4.0` | Tokens Bearer (`personal_access_tokens`) y sesiones SPA por cookie (`statefulApi`) |
| Base de Datos | MySQL / MariaDB (prod), SQLite en memoria (tests) | Persistencia relacional compatible con el esquema heredado de `backend-php/` |
| Almacenamiento | Disco `local` (`storage/app/private`) + Cloudinary | Imágenes privadas cifradas (Biblioteca) e imágenes públicas firmadas (Integraciones) |
| Proveedores IA / Voz | Groq, Google Gemini, ElevenLabs | Chat, análisis de código, transcripción de audio (STT) y síntesis de voz (TTS) |
| Testing & Calidad | PHPUnit `^12.5`, Mockery, Laravel Pint | Pruebas de integración (`Feature`), unitarias (`Unit`) y formato de código |

## 3. Diagrama de Arquitectura por Capas

```mermaid
flowchart TB
    Client["Angular SPA (portalink-frontend)"]
    External["Servicios Externos\n(Groq · Gemini · ElevenLabs · Cloudinary · SMTP)"]

    subgraph Laravel["PortaLink Backend Laravel (bootstrap/app.php)"]
        Routes["routes/api.php\n(Prefijo /api · 80+ endpoints)"]
        MW["Middleware Pipeline\nstatefulApi · auth:sanctum · throttle\nEnforceSessionLifetime · EnsureAdministrator"]
        Ctrl["Capa HTTP / Controladores\n12 Api Controllers"]
        Svc["Capa de Servicios de Dominio\nAi · Finance · Library · Integrations"]
        Notif["Notificaciones\nEmailVerificationLink · PasswordResetLink · ItineraryTaskReminder"]
        Models["Capa de Persistencia\n9 Modelos Eloquent + Query Builder (DB)"]
    end

    DB[("MySQL / MariaDB\n20+ tablas idempotentes")]
    Disk[("Local Private Storage\nstorage/app/private/library")]

    Client -->|HTTPS JSON / Cookies / Bearer| Routes
    Routes --> MW --> Ctrl
    Ctrl --> Svc
    Ctrl --> Models
    Ctrl --> Notif
    Svc --> External
    Notif --> External
    Models --> DB
    Ctrl --> Disk
```

## 4. Ciclo de Vida de una Petición HTTP

1. **Entrada (`public/index.php` → `bootstrap/app.php`)**:
   - Se habilita `statefulApi()` para permitir tanto cookies de sesión SPA (Sanctum) como tokens `Authorization: Bearer`.
   - `shouldRenderJsonWhen()` fuerza respuestas JSON limpias para toda ruta bajo `api/*`, evitando respuestas HTML inesperadas en errores `401`, `403`, `404`, `422` o `500`.
2. **Enrutamiento y Protección (`routes/api.php`)**:
   - Cada grupo aplica rate limiting explícito (`throttle:N,1`), autenticación (`auth:sanctum`), control de tiempo máximo absoluto de sesión (`EnforceSessionLifetime`) y autorización por rol (`EnsureAdministrator`).
3. **Controlador de Dominio (`app/Http/Controllers/Api/*`)**:
   - Valida el payload de entrada, aplica reglas de propiedad por usuario (`user_id = $request->user()->id`) y delega lógica criptográfica o de proveedores externos a `app/Services/*`.
4. **Servicios Especializados (`app/Services/*`)**:
   - **Seguridad y Cifrado**: `VaultCipher`, `FinanceCipher`, `SecretRedactor`.
   - **Inteligencia Artificial**: `AiGateway`, `AiContentSanitizer`, `CodeAnalyzer`.
   - **Integraciones Externas**: `AudioTranscriber`, `SpeechSynthesizer`, `CloudinaryImageUploader`.
5. **Respuesta JSON**:
   - Conserva compatibilidad con los contratos JSON esperados por `portalink-frontend` (mismos nombres de claves y códigos de estado HTTP).

## 5. Principios Arquitectónicos Clave

- **Adopción no destructiva de datos legados**: todas las migraciones verifican `Schema::hasTable()` / `Schema::hasColumn()` y nunca eliminan tablas de producción en `down()`.
- **Fail-closed en criptografía**: sin `LIBRARY_VAULT_KEY` o `FINANCE_VAULT_KEY` válidas (>= 32 caracteres), los servicios lanzan excepción y jamás persisten datos sensibles en texto plano.
- **Separación de almacenamiento privado y público**: las imágenes de notas personales se cifran en disco privado (`storage/app/private`) y se sirven autenticadas por UUID; las imágenes públicas pasan por `/api/integrations/public-images` hacia Cloudinary.
- **Aislamiento multi-tenant por usuario**: cada consulta de Biblioteca, Finanzas, Itinerario y Centro de Comando filtra estrictamente por el `user_id` autenticado.

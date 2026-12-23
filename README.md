# PortaLink — Plataforma Full-Stack de Portafolio, Productividad y Finanzas

Aplicación web full-stack compuesta por una **SPA en Angular 21** (`portalink-frontend/`) y una **API REST en Laravel 12 / PHP 8.3** (`backend-laravel/`) con base de datos **MySQL**, cifrado en reposo para datos sensibles, asistentes de IA con failover y despliegue automatizado mediante **GitHub Actions** hacia **Hostinger**.

## Stack Tecnológico

| Capa | Tecnologías |
|---|---|
| **Frontend** | Angular 21 (Standalone + Signals), TypeScript 5.9, Tailwind CSS 3.4, RxJS 7.8, Chart.js, jsPDF |
| **Backend** | Laravel 12, PHP 8.3+, Laravel Sanctum 4, PHPUnit 12 (67 pruebas) |
| **Base de Datos** | MySQL (`u870397049_portalink`) / SQLite en memoria para pruebas CI |
| **Seguridad & Criptografía** | Sanctum Bearer + Cookie SPA, `SecurityHeaders`, CORS con credenciales, `LibraryVaultCipher` (`ENCv1:`), `FinanceCipher` (`FINv1:`), `SecretRedactor` |
| **IA & Media** | Groq → Gemini (failover automático), ElevenLabs TTS, Cloudinary (activos públicos) |
| **CI/CD & Gateway** | GitHub Actions (`deploy.yml`, `deploy-backend.yml`) + `api-gateway/` en Hostinger |

## Módulos Principales

- **Sitio Público:** portafolio de proyectos destacados, hoja de vida digital (`/cv-digital-software-enginering`) con descarga PDF, hub `/links`, planes, prototipos y páginas legales.
- **Consola Administrativa (`/admin`):**
  - **Finanzas:** balance, clientes cifrados, servicios, propuestas comerciales PDF, cuentas de cobro y abonos.
  - **Biblioteca:** carpetas, cuadernos y editor de bloques cifrados + Copiloto IA y validación de código.
  - **Itinerario:** calendario de tareas, recordatorios por correo y rachas.
  - **Rotbot IA & Centro de Comando:** tutor conversacional por voz y consultas ejecutivas.
  - **Gestión:** bandeja de mensajes, administración de usuarios con borrado en cascada, configuración global y visor BD.
- **Espacio de Perfil (`/perfil`):** gestión de datos personales, rotación de token y cambio seguro de contraseña.

## Ejecución en Desarrollo Local

```powershell
# Iniciar backend Laravel (http://127.0.0.1:8081/api)
.\start-backend.bat

# Iniciar frontend Angular (http://localhost:4201)
.\start-frontend.bat

# O ambos en paralelo
.\start-dev.bat
```

## Índice de Documentación Técnica

- **Integración Full-Stack:** [`docs/arquitectura-fullstack-integracion.md`](./docs/arquitectura-fullstack-integracion.md)
- **Documentación del Frontend (10 guías):** [`portalink-frontend/docs/README.md`](./portalink-frontend/docs/README.md)
- **Documentación del Backend Laravel (15 guías):** [`backend-laravel/docs/README.md`](./backend-laravel/docs/README.md)

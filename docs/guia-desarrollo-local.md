# Guía de Desarrollo Local y Onboarding — PortaLink

## Requisitos Previos

| Herramienta | Versión Recomendada | Uso |
|---|---|---|
| **Node.js & npm** | `22.x` | Frontend Angular 21 (`portalink-frontend`) y utilidades Node |
| **PHP** | `8.3.x` | Backend Laravel 12 (`backend-laravel`, alineado con Hostinger) |
| **Composer** | `2.x` | Dependencias PHP y generación de `composer.lock` |
| **MySQL** | `8.x` (o conexión remota Hostinger) | Base de datos principal `u870397049_portalink` |
| **Git** | `2.x` | Control de versiones y workflows CI/CD |

## Configuración Inicial

### 1. Backend (`backend-laravel/`)
```powershell
cd backend-laravel
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate
```

> **Consejo para desarrollo local contra MySQL remoto:** si tu `.env` local apunta a una base de datos remota, usa `SESSION_DRIVER=file` y `CACHE_STORE=file` localmente para evitar latencia o reinicios de conexión en `/api/auth/captcha` y `/api/auth/login` (nunca hagas commit de `backend-laravel/.env`).

### 2. Frontend (`portalink-frontend/`)
```powershell
cd portalink-frontend
npm install --legacy-peer-deps
```

## Scripts de Arranque Rápido (Windows)

Desde la raíz del repositorio:

| Script | Servicio | URL Local |
|---|---|---|
| `.\start-backend.bat` | Backend Laravel 12 (`php artisan serve --port=8081`) | `http://127.0.0.1:8081/api` |
| `.\start-frontend.bat` | Frontend Angular 21 (`ng serve --port 4201 --no-hmr`) | `http://localhost:4201` |
| `.\start-dev.bat` | Inicia backend y frontend en paralelo | Ambos puertos |
| `.\start-backend-php.bat` | Respaldo legado PHP nativo *(solo referencia)* | `http://127.0.0.1:8081` |

## Comandos de Verificación Antes de Commit

```powershell
# Backend: suite completa PHPUnit (68 pruebas)
Set-Location backend-laravel; php artisan test

# Frontend: verificación estricta de tipos y plantillas Angular
.\portalink-frontend\node_modules\.bin\ngc.cmd --noEmit -p portalink-frontend/tsconfig.app.json

# Utilidades puras de dash-library (pizarra de arquitectura, cuestionarios y Markdown)
node portalink-frontend/src/app/components/dashboard/dash-library/test-architecture-utils.js
node portalink-frontend/src/app/components/dashboard/dash-library/test-quiz-utils.js
npm --prefix portalink-frontend run test:copilot
```

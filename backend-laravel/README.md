# PortaLink Laravel API

Backend nuevo en Laravel 12, mantenido en paralelo con `backend-php/` durante la migración. El contrato de endpoints se migra módulo por módulo; este proyecto todavía no se debe desplegar ni conectar a datos reales.

## Requisitos

- PHP 8.2 o superior con extensiones `pdo_mysql`, `openssl`, `mbstring`, `fileinfo`, `curl` y `zip`.
- Composer 2.
- MySQL compatible con el esquema actual.

## Desarrollo local

```powershell
cd backend-laravel
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Configura las variables `DB_*` del `.env` con una base de datos de desarrollo desechable y no copies credenciales de producción. Ejecuta las migraciones cuando el módulo correspondiente esté listo:

```powershell
php artisan migrate
php artisan test
php artisan serve
```

Los tests usan SQLite en memoria y no requieren una base de datos MySQL real. El endpoint de comprobación inicial es `GET /api/health`.

## Estructura de migración

Los controladores y pruebas se organizan por dominio. Cada módulo debe conservar contratos JSON documentados en el directorio ignorado `documentacion/`, incluir pruebas automatizadas y entregarse en su propio commit.

No se ha añadido ni modificado ningún workflow de despliegue continuo. La estrategia de despliegue se definirá después de completar y aprobar la migración y el plan de reversión.

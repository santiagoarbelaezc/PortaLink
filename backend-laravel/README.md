# PortaLink Laravel API

Backend oficial en Laravel 12, activo en integración y despliegue continuo (CI/CD) hacia Hostinger mediante `.github/workflows/deploy-backend.yml` y el gateway público `api-gateway/`. `backend-php/` se conserva únicamente como respaldo histórico de reversión.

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

### Biblioteca y claves de cifrado

Antes de usar endpoints de biblioteca, configura `LIBRARY_VAULT_KEY` con al menos 32 caracteres aleatorios. Genera una clave, por ejemplo, con `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`; guárdala fuera de Git y respáldala de forma segura. Sin ella, la API falla cerrada y no escribe contenido sin cifrar.

Para leer apuntes `ENCv1` heredados, `LIBRARY_VAULT_KEY` debe coincidir con la clave usada para cifrarlos. Si el backend PHP los cifró usando el antiguo `JWT_SECRET`, configura ese valor temporalmente en `LIBRARY_VAULT_LEGACY_KEY` y usa la clave dedicada nueva como `LIBRARY_VAULT_KEY`. No retires la clave antigua hasta que se haya planificado y verificado un recifrado completo.

Las notas legadas en texto plano se cifran al leerlas bajo la cuenta propietaria; los registros sin propietario (`user_id` nulo) quedan fuera de las consultas y no se asignan automáticamente. Las imágenes nuevas se cifran y guardan en `storage/app/private`, y su URL solo se sirve autenticada. Las URLs de Cloudinary que ya estén incrustadas en notas antiguas no se reubican ni dejan de ser públicas automáticamente. La carga de una imagen por `<img>` requiere sesión SPA por cookie; una aplicación que use únicamente bearer tokens deberá adaptar esa lectura.

`GROQ_API_KEY_CODE_CHECK` es opcional; el analizador de código también acepta `GROQ_API_KEY_PRIMARY`. Ese endpoint envía el código a Groq tras aplicar el redactor de secretos.

## Estructura de migración

Los controladores y pruebas se organizan por dominio. La documentación técnica completa (arquitectura, auditoría de migración frente a `backend-php/`, diagrama de clases UML, diagrama ER, seguridad, criptografía, módulos y referencia REST) se encuentra en [docs/README.md](./docs/README.md).

No se ha añadido ni modificado ningún workflow de despliegue continuo. La estrategia de despliegue se definirá después de completar y aprobar la migración y el plan de reversión.

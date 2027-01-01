# Guía de Solución de Problemas (Troubleshooting Runbook)

Registro técnico de incidentes reales diagnosticados y resueltos en PortaLink junto con su causa raíz y solución verificada.

## Backend Laravel & CI/CD (Hostinger)

### 1. Error `500` en `/api-gateway/health` o fallo de Composer en PHP 8.3
- **Síntoma:** `symfony/clock v8.2.0 requires php >=8.4.1 -> your php version (8.3.x) does not satisfy that requirement`.
- **Causa raíz:** `composer.lock` fue generado con PHP 8.4/8.5 local mientras Hostinger ejecuta PHP `8.3.x`.
- **Solución:** mantener `"config": { "platform": { "php": "8.3.0" } }` en `backend-laravel/composer.json` y ejecutar `composer update` para fijar `symfony/*` en `v7.4.x`.

### 2. Error `500` en `/api/auth/login` o `/api/auth/captcha` por tabla `cache` inexistente
- **Síntoma:** fallo SQL al guardar CAPTCHA o intentos de login tras desplegar.
- **Solución:** ejecutar `php artisan migrate --force` sobre `u870397049_portalink` (automatizado en `.github/workflows/deploy-backend.yml`).

### 3. Fallo SSH (`exit code 5` / `Permission denied`) en GitHub Actions
- **Causa raíz:** contraseña SSH desactualizada o acceso SSH deshabilitado en el panel de Hostinger.
- **Solución:** actualizar el secreto `SSH_PASSWORD` en *GitHub → Settings → Secrets and variables → Actions* y confirmar que el secreto `LARAVEL_ENV` esté vigente.

### 4. Error `Unknown option "--no-interaction"` en `php artisan test`
- **Causa raíz:** PHPUnit 12 rechaza `--no-interaction`.
- **Solución:** invocar `php artisan test` sin esa bandera en CI.

## Frontend Angular & UI

### 5. Temporizador de sesión atascado en `00m 00s` o redirección `/login?expired=1`
- **Causa raíz:** los tokens personales de Laravel Sanctum (`id|secret`) son opacos y no tienen claim JWT `exp`.
- **Solución:** `AuthService.isSanctumToken()` almacena `expires_at` y `expires_in` entregados por `/api/auth/login` y `/api/auth/verify`, sincronizando automáticamente `SessionTimerService`.

### 6. Menú desplegable transparente sobre botones
- **Causa raíz:** `bg-white/98` no es una clase válida en Tailwind CSS v3, por lo que no se generaba ningún color de fondo.
- **Solución:** usar `bg-white` + `[style.backgroundColor]` sólido (`#ffffff` / `#121216`).

### 7. Texto blanco invisible sobre paneles negros en modo claro
- **Causa raíz:** reglas globales del tema claro en `styles.css` sobreescriben `.text-white` a texto oscuro.
- **Solución:** añadir la clase `force-white` y estilos explícitos `color: #ffffff !important` en superficies oscuras permanentes (sidebar del dashboard, botones oscuros y paneles laterales de la pizarra en pantalla completa).

### 8. Recorte lateral en la primera tarjeta de carruseles horizontales
- **Causa raíz:** sombras y bordes negativos dentro de contenedores `overflow-x-auto` sin padding horizontal.
- **Solución:** aplicar `px-2 scroll-px-2` en los contenedores de carrusel.

### 9. Error `404` al recargar rutas profundas en GitHub Pages
- **Solución:** `.github/workflows/deploy.yml` duplica `index.html` como `404.html` y crea `.nojekyll` en el directorio publicado.

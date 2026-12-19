<?php
/**
 * PortaLink API Gateway (Laravel 12 Edition)
 * ---------------------------------------------------------------------------
 * Este archivo vive en  public_html/api-gateway/index.php  y NO contiene lógica de
 * negocio: normaliza la ruta pública /api-gateway/* hacia el prefijo /api/* de
 * Laravel y despacha la petición al backend desplegado FUERA de public_html:
 *
 *   <raíz del dominio>/
 *   ├── public_html/
 *   │   └── api-gateway/              <-- este gateway público
 *   ├── backend-laravel-portalink/    <-- backend Laravel 12 activo (app, vendor, .env, storage, public)
 *   └── backend-portalink/            <-- respaldo heredado PHP (rollback inmediato)
 *
 * Así el código fuente, vendor/, storage/app/private y .env nunca quedan expuestos por la web.
 */

$candidates = [
    __DIR__ . '/../../backend-laravel-portalink',
    dirname(__DIR__, 2) . '/backend-laravel-portalink',
    __DIR__ . '/../backend-laravel-portalink',
];

$laravelDir = false;
foreach ($candidates as $cand) {
    $real = realpath($cand);
    if ($real !== false && is_file($real . '/public/index.php')) {
        $laravelDir = $real;
        break;
    }
}

if ($laravelDir === false) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'ok' => false,
        'message' => 'Backend no disponible: no se encontró el directorio backend-laravel-portalink.',
    ]);
    exit;
}

// Normalizar REQUEST_URI: /api-gateway/<ruta> -> /api/<ruta> (o /sanctum/<ruta>)
$rawUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$parts = parse_url($rawUri);
$path = (string) ($parts['path'] ?? '/');
$query = isset($parts['query']) && $parts['query'] !== '' ? '?' . $parts['query'] : '';

$gatewayPrefix = '/api-gateway';
if (str_starts_with($path, $gatewayPrefix)) {
    $subPath = substr($path, strlen($gatewayPrefix));
    if ($subPath === '' || $subPath === '/') {
        $normalizedPath = '/api/health';
    } elseif (str_starts_with($subPath, '/sanctum/') || $subPath === '/sanctum' || $subPath === '/up') {
        $normalizedPath = $subPath;
    } elseif (str_starts_with($subPath, '/api/') || $subPath === '/api') {
        $normalizedPath = $subPath;
    } else {
        $normalizedPath = '/api/' . ltrim($subPath, '/');
    }

    $_SERVER['REQUEST_URI'] = $normalizedPath . $query;
}

// Ajustar SCRIPT_NAME / PHP_SELF para que Symfony/Laravel no agregue /api-gateway como basePath
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['PHP_SELF'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = $laravelDir . '/public/index.php';

chdir($laravelDir . '/public');

require $laravelDir . '/public/index.php';

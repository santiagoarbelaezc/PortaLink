# 19. Testing, Build y Despliegue CI/CD (GitHub Pages)

## Verificación y Pruebas del Frontend

| Comando | Herramienta | Propósito |
|---|---|---|
| `./node_modules/.bin/ngc --noEmit -p tsconfig.app.json` | Angular Compiler CLI | Validación estricta de TypeScript y plantillas HTML sin emitir artefactos |
| `npm run test:copilot` | Node.js | Pruebas del parser y sanitizador Markdown del Copiloto IA |
| `npm run test:components` | Node.js | Validación estructural de componentes clave |
| `npm test` | Karma + Jasmine | Suite de pruebas unitarias Angular (`app.component.spec.ts`) |
| `npm run build -- --configuration=production` | Angular Build (`esbuild`) | Generación del bundle optimizado en `dist/portalink-frontend/browser` |

## Configuración de Entornos (`src/environments/`)

- **`environment.development.ts`:** apunta al backend Laravel local (`http://127.0.0.1:8081/api`), servido en conjunto con `start-backend.bat` y `start-frontend.bat` (`http://localhost:4201`).
- **`environment.ts` (producción):** apunta al gateway productivo (`https://colchonesdistricol.com/api-gateway`).

## Pipeline CI/CD (`.github/workflows/deploy.yml`)

Cada push sobre `main` o `master` que modifique `portalink-frontend/**` (o ejecución manual vía `workflow_dispatch`) dispara el despliegue automático hacia **`santiagoarbelaezc.github.io`**:

```mermaid
flowchart LR
    Push["Push main (portalink-frontend/**)"] --> Node["Setup Node.js 22"]
    Node --> Install["npm install --legacy-peer-deps"]
    Install --> Build["ng build --configuration=production"]
    Build --> SPA["Copiar index.html -> 404.html + crear .nojekyll"]
    SPA --> Deploy["Deploy a santiagoarbelaezc.github.io (DEPLOY_TOKEN)"]
```

### Detalles Clave de GitHub Pages
- **`404.html` como fallback SPA:** copia exacta de `index.html` para que recargar rutas profundas (`/cv-digital-software-enginering`, `/proyecto/plaxtilineas`, `/admin`) resuelva correctamente en el router de Angular.
- **`.nojekyll`:** evita que GitHub Pages ignore directorios o archivos prefijados con guion bajo.
- **Secreto requerido:** `DEPLOY_TOKEN` configurado en los secretos del repositorio PortaLink.

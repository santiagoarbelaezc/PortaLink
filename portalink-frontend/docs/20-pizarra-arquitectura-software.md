# 20. Pizarra Interactiva de Arquitectura de Software (`architecture-block`)

## Arquitectura del Motor Vectorial

La pizarra de arquitectura integrada en la sección de apuntes de `dash-library` está implementada con un **motor propio en SVG nativo + Pointer Events** (`0 KB` de dependencias npm externas) y `ChangeDetectionStrategy.OnPush`:

- **Motor puro y utilidades (`architecture.utils.ts`):** normalización segura, serialización/parseo de bloques `:::architecture ... :::`, cálculo de puertos magnéticos (`top`, `right`, `bottom`, `left`, `auto`), curvas Bézier cúbicas con punto medio exacto y generación de contexto textual (`architectureToContextText`) para el Copiloto IA.
- **Componente standalone (`architecture-block/architecture-block.component.ts`):** renderiza 4 capas SVG ordenadas (contenedores redimensionables, relaciones con área táctil amplia, nodos de arquitectura y puertos magnéticos).
- **Disciplina de memoria:** historial Undo/Redo acotado a **25 instantáneas** (`MAX_HISTORY = 25`), sin bitmaps en RAM y limpieza de listeners en `ngOnDestroy`.

## Paleta Completa (19 Componentes en 5 Secciones Desplegables)

En modo pantalla completa, el panel izquierdo en negro obsidiana (`#0a0a0a`) agrupa los componentes en **5 secciones tipo acordeón** con contador de elementos y buscador instantáneo (`Filtrar forma...`):

| Sección | Componentes | Forma / Comportamiento |
|---|---|---|
| **Contenedores y Zonas** | `Contenedor`, `VPC / Red`, `Cluster / K8s` | Capa trasera redimensionable (borde punteado, punto-guion o sólido) |
| **Clientes y Entrada** | `Usuario / Actor`, `Cliente Web`, `App Móvil`, `API Gateway`, `Load Balancer` | Pill, ventana web, marco móvil, doble marco y hexágono |
| **Cómputo y Lógica** | `Servicio / API`, `Worker / Cron`, `Serverless Fn`, `Auth / IAM` | Tarjeta con acento superior/lateral y paralelogramo |
| **Datos y Mensajería** | `Base de Datos`, `Caché`, `Storage / Bucket`, `Cola / Broker` | Cilindro SVG, octágono, carpeta/bucket y cápsula |
| **Cloud, IA y Notas** | `Servicio Cloud`, `Modelo IA / LLM`, `Nota Técnica` | Tarjeta punteada, tarjeta acento IA y nota con esquina doblada |

## Pantalla Completa, Atajos y Persistencia

- **Pantalla completa real (`document.body`):** al expandir, la pizarra se monta en `document.body` con margen en los cuatro lados (`p-3 sm:p-5`) sobre fondo atenuado; paneles izquierdo y derecho en **negro (`#0a0a0a`)** con `force-white` y lienzo central siempre en **blanco puro (`#ffffff`)** para máximo contraste.
- **Atajos de teclado:**
  - `Ctrl+C` / `Ctrl+V`: portapapeles compartido en memoria entre pizarras (con desplazamiento escalonado al grid de `16px` y badge temporal `Copiado` / `Pegado`).
  - `Ctrl+D`: duplicado inmediato del nodo seleccionado.
  - `Ctrl+Z` / `Ctrl+Y`: deshacer y rehacer.
  - `Supr` / `Backspace`: eliminar nodo o relación seleccionada.
  - `Esc`: cancelar conexión activa o salir de pantalla completa.
- **Exportación y guardado cifrado:** descarga vectorial `.svg` y persistencia en una sola línea JSON dentro de `:::architecture ... :::`, cifrada automáticamente con `ENCv1:` por Laravel.

## Pruebas Unitarias

```bash
node portalink-frontend/src/app/components/dashboard/dash-library/test-architecture-utils.js
```

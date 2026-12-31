# 09. Módulo de Biblioteca de Estudio Cifrada (`LibraryController`)

## 1. Jerarquía de Datos (3 Niveles + Adjuntos Privados)

La biblioteca de estudio (`/api/library/*`) organiza el conocimiento personal del usuario en tres niveles relacionales estrictamente aislados por `user_id`:

```mermaid
flowchart LR
    U["User (usuarios)"] --> F["LibraryFolder\n(notebook_folders)\norder_index, color, icon"]
    F --> N["LibraryNotebook\n(notebook_modules)\nis_favorite, order_index"]
    N --> P["LibraryPage\n(notebook_pages)\ncontent ENCv1:, tags, is_pinned"]
    U --> I["LibraryImage\n(library_images · UUID)\nstorage/app/private/library"]
```

## 2. Capacidades Principales

1. **Carpetas (`notebook_folders`)**: CRUD completo + `PUT /api/library/folders/reorder` para persistir el orden personalizado (`order_index`).
2. **Cuadernos (`notebook_modules`)**: CRUD completo con soporte de favoritos (`is_favorite`) + `PUT /api/library/notebooks/reorder`.
3. **Páginas / Apuntes (`notebook_pages`)**:
   - Contenido cifrado automáticamente con `VaultCipher` (`ENCv1:` AES-256-GCM) antes de escribir en base de datos.
   - Soporte de `slug`, `tags`, `is_pinned` y `order_index`.
   - Migración progresiva: al leer una página legada en texto plano perteneciente al usuario autenticado, el controlador la cifra y actualiza de forma transparente.
   - Aislamiento estricto: los registros heredados con `user_id` nulo nunca se devuelven ni se reasignan automáticamente.
4. **Buscador Global Cifrado (`GET /api/library/search`)**: descifra en memoria únicamente las páginas del usuario autenticado para ofrecer búsqueda sobre títulos, etiquetas y contenido sin exponer texto plano en la base de datos.
5. **Imágenes Privadas Cifradas (`uploadImage` / `showImage`)**:
   - `POST /api/library/upload-image` (`throttle:10,1`): valida MIME y dimensiones, cifra el archivo con `VaultCipher`, lo guarda en `storage/app/private/library/` y registra metadatos con UUID en `library_images`.
   - `GET /api/library/images/{image}` (ruta nombrada `library.images.show`, validada con `whereUuid('image')`): verifica pertenencia al usuario autenticado, descifra al vuelo y responde con el `Content-Type` original.
   - Al eliminar una instancia de `LibraryImage`, el hook `booted()::deleting` garantiza el borrado del archivo físico en disco.
6. **Validador de Código con IA (`POST /api/library/validate-code`)**:
   - Protegido con `throttle:10,1`.
   - Delega a `CodeAnalyzer`, que redacta secretos mediante `SecretRedactor` antes de consultar Groq y valida la estructura JSON de salida (`isValid`, `status`, `summary`, `issues`, `fixedCode`, `explanation`).

## 3. Endpoints del Módulo

| Método | Ruta | Middleware extra | Acción |
|---|---|---|---|
| `GET/POST` | `/api/library/folders` | `auth:sanctum` | Listar y crear carpetas |
| `PUT` | `/api/library/folders/reorder` | `auth:sanctum` | Reordenar carpetas |
| `PUT/DELETE` | `/api/library/folders/{id}` | `auth:sanctum` | Editar y eliminar carpeta |
| `GET/POST` | `/api/library/notebooks` | `auth:sanctum` | Listar y crear cuadernos |
| `PUT` | `/api/library/notebooks/reorder` | `auth:sanctum` | Reordenar cuadernos |
| `PUT/DELETE` | `/api/library/notebooks/{id}` | `auth:sanctum` | Editar y eliminar cuaderno |
| `GET/POST/PUT/DELETE` | `/api/library/pages[/{id}]` | `auth:sanctum` | CRUD de páginas cifradas |
| `GET` | `/api/library/search` | `auth:sanctum` | Búsqueda global descifrada |
| `POST` | `/api/library/upload-image` | `throttle:10,1` | Subir imagen privada cifrada |
| `GET` | `/api/library/images/{image}` | `whereUuid` | Servir imagen privada autenticada |
| `POST` | `/api/library/validate-code` | `throttle:10,1` | Inspección de código con IA |

## 4. Persistencia Cifrada de Bloques de Arquitectura (`:::architecture`)

Los diagramas de la pizarra interactiva del frontend se persisten sin tablas adicionales dentro del campo `content` de `notebook_pages` (validado hasta `2,000,000` caracteres):

- **Cifrado transparente:** el bloque cercado `:::architecture ... :::` (JSON compacto de 1 línea) se cifra automáticamente con `VaultCipher` (`ENCv1:`) en `POST /api/library/pages` y `PUT /api/library/pages/{id}`, sin exponer nombres de nodos ni topologías en base de datos.
- **Búsqueda indexada en memoria:** `GET /api/library/search` descifra las páginas del propietario y permite localizar apuntes por etiquetas de nodos o tecnologías definidas dentro del diagrama.
- **Cobertura automatizada:** verificado en `tests/Feature/LibraryTest.php` (`test_architecture_whiteboard_block_is_encrypted_updated_and_searchable`, suite `LibraryTest` con 11 pruebas / 89 aserciones).

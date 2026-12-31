# 08. Módulo de Biblioteca, Editor de Bloques y Copiloto IA (`dash-library`)

## Jerarquía de Contenido

`src/app/components/dashboard/dash-library/` ofrece un entorno de conocimiento personal cifrado extremo a extremo en servidor (`LibraryVaultCipher`), organizado en tres niveles:

```text
Carpetas (Folders)  ──▶  Cuadernos (Notebooks)  ──▶  Páginas / Bloques (Pages)
```

- **Vista de Carpetas y Cuadernos:** presenta carruseles horizontales con espaciado de seguridad (`px-2 scroll-px-2`) para evitar recortes laterales en la primera tarjeta, indicadores de conteo de cuadernos y apuntes, y búsqueda instantánea sobre notas descifradas únicamente para su propietario.
- **Pestañas Persistentes:** las pestañas abiertas se recuerdan en `localStorage` (`portalink_lib_tabs`, `portalink_lib_active_tab_id`) y se purgan automáticamente al cerrar sesión.

## Editor de Bloques y Barra Contextual

Al abrir un cuaderno (`isNotesView = true`), la barra superior (`DashAiSearchComponent`) sincroniza con `LibraryService` mediante observables (`selectedFolder$`, `selectedNotebook$`, `activeBlockMeta$`):

- **Transformación de bloques:** párrafos, encabezados (`H1`–`H3`), listas, bloques de código con validación sintáctica/IA, citas, 2 columnas, imágenes privadas y **Pizarra de Arquitectura de Software** (`/arquitectura` o atajo `P`).
- **Menús de formato con fondo 100% sólido:** tanto el desplegable superior (`DashAiSearchComponent`, con backdrop gris sobre el header) como el menú individual de cada bloque (`activeTypeMenuBlockId`) usan superficies sólidas monocromáticas (`#ffffff` / `#121216`) con íconos en contenedores uniformes y atajos `<kbd>` (`T`, `S`, `N`, `C`, `A`, `2`, `I`, `P`), además de accesos rápidos en la barra inferior de escritorio y el bottom sheet móvil.
- **Pizarra de arquitectura integrada:** ver guía detallada en [`20-pizarra-arquitectura-software.md`](./20-pizarra-arquitectura-software.md).
- **Imágenes privadas:** la carga de imágenes dentro de apuntes se envía al almacenamiento privado cifrado del backend Laravel (nunca a Cloudinary público) y solo el propietario autenticado puede visualizarlas.
- **Reordenamiento y edición:** soporte para reorganizar carpetas, cuadernos y bloques con guardado automático.

## Copiloto IA y Validación de Código

- **`LibraryAiService` + `CopilotMarkdownService`:** panel lateral de asistencia para resumir apuntes, generar quizzes normalizados y validar fragmentos de código.
- **Privacidad antes de IA:** tanto en el backend (`SecretRedactor`) como en el flujo del copiloto, las credenciales o secretos presentes en la pizarra/código se redactan antes de invocar proveedores LLM (Groq / Gemini).
- **Pruebas dedicadas:** el renderizado seguro de Markdown del copiloto cuenta con su propia suite ejecutable mediante `npm run test:copilot`.

# 04. Páginas Públicas, Catálogo de Proyectos y CV Digital

## Portada y Catálogo de Proyectos (`/`)

`src/app/pages/proyectos/proyectos.component.ts` presenta el portafolio profesional como una vitrina editorial con carga progresiva de imágenes optimizadas desde Cloudinary (`ImageOptimizerService`) y navegación directa al detalle de cada caso de estudio (`/proyecto/:id`).

### Orden de Proyectos Destacados
1. **Plaxtilíneas** — Plataforma comercial y catálogo web de soluciones agrícolas y plásticas.
2. **Sysmicon Arquitectos** — Presencia digital y módulos de gestión para arquitectura e ingeniería.
3. **CamasCotas** — E-commerce especializado para productos de mascotas.
4. **Districol** — Tienda digital y catálogo de descanso y colchones.
5. **Catálogo Digital** — Sistema web de exhibición comercial.
6. **Espumas & Plásticos** — Plataforma corporativa industrial.
7. **Tienda Íntima** — E-commerce de nicho con diseño responsive.

## Hoja de Vida Digital (`/cv-digital-software-enginering`)

`src/app/pages/cv-web/cv-web.component.ts` implementa una hoja de vida interactiva orientada a reclutadores y clientes:

- **Hero editorial:** retrato sincronizado con la vista `/links`, ubicación (`Medellín, Antioquia`), resumen profesional, estado de disponibilidad y descarga directa del PDF actualizado (`assets/documents/Santiago_Arbelaez_Contreras_CV2026-12.pdf`).
- **Experiencia profesional:** trayectoria como **Desarrollador Freelance** (`2025 – 2026`, 1 año de experiencia) detallando clientes corporativos (`Sysmicon SAS`, `Plaxtilineas SAS`, `Espumas & Plásticos SAS`), responsabilidades Full-Stack y despliegue CI/CD.
- **Tech Stack estructurado:** tarjetas centradas y alineadas en 5 dominios (Frontend & UI, Backend & Databases, AI/ML & Data Science, DevOps & Cloud, UX/UI & Productividad).
- **Formación y certificaciones:** Ingeniería de Sistemas y Computación (Universidad del Quindío) y certificaciones verificables de freeCodeCamp con copiado rápido de credencial.

## Hub de Enlaces (`/links`), Planes y Footer

- **`LinkComponent` (`/links`):** página de acceso rápido estilo *link-in-bio* con accesos a portafolio, CV digital, redes y contacto directo.
- **`PlanesComponent` y `DisenosComponent` (`/prototipos`):** catálogo de paquetes de desarrollo web y galería de prototipos interactivos. Las 7 imágenes principales de proyectos reales en `/prototipos` están sincronizadas con el home (`/`) y el carrusel de CV Web, con **Plaxtilíneas** destacada en tarjeta principal de 7 columnas (intercambiada con **Tienda Íntima**).
- **`FooterComponent`:** pie de página global con tipografía ampliada de alta legibilidad, acceso directo a `/links`, rutas legales (`/terminos`, `/privacidad`, `/tratamiento-datos`, `/deslinde-ia`) e identidad visual monocromática.

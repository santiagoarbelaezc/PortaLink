# 15. Carruseles Interactivos, Gestos Táctiles y Animaciones

## Carrusel Panorámico de Proyectos (`CvWebComponent`)

El carrusel de `/cv-digital-software-enginering` implementa física de arrastre en tiempo real y selección completa de tarjeta:

- **Seguimiento 1:1 en vivo:** el track utiliza `translate3d(calc(-${activeProjectIndex * 100}% + ${dragOffsetPx}px), 0, 0)` con la clase `.is-dragging` (`transition: none`) mientras el usuario arrastra, eliminando cualquier latencia visual.
- **Resistencia elástica (*rubber-band*):** al intentar arrastrar más allá del primer o último proyecto, el desplazamiento se atenúa al `30%` (`rawDelta * 0.3`) para transmitir un límite físico natural.
- **Umbral por distancia y velocidad:** cambia de diapositiva si supera el `14%` del ancho (acotado entre `45px` y `110px`) o mediante un gesto rápido (*flick* > `0.35 px/ms` con al menos `24px`).
- **Bloqueo de eje en móvil (`touch-action: pan-y`):** tras los primeros `6px` clasifica el gesto como `horizontal` o `vertical`, permitiendo desplazar la página verticalmente sin interferencias.
- **Trackpad, `Shift + Wheel` y teclado:** acumulador horizontal (`>= 35px`) con enfriamiento de `380ms` contra inercia del trackpad, soporte de `Shift + rueda` y teclas `ArrowLeft` / `ArrowRight`.
- **Clic completo sin falsos positivos:** toda la tarjeta es seleccionable (`openProjectDetails`) con feedback visual `group/card`, suprimiendo el clic durante `150ms` (`suppressNextClick`) cuando el usuario termina un arrastre `> 8px`.

## Carruseles Horizontales en Biblioteca (`DashLibraryComponent`)

- Utilizan contenedores `overflow-x-auto` con padding de seguridad **`px-2 scroll-px-2`** para evitar que el borde izquierdo o la sombra de la primera tarjeta queden recortados al hacer scroll.
- Separación vertical compacta entre secciones de carpetas para mejorar la densidad informativa en escritorio y móvil.

## Sistema de Animaciones

- **AOS (`aos ^2.3.4`):** animaciones de entrada en scroll (`fade-up`, `duration: 750`, `easing: 'ease-out-cubic'`, `once: true`) inicializadas en `ngAfterViewInit` con `AOS.refresh()` diferido.
- **Angular Animations (`route-animations.ts`):** transiciones fluidas al cambiar entre rutas principales sin saltos bruscos de layout.

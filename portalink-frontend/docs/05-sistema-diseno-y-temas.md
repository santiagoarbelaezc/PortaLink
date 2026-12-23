# 05. Sistema de Diseño Monocromático, Temas y Responsive UI

## Principios Visuales

El ecosistema de interfaces de PortaLink sigue una línea **estrictamente monocromática y minimalista**, evitando adornos innecesarios, puntos decorativos pulsantes o gradientes ruidosos:

- **Superficies en Modo Oscuro:** negro obsidiana `#0a0a0a` para lienzo principal, `#0f0f11` / `white/[0.03]` para tarjetas elevadas y bordes hairline `border-white/[0.08]`.
- **Superficies en Modo Claro:** blanco puro `#ffffff`, fondos secundarios `neutral-50` y bordes `border-neutral-200/90`.
- **Contraste de Acciones Primarias:** botones en negro sólido (`bg-neutral-950 text-white`) en modo claro y blanco/superficie hairline (`bg-white text-black` o `bg-white/[0.06]`) en modo oscuro, usando la clase auxiliar `force-white` cuando se requiere garantizar texto blanco sobre botones oscuros frente a reglas globales de tema.
- **Excepciones Semánticas Controladas:** rojo sobrio únicamente en acciones destructivas (confirmación de eliminación) y alerta de sesión crítica (`< 15m` restantes).

## Persistencia de Tema (`portalink_admin_theme`)

- El panel `/admin` y el espacio `/perfil` alternan dinámicamente entre `'light'` y `'dark'` almacenando la preferencia en `localStorage` bajo `portalink_admin_theme`.
- Al cerrar sesión (`AuthService.clearSession`), la preferencia se restablece a `'light'` para mantener una transición limpia hacia la pantalla de acceso.

## Geometría y Tipografía

- **Alturas y radios unificados:** controles de barra superior y botones interactivos estandarizados en `h-9` y `rounded-xl`, con monogramas de usuario en `rounded-lg` (`w-6 h-6` en header, `w-9 h-9` en sidebar).
- **Números tabulares:** métricas financieras, contadores de biblioteca y temporizador de sesión utilizan `font-mono tabular-nums` para evitar saltos horizontales al actualizarse cada segundo.
- **Adaptación móvil (*Mobile-First*):**
  - Respeto de `env(safe-area-inset-top)` en encabezados móviles.
  - Menú lateral colapsable tipo *drawer* con backdrop en dispositivos pequeños.
  - Carruseles horizontales con `px-2 scroll-px-2` para evitar recorte de bordes en la primera tarjeta.
  - Reorganización de tablas financieras y formularios en tarjetas apiladas legibles en pantallas `< 640px`.

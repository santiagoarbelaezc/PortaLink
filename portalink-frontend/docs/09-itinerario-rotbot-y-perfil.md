# 09. Itinerario, Rotbot IA y Espacio de Perfil (`/perfil`)

## Calendario e Itinerario (`dash-itinerary` + `ItineraryService`)

Gestiona tareas y recordatorios personales vinculados al usuario autenticado:

- **Vistas de planificación:** agenda diaria (`today`), vista semanal (`week`) y listado completo filtrable por estado/prioridad.
- **Ventana de validación:** las fechas de creación se validan dentro de la ventana operativa de 65 días.
- **Notificaciones y recordatorios:** seguimiento de alertas vistas por usuario y disparo de recordatorios pendientes al correo registrado en la cuenta.
- **Rachas (`StreakService` + `DashStreakModalComponent`):** registra consistencia diaria de uso y cumplimiento de objetivos.

## Rotbot English Coach (`dash-rotbot` / `/rotbot`)

Asistente conversacional orientado a práctica de inglés y tutoría inteligente con soporte multimodal:

- **Voz de entrada:** captura de audio mediante `AudioRecorderService` y reconocimiento de voz (`SpeechRecognitionService`) con transcripción respaldada en el backend (failover automático Groq → Gemini).
- **Voz de salida (TTS):** reproducción mediante `SpanishTtsService` / `RobotChatService` con control instantáneo de silencio desde la barra superior (`Voz activa` / `Mudo`) y respeto a cuotas diarias del backend.
- **Intenciones por voz (`VoiceIntentService`):** interpretación de comandos rápidos en el centro de comando (`CommandCenterService`).

## Espacio de Perfil (`/perfil` — `PerfilComponent`)

Rediseñado con la misma línea **monocromática minimalista** del dashboard administrativo y aprovechando el ancho completo (`max-w-[1440px]`):

- **Sidebar minimalista:** encabezado limpio solo con el isotipo (`assets/icons/navbar-logolight.png`), navegación entre **Cuenta**, **Seguridad** y accesos directos de sesión.
- **Datos personales:** actualización de nombre, correo y teléfono vía `AuthService.updateProfile()`, rotando automáticamente el token Sanctum y sincronizando su nueva expiración.
- **Seguridad de contraseña:** formulario de 3 columnas en escritorio con validación en vivo de política de 8+ caracteres, mayúscula, número y carácter especial; al cambiar la contraseña, el backend revoca todas las sesiones y solicita re-autenticación.

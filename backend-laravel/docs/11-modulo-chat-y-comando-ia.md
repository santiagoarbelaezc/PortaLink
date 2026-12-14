# 11. Módulos de Chat IA, Centro de Comando y Robot de Voz

## 1. Visión de los 4 Controladores Conversacionales

PortaLink divide las experiencias de inteligencia artificial en cuatro controladores especializados que comparten `AiGateway` y `AiContentSanitizer`:

| Controlador | Prefijo | Acceso | Propósito |
|---|---|---|---|
| `ChatController` | `/api/chat/*` | Híbrido (público + autenticado) | Asistente conversacional con historial en `chat_sessions` / `chat_messages` y cuotas diarias (`chat_usage_daily`) |
| `ChatAdminController` | `/api/admin/chat` | `auth:sanctum` (`throttle:20,1`) | Copiloto administrativo/estudio con contexto de pizarra sanitizado |
| `CommandCenterController` | `/api/command-center/*` | `auth:sanctum` | Consultas de texto y voz sobre el dashboard, registro de actividad (`dashboard_activity_logs`), radar y sugerencias |
| `RobotChatController` | `/api/robot/*` | Público (`throttle`) | Asistente interactivo tipo robot (incluye alias heredado `/api/robot_chat.php`), TTS y transcripción STT |

## 2. Arquitectura del Pipeline Conversacional y de Voz

```mermaid
flowchart LR
    subgraph Input["Entrada de Usuario"]
        Txt["Texto / Prompt"]
        Aud["Audio Base64 (WebM/MP3/WAV/M4A)"]
        Wb["Contexto Pizarra / Historial"]
    end

    Aud --> STT["AudioTranscriber\n(Groq Whisper → Gemini)"]
    STT --> San["AiContentSanitizer\n(SecretRedactor + Anti-Injection)"]
    Txt --> San
    Wb --> San

    San --> GW["AiGateway\n(Groq multi-key → Gemini)"]
    GW --> Resp["Respuesta Texto / JSON"]
    Resp --> TTS["SpeechSynthesizer\n(ElevenLabs multi-key → MP3 Base64)"]
```

## 3. Control de Cuotas Diarias y Persistencia

- **Sesiones (`chat_sessions`)**: se vinculan a `user_id` si el usuario está autenticado, o a `session_token` para visitantes anónimos, con bandera `is_active` y `chat_mode`.
- **Historial (`chat_messages`)**: almacena turnos `user`/`assistant`; `GET /api/chat/history` exige autenticación (`auth:sanctum`), mientras que `DELETE /api/chat/clear` reinicia la sesión activa.
- **Límites diarios (`chat_usage_daily`)**:
  - Controlados por `RATE_LIMIT_ENABLED`, `RATE_LIMIT_USER` (default `100` mensajes/día) y `RATE_LIMIT_ANONYMOUS` (default `20` mensajes/día).
  - Índices únicos `(user_id, usage_date)` y `(session_token, usage_date)` garantizan conteo atómico por día.
- **Radar y Actividad (`dashboard_activity_logs`)**:
  - `POST /api/command-center/activity` registra acciones recientes por `section` y `activity_type`.
  - `GET /api/command-center/radar`, `/suggestions` y `/recent-activities` alimentan el tablero inteligente con prompts sugeridos.

## 4. Endpoints Consolidados

| Método | Ruta | Límite / Auth |
|---|---|---|
| `POST` | `/api/chat/send` | `throttle:10,1` |
| `GET` | `/api/chat/usage` | `throttle:30,1` |
| `DELETE` | `/api/chat/clear` | `throttle:10,1` |
| `GET` | `/api/chat/history` | `auth:sanctum` |
| `POST` | `/api/admin/chat` | `auth:sanctum`, `throttle:20,1` |
| `POST` | `/api/command-center/query` | `auth:sanctum`, `throttle:10,1` |
| `POST` | `/api/command-center/query-audio` | `auth:sanctum`, `throttle:5,1` |
| `POST` | `/api/command-center/activity` | `auth:sanctum` |
| `GET` | `/api/command-center/suggestions` · `/radar` · `/recent-activities` | `auth:sanctum` |
| `POST` | `/api/robot/chat` · `/api/robot_chat.php` | `throttle:10,1` |
| `POST` | `/api/robot/tts` · `/api/robot/transcribe` | `throttle:5,1` |

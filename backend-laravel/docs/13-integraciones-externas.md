# 13. Integraciones Externas y Servicios Multimedia

## 1. Mapa de Proveedores Externos

Todas las llamadas salientes a APIs de terceros están encapsuladas en `app/Services/Integrations/` y `app/Services/Ai/`, utilizando el cliente HTTP de Laravel (`Illuminate\Support\Facades\Http`) con timeouts acotados, validación estricta de respuestas y sin exponer credenciales en logs.

| Servicio | Clase | Proveedor(es) | Timeout | Límite / Validación |
|---|---|---|---|---|
| Imágenes públicas | `CloudinaryImageUploader` | Cloudinary Upload API v1_1 | `30s` | Solo admin, `throttle:10,1`, firma SHA-1, exige `https://` en `secure_url` |
| Síntesis de voz (TTS) | `SpeechSynthesizer` | ElevenLabs (`eleven_turbo_v2_5`) | `20s` | Multi-key failover, `voiceId` regex `^[A-Za-z0-9_-]{1,64}$`, audio máximo `8 MB` |
| Transcripción (STT) | `AudioTranscriber` | Groq (`whisper-large-v3-turbo`) → Gemini | `25s` | Audio binario máximo `5 MB`, lista blanca estricta de MIME |
| Completado LLM | `AiGateway` | Groq (11 keys) → Gemini (6 keys) | `15s` | `max_tokens <= 4096`, fallback multi-modelo |

## 2. Subida Firmada a Cloudinary (`CloudinaryImageUploader`)

- Endpoint: `POST /api/integrations/public-images` (`auth:sanctum` + `EnforceSessionLifetime` + `EnsureAdministrator` + `throttle:10,1`).
- Calcula firma autenticada `sha1("folder={$folder}&timestamp={$timestamp}{$apiSecret}")` hacia `CLOUDINARY_PUBLIC_FOLDER` (default `portalink_public`).
- Renombra el archivo con `Str::uuid()` para evitar colisiones o path traversal.
- Devuelve `{ url, secure_url, public_id, width, height, format, bytes }`.

## 3. Transcripción de Audio (`AudioTranscriber`)

Formatos MIME permitidos:
- `audio/aac`, `audio/m4a`, `audio/mp4`, `audio/mpeg`, `audio/ogg`, `audio/wav`, `audio/webm`, `audio/x-m4a` (normalizado a `audio/mp4`).

Validaciones de entrada:
- Soporta tanto Base64 crudo como `data:<mime>;base64,...` verificando coherencia entre el encabezado y el parámetro `mimeType`.
- Rechaza payloads Base64 > `7 MB` o binarios decodificados > `5 MB` con `InvalidArgumentException`.
- Estrategia de failover: intenta primero todas las claves Groq con `whisper-large-v3-turbo` (`temperature: 0`, transcripción literal) y, si fallan, recurre a Gemini `generateContent` con `inline_data`.

## 4. Síntesis de Voz (`SpeechSynthesizer`)

- Consume `POST https://api.elevenlabs.io/v1/text-to-speech/{voiceId}` con `Accept: audio/mpeg`.
- Rota automáticamente entre `ELEVENLABS_API_KEY`, `ELEVENLABS_API_KEY_2` y `ELEVENLABS_API_KEY_3`.
- Verifica que la cabecera `Content-Type` comience con `audio/` y que el cuerpo no exceda `8 MB`, devolviendo un Data URI `data:audio/mpeg;base64,...`.

# 14. Arquitectura de IA Conversacional, Voz y Copilotos

## Ecosistema de Experiencias IA en el Frontend

PortaLink integra cuatro flujos de inteligencia artificial diferenciados por contexto y nivel de permisos:

1. **Chat Flotante Público (`AiChatFloatingComponent` + `ChatStateService` + `GeminiService`):**
   - Opera con token de sesión anónima o usuario autenticado.
   - Respeta cuotas diarias del servidor; al alcanzar el límite despliega `ChatLimitModalComponent`.
2. **Rotbot English Coach (`RotbotComponent` / `DashRotbotComponent` + `RobotChatService`):**
   - Soporta modos conversacionales (`RotbotMode`) para práctica de inglés y tutoría interactiva.
   - Combina entrada de voz (`AudioRecorderService` / `SpeechRecognitionService`) y salida hablada (`SpanishTtsService` / TTS ElevenLabs con cuota diaria).
3. **Centro de Comando Ejecutivo (`DashHomeComponent` + `CommandCenterService`):**
   - Permite consultas por texto y audio sobre métricas personales (finanzas, itinerario, actividad reciente).
   - El audio se transcribe temporalmente en el backend sin persistir la transcripción en disco/BD.
4. **Copiloto de Biblioteca (`DashLibraryComponent` + `LibraryAiService` + `CopilotMarkdownService`):**
   - Resúmenes contextuales, generación de quizzes normalizados y validación de código con redacción previa de secretos.

## Flujo de Voz (STT → LLM → TTS)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Mic as AudioRecorder / SpeechRecognition
    participant Svc as RobotChatService / CommandCenterService
    participant API as Backend Laravel (Groq -> Gemini)
    participant TTS as SpanishTtsService / ElevenLabs

    U->>Mic: Pulsa grabar y habla
    Mic-->>Svc: Blob de audio o texto reconocido
    Svc->>API: POST /api/robot-chat o /api/command-center/audio
    API-->>Svc: Respuesta JSON validada + texto
    alt Voz activa (!rotbotMuted)
        Svc->>TTS: Sintetizar respuesta
        TTS-->>U: Reproducción de audio
    else Modo mudo (rotbotMuted)
        Svc-->>U: Solo respuesta textual renderizada
    end
```

## Manejo de Errores de Proveedores

El frontend nunca fabrica respuestas exitosas simuladas cuando un proveedor LLM/TTS falla: muestra mensajes de error transparentes y mantiene intacto el historial del usuario para reintentar.

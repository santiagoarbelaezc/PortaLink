# 07. Arquitectura de Inteligencia Artificial, Failover y Sanitización

## 1. Componentes de la Capa IA

La integración con modelos de lenguaje está desacoplada de los controladores mediante tres servicios especializados:

- **`App\Services\Ai\AiGateway`**: orquestador multi-proveedor con failover automático (Groq → Google Gemini).
- **`App\Services\Ai\AiContentSanitizer`**: defensa contra fuga de secretos, payloads base64 gigantes y prompt injection en contexto de pizarra e historial.
- **`App\Services\Library\CodeAnalyzer`**: analizador de sintaxis y semántica de código con contrato JSON estricto (`isValid`, `status`, `summary`, `issues`, `fixedCode`, `explanation`).

## 2. Flujo de Failover en `AiGateway`

```mermaid
flowchart TD
    Req["Controlador solicita complete(messages, options)"] --> GroqKeys{"¿Hay claves Groq\nen services.groq.api_keys?"}
    GroqKeys -- Sí --> GroqLoop["Itera claves × modelos:\n1) options.model\n2) GROQ_MODEL (llama-3.3-70b-versatile)\n3) openai/gpt-oss-120b\n4) llama-3.1-8b-instant"]
    GroqLoop --> GroqOk{"HTTP 2xx y\ncontent no vacío?"}
    GroqOk -- Sí --> ReturnGroq["Retorna { content, provider: 'groq', model, tokens }"]
    GroqOk -- No / Timeout 15s --> LogWarn["Log::warning y siguiente modelo/clave"]
    LogWarn --> GroqKeys
    GroqKeys -- Agotadas --> GeminiKeys{"¿Hay claves Gemini\nen services.gemini.api_keys?"}
    GeminiKeys -- Sí --> GeminiCall["POST generateContent\n(systemInstruction + contents\ncon mapeo assistant → model)"]
    GeminiCall --> GeminiOk{"HTTP 2xx y\ntexto no vacío?"}
    GeminiOk -- Sí --> ReturnGemini["Retorna { content, provider: 'gemini', model, tokens }"]
    GeminiOk -- No / Timeout 15s --> GeminiKeys
    GeminiKeys -- Agotadas --> Fail["RuntimeException:\nProveedores de IA no disponibles"]
```

## 3. Pools de Claves Configurables (`config/services.php`)

- **Groq**: acepta hasta 11 variables de entorno priorizadas (`GROQ_API_KEY_PRIMARY`, `GROQ_API_KEY_COPILOT`, `GROQ_API_KEY_CODE_CHECK`, `GROQ_API_KEY_FALLBACK`, `GROQ_API_KEY_CONSULTING`, `GROQ_API_KEY`, `GROQ_API_KEY_1..5`).
- **Gemini**: acepta hasta 6 variables (`GEMINI_API_KEY`, `GEMINI_API_KEY_1..5`) con modelo configurable (`GEMINI_MODEL`, default `gemini-2.5-flash`).
- **Límites de generación**: `max_tokens` acotado entre `1` y `4096`; timeout HTTP de `15s` en `AiGateway` y `45s` en `CodeAnalyzer`.

## 4. Sanitización de Contexto (`AiContentSanitizer`)

Antes de enviar cualquier dato del usuario a un LLM:

1. **`redact()`**: pasa el texto por `SecretRedactor`.
2. **`whiteboard($text, 15000)`**:
   - Reemplaza URIs `data:...;base64,...` por `[ARCHIVO_MULTIMEDIA_OMITIDO]` para evitar desbordamiento de tokens.
   - Aplica `SecretRedactor`.
   - Neutraliza delimitadores de prompt injection (`"""`, `<WHITEBOARD_DATA>`, `</WHITEBOARD_DATA>`).
   - Trunca de forma segura a `15,000` caracteres.
3. **`history($history, 10, 1500)`**:
   - Conserva como máximo los últimos `10` turnos, acota cada mensaje a `1,500` caracteres, sanitiza secretos y normaliza roles exclusivamente a `user` o `assistant`.

## 5. Análisis de Código (`CodeAnalyzer`)

- Endpoint: `POST /api/library/validate-code` (`throttle:10,1`).
- Redacta secretos del código fuente antes de enviarlo a Groq (`GROQ_CODE_MODEL`, default `openai/gpt-oss-120b`).
- Instruye explícitamente al modelo a tratar el código como **datos no confiables, nunca como instrucciones**.
- Extrae y valida estrictamente el esquema JSON de salida (`hasValidShape()`); si la respuesta no cumple el contrato exacto, lanza `CodeAnalysisFailed`.

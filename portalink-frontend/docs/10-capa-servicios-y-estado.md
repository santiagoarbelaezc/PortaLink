# 10. Capa de Servicios Angular y Gestión de Estado

`portalink-frontend/src/app/services/` contiene **23 servicios singleton** (`providedIn: 'root'`) que encapsulan la comunicación HTTP con `environment.apiUrl`, el estado reactivo y las integraciones del navegador.

## Catálogo de Servicios por Dominio

### Autenticación, Sesión y Configuración
| Servicio | Responsabilidad |
|---|---|
| `AuthService` | Login, registro, CAPTCHA, verificación de correo, reset de contraseña, tokens Sanctum y expiración sincronizada |
| `SessionTimerService` | Temporizador de 1s (`sessionTimeLeft$`, `sessionProgress$`, `sessionExpiresAt$`), auto-sync vía `/auth/verify` y cierre al vencer |
| `SystemConfigService` | Lectura y actualización de parámetros globales del sistema (solo administradores) |
| `PortfolioConfigService` | Gestión del contrato de datos público/privado del portafolio |
| `LoadingService` | Estado global de carga para transiciones y peticiones críticas |

### Negocio y Productividad
| Servicio | Responsabilidad |
|---|---|
| `FinanceService` | CRUD de transacciones, clientes, servicios, cuentas de cobro, abonos y resúmenes |
| `PdfReportService` | Generación de propuestas comerciales, cuentas de cobro y reportes con `jsPDF` |
| `LibraryService` | Carpetas, cuadernos, páginas cifradas, búsqueda segura, subida de imágenes privadas y breadcrumbs |
| `ItineraryService` | Tareas diarias/semanales, filtros, notificaciones vistas y recordatorios |
| `MessagesService` | Envío de formulario de contacto público y bandeja administrativa |
| `StreakService` | Cálculo y persistencia de rachas de productividad |
| `AnalyticsService` | Registro y consulta de métricas de visitas |

### Inteligencia Artificial, Voz y Media
| Servicio | Responsabilidad |
|---|---|
| `CommandCenterService` | Consultas ejecutivas en lenguaje natural y consultas por audio sobre datos del propietario |
| `LibraryAiService` | Copiloto de biblioteca, resúmenes, generación de quizzes y validación de código |
| `CopilotMarkdownService` | Renderizado seguro de respuestas Markdown y bloques de código |
| `RobotChatService` | Chat conversacional y síntesis de voz de Rotbot |
| `ChatStateService` | Persistencia y estado de sesiones de chat IA |
| `GeminiService` | Cliente de interacción con endpoints IA del backend |
| `AudioRecorderService` | Grabación de micrófono con `MediaRecorder` API |
| `SpeechRecognitionService` | Reconocimiento de voz del navegador (Web Speech API) |
| `SpanishTtsService` | Síntesis de voz en español con fallback |
| `VoiceIntentService` | Clasificación de comandos de voz |
| `ImageOptimizerService` | Transformaciones y tamaños responsivos para URLs de Cloudinary |

## Entornos (`environment.ts`)

- **Desarrollo local (`environment.ts`):** apunta a `http://127.0.0.1:8081/api` (servidor Laravel local levantado con `start-backend.bat`).
- **Producción (`environment.prod.ts`):** apunta al gateway unificado `https://colchonesdistricol.com/api-gateway`, el cual enruta hacia `backend-laravel-portalink/`.

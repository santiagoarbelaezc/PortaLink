# Arquitectura Full-Stack e Integración Frontend ↔ Backend (PortaLink)

## Topología de Producción y Desarrollo

PortaLink opera bajo una arquitectura desacoplada **SPA + API REST**, donde el frontend Angular 21 consume el backend Laravel 12 a través de un gateway seguro alojado en Hostinger:

```mermaid
flowchart LR
    User["Usuario / Administrador"] --> SPA["portalink-frontend (Angular 21 SPA)"]
    SPA -->|HTTPS + Bearer Sanctum| GW["public_html/api-gateway/index.php"]
    GW -->|Bootstrap interno| Laravel["backend-laravel-portalink/ (Laravel 12 / PHP 8.3)"]
    Laravel --> MySQL["MySQL (u870397049_portalink)"]
    Laravel --> Vault["Almacenamiento Privado Cifrado (storage/app/private)"]
    Laravel --> AI["Groq -> Gemini (Failover LLM + STT)"]
    Laravel --> Media["Cloudinary (público) / ElevenLabs (TTS)"]
    Laravel --> SMTP["SMTP (Verificación, Reset, Recordatorios)"]
```

## Mapa de Contratos Entre Servicios Angular y Controladores Laravel

| Servicio Frontend (`portalink-frontend`) | Endpoints API (`backend-laravel`) | Seguridad / Aislamiento |
|---|---|---|
| `AuthService` + `SessionTimerService` | `/api/auth/{captcha,register,login,verify,logout,profile,password,users}` | Sanctum Bearer + `expires_at` sync + RBAC admin |
| `FinanceService` | `/api/finances/{transactions,clients,services,invoices,summary}` | Scoped por `user_id` + cifrado `FINv1:` en campos sensibles |
| `LibraryService` | `/api/library/{folders,notebooks,pages,search,images}` | Scoped por propietario + cifrado `ENCv1:` + imágenes privadas |
| `LibraryAiService` | `/api/library/validate-code`, `/api/chat-admin/*` | `SecretRedactor` previo a Groq/Gemini |
| `ItineraryService` | `/api/itinerary/{tasks,week,today,reminders}` | Scoped por propietario + ventana 65 días + correo verificado |
| `CommandCenterService` | `/api/command-center/{query,audio,activity}` | Solo agregados del propietario + redacción de detalles |
| `RobotChatService` | `/api/robot-chat/*` | Cuotas diarias de chat y TTS + límite de longitud |
| `MessagesService` & `PortfolioConfigService` | `/api/messages/*`, `/api/sites/*` | Escritura pública acotada / moderación solo admin |
| `SystemConfigService` | `/api/config`, `/api/config/settings` | Exclusivo administradores (`EnsureAdministrator`) |

## Convenciones de Entorno Local

| Componente | Script de Inicio | URL Local |
|---|---|---|
| Backend Laravel 12 | `start-backend.bat` | `http://127.0.0.1:8081/api` |
| Frontend Angular 21 | `start-frontend.bat` | `http://localhost:4201` |
| Arranque combinado | `start-dev.bat` | Frontend + Backend en paralelo |

## Workflows de Entrega Continua (`.github/workflows/`)

- **`deploy.yml`:** compila `portalink-frontend` en modo producción y despliega los artefactos estáticos.
- **`deploy-backend.yml`:** ejecuta la suite PHPUnit completa (`67` pruebas) sobre PHP 8.3, sincroniza `backend-laravel/` fuera de `public_html`, despliega `api-gateway/`, aplica `php artisan migrate --force` y valida `/api-gateway/health`.

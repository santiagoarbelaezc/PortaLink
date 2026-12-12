# 03. Diagrama de Clases UML — PortaLink Laravel API

## 1. Modelos de Dominio (Eloquent)

```mermaid
classDiagram
    class User {
        +int id
        +string nombre
        +string email
        +string password
        +string telefono
        +string rol
        +bool verified
        +string avatar
        +string bio
        +isAdministrator() bool
    }

    class LibraryFolder {
        +int id
        +int user_id
        +string name
        +string description
        +string color
        +string icon
        +int order_index
        +notebooks() HasMany
        +pages() HasManyThrough
    }

    class LibraryNotebook {
        +int id
        +int folder_id
        +int user_id
        +string title
        +string description
        +string color
        +string icon
        +bool is_favorite
        +int order_index
        +folder() BelongsTo
        +pages() HasMany
    }

    class LibraryPage {
        +int id
        +int notebook_id
        +string title
        +string slug
        +string content
        +string tags
        +bool is_pinned
        +int order_index
        +notebook() BelongsTo
    }

    class LibraryImage {
        +string id
        +int user_id
        +string path
        +string mime_type
        +int width
        +int height
        +int size
        +datetime created_at
    }

    class UserSite {
        +int id
        +int user_id
        +array site_data
        +string slug
        +datetime updated_at
    }

    class ContactMessage {
        +int id
        +string name
        +string email
        +string subject
        +string message
        +string status
    }

    class ItineraryTask {
        +int id
        +int user_id
        +string title
        +string description
        +string type
        +date task_date
        +time task_time
        +string reminder_email
        +bool reminder_sent
        +string status
        +bool completed
    }

    class ItineraryNotification {
        +int id
        +int user_id
        +int task_id
        +string type
        +string title
        +string message
        +bool is_read
        +bool seen
        +datetime seen_at
    }

    User "1" --> "0..*" LibraryFolder : owns
    User "1" --> "0..*" LibraryImage : owns
    User "1" --> "0..1" UserSite : publishes
    User "1" --> "0..*" ItineraryTask : plans
    User "1" --> "0..*" ItineraryNotification : receives
    LibraryFolder "1" --> "0..*" LibraryNotebook : contains
    LibraryNotebook "1" --> "0..*" LibraryPage : contains
    ItineraryTask "1" --> "0..*" ItineraryNotification : triggers
```

## 2. Controladores HTTP, Middlewares y Servicios de Dominio

```mermaid
classDiagram
    class EnforceSessionLifetime {
        +handle(Request, Closure) Response
    }

    class EnsureAdministrator {
        +handle(Request, Closure) Response
    }

    class AuthController {
        +captcha() JsonResponse
        +register(Request) JsonResponse
        +login(Request) JsonResponse
        +sessionLogin(Request) JsonResponse
        +verify(Request) JsonResponse
        +logout(Request) JsonResponse
        +updateProfile(Request) JsonResponse
        +updatePassword(Request) JsonResponse
        +verifyEmail(Request) JsonResponse
        +resendVerification(Request) JsonResponse
        +forgotPassword(Request) JsonResponse
        +resetPassword(Request) JsonResponse
        +users() JsonResponse
        +updateUserRole(Request, int) JsonResponse
        +deleteUser(Request, int) JsonResponse
    }

    class FinanceController {
        -FinanceCipher cipher
        +dashboard(Request) JsonResponse
        +clients(Request) JsonResponse
        +services(Request) JsonResponse
        +proposals(Request) JsonResponse
        +invoices(Request) JsonResponse
        +invoicePayments(Request, int) JsonResponse
        +controlSummary(Request) JsonResponse
        +transactions(Request) JsonResponse
    }

    class LibraryController {
        +folders(Request) JsonResponse
        +reorderFolders(Request) JsonResponse
        +notebooks(Request) JsonResponse
        +reorderNotebooks(Request) JsonResponse
        +pages(Request, VaultCipher) JsonResponse
        +search(Request, VaultCipher) JsonResponse
        +uploadImage(Request, VaultCipher) JsonResponse
        +showImage(Request, string, VaultCipher) Response
        +validateCode(Request, CodeAnalyzer) JsonResponse
    }

    class ChatController {
        -AiGateway ai
        -AiContentSanitizer sanitizer
        +sendMessage(Request) JsonResponse
        +history(Request) JsonResponse
        +usage(Request) JsonResponse
        +clearHistory(Request) JsonResponse
    }

    class ChatAdminController {
        -AiGateway ai
        -AiContentSanitizer sanitizer
        +handle(Request) JsonResponse
    }

    class CommandCenterController {
        -AiGateway ai
        -AiContentSanitizer sanitizer
        -AudioTranscriber transcriber
        +query(Request) JsonResponse
        +queryAudio(Request) JsonResponse
        +logActivity(Request) JsonResponse
        +suggestions(Request) JsonResponse
        +radar(Request) JsonResponse
        +recentActivities(Request) JsonResponse
    }

    class RobotChatController {
        -AiGateway ai
        -AiContentSanitizer sanitizer
        -SpeechSynthesizer synthesizer
        -AudioTranscriber transcriber
        +chat(Request) JsonResponse
        +generateTts(Request) JsonResponse
        +transcribe(Request) JsonResponse
    }

    class ItineraryController {
        +index(Request) JsonResponse
        +week(Request) JsonResponse
        +today(Request) JsonResponse
        +notifications(Request) JsonResponse
        +markNotificationSeen(Request, int) JsonResponse
        +create(Request) JsonResponse
        +update(Request, int) JsonResponse
        +toggle(Request, int) JsonResponse
        +delete(Request, int) JsonResponse
        +checkReminders(Request) JsonResponse
    }

    class SiteController {
        +mine(Request) JsonResponse
        +save(Request) JsonResponse
        +show(string) JsonResponse
    }

    class MessagesController {
        +send(Request) JsonResponse
        +index() JsonResponse
        +updateStatus(Request, int) JsonResponse
        +delete(Request, int) JsonResponse
    }

    class SystemConfigController {
        +show(Request) JsonResponse
        +showLegacy(Request) JsonResponse
        +update(Request) JsonResponse
    }

    class IntegrationController {
        -CloudinaryImageUploader uploader
        +uploadPublicImage(Request) JsonResponse
    }

    class FinanceCipher {
        -VaultCipher legacyCipher
        +encrypt(?string) ?string
        +decrypt(?string) ?string
    }

    class VaultCipher {
        +isEncrypted(?string) bool
        +encrypt(?string) string
        +decrypt(?string) string
    }

    class SecretRedactor {
        +redact(string) string
    }

    class CodeAnalyzer {
        -SecretRedactor redactor
        +analyze(string, string) array
    }

    class AiGateway {
        +complete(array, array) array
    }

    class AiContentSanitizer {
        -SecretRedactor redactor
        +redact(?string) string
        +whiteboard(?string, int) string
        +history(mixed, int, int) array
    }

    class AudioTranscriber {
        +transcribe(string, string) string
    }

    class SpeechSynthesizer {
        +synthesize(string, ?string, string) string
    }

    class CloudinaryImageUploader {
        +upload(UploadedFile) array
    }

    FinanceController --> FinanceCipher
    FinanceCipher --> VaultCipher
    LibraryController --> VaultCipher
    LibraryController --> CodeAnalyzer
    CodeAnalyzer --> SecretRedactor
    ChatController --> AiGateway
    ChatController --> AiContentSanitizer
    ChatAdminController --> AiGateway
    ChatAdminController --> AiContentSanitizer
    CommandCenterController --> AiGateway
    CommandCenterController --> AiContentSanitizer
    CommandCenterController --> AudioTranscriber
    RobotChatController --> AiGateway
    RobotChatController --> AiContentSanitizer
    RobotChatController --> SpeechSynthesizer
    RobotChatController --> AudioTranscriber
    AiContentSanitizer --> SecretRedactor
    IntegrationController --> CloudinaryImageUploader
```

## 3. Notificaciones

| Clase | Canal | Disparada desde | Propósito |
|---|---|---|---|
| `App\Notifications\EmailVerificationLink` | `mail` | `AuthController::register`, `resendVerification` | Enlace firmado de verificación de correo |
| `App\Notifications\PasswordResetLink` | `mail` | `AuthController::forgotPassword` | Enlace de recuperación de contraseña |
| `App\Notifications\ItineraryTaskReminder` | `mail` | `ItineraryController::checkReminders` | Recordatorio programado de tarea del itinerario |

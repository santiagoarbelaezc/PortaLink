# 10. Módulo de Itinerario, Recordatorios y Notificaciones

## 1. Propósito y Modelos

El módulo de itinerario (`/api/itinerary/*`), implementado en `App\Http\Controllers\Api\ItineraryController`, administra la agenda personal del usuario con vistas filtradas (listado completo, semana en curso y tareas del día), estados de cumplimiento y alertas por correo electrónico y en aplicación.

### Modelos Eloquent
- **`ItineraryTask`** (`itinerary_tasks`): título, descripción, `type` (default `general`), `task_date`, `task_time`, `reminder_email`, `reminder_sent`, `reminder_sent_at`, `status`, `completed`, `completed_at`.
- **`ItineraryNotification`** (`itinerary_notifications`): `user_id`, `task_id`, `type` (`reminder`), `title`, `message`, `is_read`, `seen`, `seen_at`, `sent_at`.

## 2. Flujo de Verificación y Envío de Recordatorios

```mermaid
sequenceDiagram
    actor U as Usuario / Dashboard
    participant IC as ItineraryController
    participant DB as MySQL (itinerary_tasks / notifications)
    participant N as ItineraryTaskReminder (Mail)

    U->>IC: POST o GET /api/itinerary/reminders/check (throttle:10,1)
    IC->>DB: Busca tareas pendientes del usuario con reminder_sent=false y fecha/hora vencida o próxima
    loop Por cada tarea elegible
        IC->>N: Envía notificación por correo a reminder_email (o email del usuario)
        IC->>DB: Marca reminder_sent=true y reminder_sent_at=now()
        IC->>DB: Inserta registro en itinerary_notifications (seen=false)
    end
    IC-->>U: 200 OK (resumen de recordatorios disparados)

    U->>IC: GET /api/itinerary/notifications
    IC-->>U: Lista de notificaciones pendientes/recientes
    U->>IC: POST /api/itinerary/notifications/{taskId}/seen
    IC->>DB: Marca seen=true, is_read=true, seen_at=now()
    IC-->>U: 200 OK
```

## 3. Catálogo de Notificaciones del Backend

Además del recordatorio de itinerario, el backend centraliza el envío de correos mediante clases `Illuminate\Notifications\Notification`:

| Clase | Destinatario | Evento disparador |
|---|---|---|
| `App\Notifications\ItineraryTaskReminder` | Usuario / `reminder_email` | `ItineraryController::checkReminders` |
| `App\Notifications\EmailVerificationLink` | Usuario recién registrado | `AuthController::register` / `resendVerification` |
| `App\Notifications\PasswordResetLink` | Usuario solicitante | `AuthController::forgotPassword` |

## 4. Endpoints del Módulo

| Método | Ruta | Middleware | Acción |
|---|---|---|---|
| `GET` | `/api/itinerary` | `auth:sanctum` | Listar todas las tareas del usuario |
| `GET` | `/api/itinerary/week` | `auth:sanctum` | Tareas de la semana actual |
| `GET` | `/api/itinerary/today` | `auth:sanctum` | Tareas del día |
| `GET` | `/api/itinerary/notifications` | `auth:sanctum` | Consultar notificaciones |
| `POST` | `/api/itinerary/notifications/{taskId}/seen` | `auth:sanctum` | Marcar notificación como vista |
| `GET/POST` | `/api/itinerary/reminders/check` | `throttle:10,1` | Evaluar y enviar recordatorios |
| `POST` | `/api/itinerary` | `throttle:30,1` | Crear nueva tarea |
| `PUT` | `/api/itinerary/{id}` | `auth:sanctum` | Actualizar tarea |
| `PATCH` | `/api/itinerary/{id}/toggle` | `auth:sanctum` | Alternar completada/pendiente |
| `DELETE` | `/api/itinerary/{id}` | `auth:sanctum` | Eliminar tarea |

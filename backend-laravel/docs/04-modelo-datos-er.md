# 04. Modelo de Datos y Diagrama Entidad-Relación (ER)

## 1. Diagrama ER Completo

```mermaid
erDiagram
    USUARIOS {
        bigint id PK
        string nombre
        string email UK
        string password
        string telefono
        string rol
        boolean verified
        string avatar
        text bio
        timestamp created_at
        timestamp updated_at
    }

    PERSONAL_ACCESS_TOKENS {
        bigint id PK
        string tokenable_type
        bigint tokenable_id FK
        string name
        string token UK
        text abilities
        timestamp expires_at
    }

    EMAIL_VERIFICATIONS {
        bigint id PK
        bigint user_id FK
        string token
        timestamp expires_at
        boolean used
    }

    LOGIN_ATTEMPTS {
        bigint id PK
        string email
        string ip_address
        timestamp attempted_at
    }

    PASSWORD_RESETS {
        bigint id PK
        string email
        string token
        timestamp expires_at
        boolean used
    }

    NOTEBOOK_FOLDERS {
        int id PK
        int user_id FK
        string name
        text description
        string color
        string icon
        int order_index
    }

    NOTEBOOK_MODULES {
        int id PK
        int folder_id FK
        int user_id FK
        string title
        text description
        string color
        string icon
        boolean is_favorite
        int order_index
    }

    NOTEBOOK_PAGES {
        int id PK
        int notebook_id FK
        string title
        string slug
        longtext content
        string tags
        boolean is_pinned
        int order_index
    }

    LIBRARY_IMAGES {
        uuid id PK
        int user_id FK
        string path UK
        string mime_type
        int width
        int height
        bigint size
        timestamp created_at
    }

    USER_SITES {
        int id PK
        int user_id UK
        json site_data
        string slug UK
        timestamp updated_at
    }

    CONTACT_MESSAGES {
        int id PK
        string name
        string email
        string subject
        text message
        string status
        timestamp created_at
    }

    ITINERARY_TASKS {
        int id PK
        int user_id FK
        string title
        text description
        string type
        date task_date
        time task_time
        string reminder_email
        boolean reminder_sent
        string status
        boolean completed
    }

    ITINERARY_NOTIFICATIONS {
        int id PK
        int user_id FK
        int task_id FK
        string type
        string title
        text message
        boolean is_read
        boolean seen
        timestamp seen_at
    }

    FINANCE_CLIENTS {
        int id PK
        int user_id FK
        string name
        string email
        string phone
        string company
        text tax_id
        text address
        text notes
    }

    FINANCE_SERVICES {
        int id PK
        int user_id FK
        string name
        text description
        decimal price
        string category
    }

    FINANCE_SOFTWARE_PROPOSALS {
        int id PK
        int user_id FK
        int service_id FK
        string project_title
        string client_name
        decimal total_amount
        string payment_terms
        string delivery_time
        longtext items
    }

    FINANCE_INVOICES {
        int id PK
        int user_id FK
        int client_id FK
        string invoice_number
        string title
        date issue_date
        date due_date
        string status
        decimal subtotal
        decimal tax_amount
        decimal total_amount
        text notes
    }

    FINANCE_INVOICE_ITEMS {
        int id PK
        int invoice_id FK
        int service_id FK
        text description
        decimal quantity
        decimal unit_price
        decimal total_price
    }

    FINANCE_INVOICE_PAYMENTS {
        int id PK
        int invoice_id FK
        int user_id FK
        decimal amount
        date payment_date
        string payment_method
        text notes
        int transaction_id FK
    }

    FINANCE_TRANSACTIONS {
        int id PK
        int user_id FK
        string type
        string concept
        string category
        int client_id FK
        decimal amount_cop
        decimal amount_usd
        string currency
        date transaction_date
        string status
        text notes
    }

    CHAT_SESSIONS {
        string id PK
        int user_id FK
        string session_token
        boolean is_active
        string chat_mode
    }

    CHAT_MESSAGES {
        int id PK
        string session_id FK
        string role
        text content
    }

    CHAT_USAGE_DAILY {
        int id PK
        int user_id FK
        string session_token
        string ip_address
        date usage_date
        int message_count
    }

    DASHBOARD_ACTIVITY_LOGS {
        int id PK
        int user_id FK
        string activity_type
        string section
        string title
        text details
        string suggested_prompt
    }

    SYSTEM_SETTINGS {
        int id PK
        string key UK
        text value
        timestamp updated_at
    }

    USUARIOS ||--o{ PERSONAL_ACCESS_TOKENS : has
    USUARIOS ||--o{ EMAIL_VERIFICATIONS : verifies
    USUARIOS ||--o{ NOTEBOOK_FOLDERS : owns
    NOTEBOOK_FOLDERS ||--o{ NOTEBOOK_MODULES : contains
    NOTEBOOK_MODULES ||--o{ NOTEBOOK_PAGES : contains
    USUARIOS ||--o{ LIBRARY_IMAGES : stores
    USUARIOS ||--o| USER_SITES : publishes
    USUARIOS ||--o{ ITINERARY_TASKS : schedules
    ITINERARY_TASKS ||--o{ ITINERARY_NOTIFICATIONS : triggers
    USUARIOS ||--o{ FINANCE_CLIENTS : manages
    USUARIOS ||--o{ FINANCE_SERVICES : offers
    FINANCE_SERVICES ||--o{ FINANCE_SOFTWARE_PROPOSALS : links
    FINANCE_CLIENTS ||--o{ FINANCE_INVOICES : billed_in
    FINANCE_INVOICES ||--o{ FINANCE_INVOICE_ITEMS : details
    FINANCE_INVOICES ||--o{ FINANCE_INVOICE_PAYMENTS : paid_by
    FINANCE_TRANSACTIONS ||--o| FINANCE_INVOICE_PAYMENTS : records
    USUARIOS ||--o{ CHAT_SESSIONS : chats
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains
    USUARIOS ||--o{ DASHBOARD_ACTIVITY_LOGS : logs
```

## 2. Estrategia de Migraciones Idempotentes

Todas las migraciones en `database/migrations/` están diseñadas para **adoptar sin riesgo** la base de datos MySQL ya existente en producción (`backend-php/`):

1. **Verificación defensiva**: antes de crear una tabla se valida `Schema::hasTable(...)`; si ya existe, solo se agregan las columnas faltantes con `Schema::hasColumn(...)`.
2. **Rollback no destructivo**: los métodos `down()` de las tablas de negocio (`usuarios`, biblioteca, finanzas, itinerario, sitios, chat, configuración) **no ejecutan `dropIfExists()`**, garantizando que un `migrate:rollback` jamás elimine datos reales de producción.
3. **Adaptación de tipos para cifrado**: `finance_clients.tax_id` se amplía a `TEXT` (`->change()`) para almacenar cargas cifradas `FINv1:` sin truncamiento.
4. **Índices estratégicos**: índices compuestos en `login_attempts(email, attempted_at)`, `contact_messages(status, created_at)`, `chat_sessions(user_id, is_active)` y unicidad en `chat_usage_daily(user_id, usage_date)` y `chat_usage_daily(session_token, usage_date)`.

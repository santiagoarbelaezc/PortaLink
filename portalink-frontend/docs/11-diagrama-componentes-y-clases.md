# 11. Diagrama de Componentes y Clases del Frontend

## Árbol Jerárquico de Componentes

`portalink-frontend` utiliza **Angular Standalone Components** sin `NgModule`. El árbol raíz `AppComponent` decide dinámicamente si renderiza la barra pública (`NavbarComponent`), el chat flotante (`AiChatFloatingComponent`) y el banner de cookies (`CookieConsentComponent`) según la metadata `data.showNavbar` de la ruta activa.

```mermaid
flowchart TD
    App["AppComponent (Shell Raíz)"]
    Nav["NavbarComponent (condicional)"]
    Router["RouterOutlet (Lazy Components)"]
    Cookie["CookieConsentComponent"]
    FloatAI["AiChatFloatingComponent"]

    App --> Nav
    App --> Router
    App --> Cookie
    App --> FloatAI

    Router --> Pub["Vistas Públicas"]
    Router --> Auth["Vistas de Acceso"]
    Router --> Priv["Vistas Protegidas (authGuard)"]

    Pub --> Proy["ProyectosComponent (/)"]
    Pub --> Det["DescripcionProyectoComponent (/proyecto/:id)"]
    Pub --> CV["CvWebComponent (/cv-digital-software-enginering)"]
    Pub --> Link["LinkComponent (/links)"]
    Pub --> Planes["PlanesComponent & DisenosComponent"]

    Auth --> Login["LoginComponent (/login, /register)"]
    Auth --> Rec["VerifyEmail / ForgotPassword / ResetPassword"]

    Priv --> Perfil["PerfilComponent (/perfil)"]
    Priv --> Admin["AdminComponent (/admin)"]

    Admin --> TopBar["DashAiSearchComponent"]
    Admin --> Home["DashHomeComponent"]
    Admin --> Fin["DashFinancesComponent"]
    Admin --> Lib["DashLibraryComponent"]
    Admin --> Itin["DashItineraryComponent"]
    Admin --> Rot["DashRotbotComponent"]
    Admin --> Msg["DashMessagesComponent"]
    Admin --> Usr["DashUsersComponent"]
    Admin --> Cfg["DashConfigComponent"]
    Admin --> DBV["DashDbViewerComponent"]
```

## Diagrama de Clases Principales (Core & Dashboard)

```mermaid
classDiagram
    class AuthService {
        +Signal~boolean~ isAuthenticated
        +Signal~any~ currentUser
        +login(payload, remember) Observable
        +register(payload) Observable
        +syncSessionExpiry() Observable
        +getToken() string | null
        +getTokenExpiry() number | null
        +isSanctumToken(token) boolean
        +handleSessionExpiration() void
        +clearSession(notify) void
    }

    class SessionTimerService {
        +BehaviorSubject~number~ sessionTimeLeft$
        +BehaviorSubject~number~ sessionProgress$
        +BehaviorSubject~Date~ sessionExpiresAt$
        +Subject~void~ sessionExpired$
        +start() void
        +stop() void
    }

    class AdminComponent {
        +string activeTab
        +string theme
        +boolean sidebarOpen
        +setActiveTab(tab) void
        +toggleTheme() void
    }

    class DashAiSearchComponent {
        +string activeTab
        +string theme
        +boolean isNotesView
        +formatSessionTime(seconds) string
        +getSessionTooltip(date) string
    }

    class CvWebComponent {
        +ProjectItem[] projects
        +ExperienceItem[] experiences
        +TechCategory[] techCategories
        +number activeProjectIndex
        +openProjectDetails(project, event) void
        +onWheel(event) void
    }

    SessionTimerService --> AuthService : observa y sincroniza
    AdminComponent --> DashAiSearchComponent : propaga activeTab y theme
    DashAiSearchComponent --> SessionTimerService : renderiza tiempo y barra 2px
    DashAiSearchComponent --> AuthService : lee iniciales y nombre
```

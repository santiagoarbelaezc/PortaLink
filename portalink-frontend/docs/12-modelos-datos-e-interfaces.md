# 12. Modelos de Datos e Interfaces TypeScript

## Contratos Base (`src/app/models/interfaces.ts`)

El archivo central de modelos define las entidades compartidas del catálogo comercial:

| Interfaz | Campos Principales | Uso |
|---|---|---|
| `Categoria` | `id`, `nombre`, `descripcion?`, `imagen?` | Clasificación de líneas de producto |
| `Producto` | `id`, `nombre`, `descripcion`, `precio`, `categoria_id`, `imagen`, `stock`, `tipo` | Fichas de catálogo e inventario |
| `Usuario` | `id`, `nombre`, `email`, `rol: 'admin' \| 'cliente'` | Representación tipada de cuenta |

## Contratos de Autenticación (`AuthService`)

```typescript
export interface LoginResponse {
  token: string;
  token_type?: string;
  expires_in?: number;   // Segundos restantes enviados por Laravel Sanctum
  expires_at?: string;   // Timestamp ISO 8601 de expiración exacta
  usuario: {
    nombre: string;
    rol: string;
    email?: string;
    telefono?: string;
  };
}

export interface RememberedAccount {
  email: string;
  nombre: string;
  rol: string;
  telefono?: string;
  rememberedAt: number;
}
```

## Contratos de Dominio en Módulos de Negocio

### CV Digital (`cv-web.component.ts`)
- **`ProjectItem`**: `{ id, title, category, description, image, liveUrl?, githubUrl?, detailUrl? }` — alimenta el carrusel interactivo y la navegación a `/proyecto/:id`.
- **`ExperienceItem`**: `{ role, subtitle, period, duration, location, modality, companies[], highlights[], stack[], current? }`.
- **`CertificationItem`**: `{ title, issuer, completedDate, credentialId, verificationUrl }`.
- **`TechCategory`**: `{ title, subtitle, iconSvg, tags[], iconsUrl, externalLink?, spanTwo? }`.

### Finanzas (`FinanceService` & `DashFinancesComponent`)
- **Transacciones:** `{ id, type: 'income' | 'expense', amount, category, description, date, client_id? }`.
- **Clientes:** `{ id, name, email, phone, document, notes }` *(cifrados en servidor con `FINv1:`)*.
- **Servicios (`allServices`):** `{ id, name, description, price, deliverables }`.
- **Cuentas de Cobro (Invoices):** `{ id, invoice_number, client_id, total_amount, paid_amount, balance, status, due_date, items[] }`.

### Biblioteca Cifrada (`LibraryService`)
- **Carpetas (`LibraryFolder`):** `{ id, name, description?, color?, icon?, order, notebooks_count, pages_count }`.
- **Cuadernos (`LibraryNotebook`):** `{ id, folder_id, title, description?, order }`.
- **Páginas / Bloques (`LibraryPage`):** `{ id, notebook_id, title, content, blocks[], updated_at }` *(almacenados con cifrado `ENCv1:` en MySQL)*.

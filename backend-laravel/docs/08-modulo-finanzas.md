# 08. Módulo de Finanzas (`FinanceController`)

## 1. Alcance Funcional

El módulo de finanzas (`/api/finance/*`), implementado en `App\Http\Controllers\Api\FinanceController`, cubre el ciclo completo de facturación, propuestas comerciales, recaudo y control de flujo de caja por usuario autenticado (`auth:sanctum` + `EnforceSessionLifetime`).

### Subdominios y Tablas
1. **Dashboard Ejecutivo (`GET /api/finance/dashboard`)**: consolida métricas de facturación, recaudo, cuentas pendientes, clientes activos y series históricas.
2. **Clientes (`finance_clients`)**: CRUD completo con cifrado `FINv1:` en campos sensibles (`tax_id`, `address`, `notes`).
3. **Servicios (`finance_services`)**: catálogo de servicios con tarifa en COP y categoría (`desarrollo`, `diseño`, `marketing`, `consultoria`, `adquisicion`, `otro`).
4. **Propuestas de Software (`finance_software_proposals`)**: propuestas comerciales vinculadas opcionalmente a `service_id`, con entregables en JSON (`items`), términos de pago, tiempos de entrega y garantía.
5. **Cuentas de Cobro / Facturas (`finance_invoices`, `finance_invoice_items`)**: emisión, detalle con ítems, edición, cambio de estado y eliminación.
6. **Abonos y Pagos Parciales (`finance_invoice_payments`)**: registro de pagos por factura con enlace a transacciones (`transaction_id`) y recálculo automático del saldo.
7. **Control Financiero y Transacciones (`finance_transactions`)**: registro de `INGRESO` / `EGRESO` en `COP` y `USD`, más resumen consolidado (`GET /api/finance/control-summary`).

## 2. Ciclo de Vida de una Cuenta de Cobro

```mermaid
stateDiagram-v2
    [*] --> DRAFT : POST /finance/invoices
    DRAFT --> PENDING : Enviar / Emitir
    PENDING --> PARTIAL : POST /invoices/{id}/payments (abono parcial)
    PARTIAL --> PARTIAL : Nuevo abono parcial
    PARTIAL --> PAID : Abono completa total_amount
    PENDING --> PAID : PATCH /invoices/{id}/status o pago total
    PENDING --> OVERDUE : Supera due_date sin pago total
    OVERDUE --> PARTIAL : Abono parcial
    OVERDUE --> PAID : Pago total
    DRAFT --> CANCELLED : Anular
    PENDING --> CANCELLED : Anular
    PAID --> [*]
    CANCELLED --> [*]
```

## 3. Seguridad y Cifrado Financiero

- Inyección de `FinanceCipher` en el constructor de `FinanceController`.
- **Aislamiento estricto**: toda operación verifica `user_id = $request->user()->id` para impedir accesos horizontales (IDOR) entre cuentas.
- **Campos cifrados en reposo (`FINv1:`)**: notas y datos tributarios/sensibles de clientes, notas de facturas, notas de pagos y notas de transacciones se cifran con `FINANCE_VAULT_KEY` y se descifran únicamente al responder al propietario.
- **Integridad de pagos**: al registrar o eliminar un abono en `finance_invoice_payments`, se sincroniza el estado de la factura y la transacción asociada en `finance_transactions`.

## 4. Endpoints del Módulo

| Método | Ruta | Acción |
|---|---|---|
| `GET` | `/api/finance/dashboard` | KPIs y resumen financiero |
| `GET/POST/PUT/DELETE` | `/api/finance/clients[/{id}]` | Gestión de clientes |
| `GET/POST/PUT/DELETE` | `/api/finance/services[/{id}]` | Catálogo de servicios |
| `GET/POST/PUT/DELETE` | `/api/finance/software-proposals[/{id}]` | Propuestas comerciales de software |
| `GET/POST/PUT/DELETE` | `/api/finance/invoices[/{id}]` | Gestión de cuentas de cobro |
| `PATCH/PUT` | `/api/finance/invoices/{id}/status` | Cambio de estado de factura |
| `GET/POST` | `/api/finance/invoices/{id}/payments` | Consulta y registro de abonos |
| `DELETE` | `/api/finance/invoices/payments/{paymentId}` | Eliminación de abono |
| `GET` | `/api/finance/control-summary` | Resumen de ingresos/egresos |
| `GET/POST/PUT/DELETE` | `/api/finance/transactions[/{id}]` | Libro de transacciones |

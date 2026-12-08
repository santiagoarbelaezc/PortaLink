<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class FinanceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'finance.vault_key' => str_repeat('finance-test-key-', 3),
            'library.vault_key' => str_repeat('library-test-key-', 3),
            'library.legacy_vault_key' => null,
        ]);
    }

    public function test_finance_routes_require_authentication(): void
    {
        $this->getJson('/api/finance/clients')->assertUnauthorized();
        $this->postJson('/api/finance/invoices')->assertUnauthorized();
        $this->getJson('/api/finance/transactions')->assertUnauthorized();
    }

    public function test_clients_are_user_scoped_and_sensitive_fields_are_encrypted_at_rest(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('finance-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('finance-other')->plainTextToken;

        $response = $this->withToken($ownerToken)->postJson('/api/finance/clients', [
            'name' => 'Cliente de prueba',
            'email' => 'client@example.test',
            'tax_id' => 'NIT-900123456',
            'address' => 'Calle de prueba 123',
            'notes' => 'Información confidencial',
        ])->assertCreated()
            ->assertJsonPath('client.name', 'Cliente de prueba')
            ->assertJsonPath('client.tax_id', 'NIT-900123456')
            ->assertJsonPath('client.address', 'Calle de prueba 123')
            ->assertJsonPath('client.notes', 'Información confidencial');

        $clientId = $response->json('client.id');
        $storedClient = DB::table('finance_clients')->where('id', $clientId)->first();
        $this->assertStringStartsWith('FINv1:', $storedClient->tax_id);
        $this->assertStringStartsWith('FINv1:', $storedClient->address);
        $this->assertStringStartsWith('FINv1:', $storedClient->notes);
        $this->assertStringNotContainsString('NIT-900123456', $storedClient->tax_id);

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/finance/clients')
            ->assertOk()
            ->assertJsonCount(0, 'clients');
        $this->withToken($otherToken)->putJson('/api/finance/clients/'.$clientId, [
            'name' => 'Actualización no autorizada',
            'tax_id' => 'NIT-otro',
        ])->assertNotFound();
        $this->withToken($otherToken)->deleteJson('/api/finance/clients/'.$clientId)->assertNotFound();

        Auth::forgetGuards();
        $this->withToken($ownerToken)->getJson('/api/finance/clients')
            ->assertOk()
            ->assertJsonPath('clients.0.tax_id', 'NIT-900123456');
    }

    public function test_invoice_payments_update_balances_and_reject_overpayment_without_side_effects(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('finance-invoice-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('finance-invoice-other')->plainTextToken;
        $client = $this->withToken($ownerToken)->postJson('/api/finance/clients', [
            'name' => 'Cliente factura',
        ])->assertCreated()->json('client');

        $invoiceResponse = $this->withToken($ownerToken)->postJson('/api/finance/invoices', [
            'client_id' => $client['id'],
            'invoice_number' => 'PL-TEST-100',
            'title' => 'Servicio de prueba',
            'tax_amount' => 19,
            'notes' => 'Nota privada de factura',
            'items' => [
                ['description' => 'Consultoría', 'quantity' => 2, 'unit_price' => 50],
            ],
        ])->assertCreated()
            ->assertJsonPath('invoice.subtotal', 100)
            ->assertJsonPath('invoice.tax_amount', 19)
            ->assertJsonPath('invoice.total_amount', 119)
            ->assertJsonPath('invoice.notes', 'Nota privada de factura');
        $invoiceId = $invoiceResponse->json('invoice.id');
        $storedInvoice = DB::table('finance_invoices')->where('id', $invoiceId)->first();
        $this->assertStringStartsWith('FINv1:', $storedInvoice->notes);
        $this->assertStringNotContainsString('Nota privada de factura', $storedInvoice->notes);

        $this->withToken($ownerToken)->postJson('/api/finance/invoices/'.$invoiceId.'/payments', [
            'amount' => 60,
            'payment_date' => '2026-12-07',
            'payment_method' => 'Transferencia',
            'notes' => 'Primer abono',
        ])->assertCreated()
            ->assertJsonPath('invoice_status', 'PARCIAL')
            ->assertJsonPath('paid_amount', 60)
            ->assertJsonPath('pending_amount', 59);

        $this->assertDatabaseCount('finance_invoice_payments', 1);
        $this->assertDatabaseCount('finance_transactions', 1);
        $this->withToken($ownerToken)->postJson('/api/finance/invoices/'.$invoiceId.'/payments', [
            'amount' => 60,
        ])->assertStatus(422);
        $this->assertDatabaseCount('finance_invoice_payments', 1);
        $this->assertDatabaseCount('finance_transactions', 1);

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/finance/invoices/'.$invoiceId)->assertNotFound();
        $this->withToken($otherToken)->getJson('/api/finance/invoices/'.$invoiceId.'/payments')->assertNotFound();

        $paymentId = DB::table('finance_invoice_payments')->value('id');
        Auth::forgetGuards();
        $this->withToken($ownerToken)->deleteJson('/api/finance/invoices/payments/'.$paymentId)
            ->assertOk()
            ->assertJsonPath('invoice_status', 'ENVIADA')
            ->assertJsonPath('paid_amount', 0)
            ->assertJsonPath('pending_amount', 119);
        $this->assertDatabaseCount('finance_invoice_payments', 0);
        $this->assertDatabaseCount('finance_transactions', 0);
    }

    public function test_transactions_are_scoped_and_cannot_reference_another_users_client(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('finance-transaction-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('finance-transaction-other')->plainTextToken;
        $client = $this->withToken($otherToken)->postJson('/api/finance/clients', [
            'name' => 'Cliente de otro usuario',
        ])->assertCreated()->json('client');

        Auth::forgetGuards();
        $this->withToken($ownerToken)->postJson('/api/finance/transactions', [
            'concept' => 'Ingreso ajeno',
            'amount_cop' => 100,
            'client_id' => $client['id'],
        ])->assertForbidden();
        $this->assertDatabaseCount('finance_transactions', 0);

        $this->withToken($ownerToken)->postJson('/api/finance/transactions', [
            'type' => 'INGRESO',
            'concept' => 'Servicio entregado',
            'category' => 'Servicios',
            'amount_cop' => 250000,
            'transaction_date' => '2026-12-07',
            'notes' => 'Detalle privado',
        ])->assertCreated()
            ->assertJsonPath('transaction.notes', 'Detalle privado');

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/finance/transactions')
            ->assertOk()
            ->assertJsonCount(0, 'transactions');
        Auth::forgetGuards();
        $this->withToken($ownerToken)->getJson('/api/finance/transactions')
            ->assertOk()
            ->assertJsonCount(1, 'transactions')
            ->assertJsonPath('transactions.0.concept', 'Servicio entregado');
    }

    public function test_service_proposal_and_summary_endpoints_return_expected_contracts(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('finance-catalog')->plainTextToken;

        $this->withToken($token)->postJson('/api/finance/services', [
            'name' => 'Mantenimiento',
            'description' => 'Soporte mensual',
            'price' => 150000,
            'category' => 'desarrollo',
        ])->assertCreated()
            ->assertJsonPath('service.name', 'Mantenimiento')
            ->assertJsonPath('service.price', 150000);
        $this->withToken($token)->getJson('/api/finance/services')
            ->assertOk()
            ->assertJsonPath('services.0.name', 'Mantenimiento');

        $proposalResponse = $this->withToken($token)->postJson('/api/finance/software-proposals', [
            'projectTitle' => 'Portal de ejemplo',
            'clientName' => 'Cliente de prueba',
            'totalAmount' => 250000,
            'items' => [
                ['title' => 'Diseño', 'description' => 'Interfaz web', 'included' => true],
            ],
        ])->assertCreated()
            ->assertJsonPath('message', 'Propuesta comercial guardada exitosamente en la base de datos');
        $proposalId = $proposalResponse->json('proposalId');

        $this->withToken($token)->getJson('/api/finance/software-proposals')
            ->assertOk()
            ->assertJsonPath('proposals.0.project_title', 'Portal de ejemplo')
            ->assertJsonPath('proposals.0.items.0.title', 'Diseño');
        $this->withToken($token)->putJson('/api/finance/software-proposals/'.$proposalId, [
            'projectTitle' => 'Portal actualizado',
            'clientName' => 'Cliente de prueba',
            'totalAmount' => 300000,
        ])->assertOk()
            ->assertJsonPath('proposalId', $proposalId);

        $this->withToken($token)->getJson('/api/finance/dashboard')
            ->assertOk()
            ->assertJsonStructure(['ok', 'kpis' => ['total_facturado', 'total_pagado', 'total_por_cobrar'], 'ledger']);
        $this->withToken($token)->getJson('/api/finance/control-summary')
            ->assertOk()
            ->assertJsonStructure(['ok', 'summary' => ['arr_total', 'mrr_promedio', 'utilidad_neta']]);
        $this->withToken($token)->deleteJson('/api/finance/software-proposals/'.$proposalId)
            ->assertOk()
            ->assertJsonPath('ok', true);
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Finance\FinanceCipher;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use JsonException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class FinanceController extends Controller
{
    public function __construct(private readonly FinanceCipher $cipher) {}

    public function clients(Request $request): JsonResponse
    {
        $clients = DB::table('finance_clients')
            ->where('user_id', $request->user()->getKey())
            ->orderBy('name')
            ->get()
            ->map(fn (object $client): array => $this->decryptFields((array) $client, ['tax_id', 'address', 'notes']));

        return response()->json(['ok' => true, 'clients' => $clients]);
    }

    public function createClient(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:100'],
            'company' => ['nullable', 'string', 'max:255'],
            'tax_id' => ['nullable', 'string', 'max:1000'],
            'address' => ['nullable', 'string', 'max:10000'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ]);
        $userId = (int) $request->user()->getKey();
        $id = DB::table('finance_clients')->insertGetId([
            'user_id' => $userId,
            'name' => trim($data['name']),
            'email' => $this->nullableTrim($data['email'] ?? null),
            'phone' => $this->nullableTrim($data['phone'] ?? null),
            'company' => $this->nullableTrim($data['company'] ?? null),
            'tax_id' => $this->cipher->encrypt($data['tax_id'] ?? null),
            'address' => $this->cipher->encrypt($data['address'] ?? null),
            'notes' => $this->cipher->encrypt($data['notes'] ?? null),
            'created_at' => now(),
        ]);

        return response()->json([
            'ok' => true,
            'client' => $this->clientRow($userId, $id),
        ], 201);
    }

    public function updateClient(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:100'],
            'company' => ['nullable', 'string', 'max:255'],
            'tax_id' => ['nullable', 'string', 'max:1000'],
            'address' => ['nullable', 'string', 'max:10000'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ]);
        $userId = (int) $request->user()->getKey();
        $updated = DB::table('finance_clients')->where('id', $id)->where('user_id', $userId)->update([
            'name' => trim($data['name']),
            'email' => $this->nullableTrim($data['email'] ?? null),
            'phone' => $this->nullableTrim($data['phone'] ?? null),
            'company' => $this->nullableTrim($data['company'] ?? null),
            'tax_id' => $this->cipher->encrypt($data['tax_id'] ?? null),
            'address' => $this->cipher->encrypt($data['address'] ?? null),
            'notes' => $this->cipher->encrypt($data['notes'] ?? null),
        ]);
        if ($updated === 0 && ! DB::table('finance_clients')->where('id', $id)->where('user_id', $userId)->exists()) {
            return response()->json(['ok' => false, 'message' => 'Cliente no encontrado'], 404);
        }

        return response()->json(['ok' => true, 'client' => $this->clientRow($userId, $id)]);
    }

    public function deleteClient(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $exists = DB::table('finance_clients')->where('id', $id)->where('user_id', $userId)->exists();
        if (! $exists) {
            return response()->json(['ok' => false, 'message' => 'Cliente no encontrado'], 404);
        }
        if (DB::table('finance_invoices')->where('client_id', $id)->where('user_id', $userId)->exists()) {
            return response()->json([
                'ok' => false,
                'message' => 'No se puede eliminar un cliente con cuentas de cobro asociadas.',
            ], 409);
        }
        DB::table('finance_clients')->where('id', $id)->where('user_id', $userId)->delete();

        return response()->json(['ok' => true, 'message' => 'Cliente eliminado']);
    }

    public function services(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $services = DB::table('finance_services')->where('user_id', $userId)->orderByDesc('id')->get();
        $latestProposals = DB::table('finance_software_proposals')
            ->where('user_id', $userId)
            ->whereNotNull('service_id')
            ->orderByDesc('id')
            ->get()
            ->unique('service_id')
            ->keyBy('service_id');

        $payload = $services->map(function (object $service) use ($latestProposals): array {
            $row = (array) $service;
            $proposal = $latestProposals->get($service->id);
            if ($proposal !== null) {
                foreach ([
                    'id' => 'proposal_id',
                    'project_title' => 'project_title',
                    'client_name' => 'client_name',
                    'client_company' => 'client_company',
                    'client_email' => 'client_email',
                    'client_phone' => 'client_phone',
                    'total_amount' => 'proposal_total_amount',
                    'payment_terms' => 'payment_terms',
                    'delivery_time' => 'delivery_time',
                    'warranty' => 'warranty',
                ] as $source => $target) {
                    $row[$target] = $proposal->{$source};
                }
                $row['proposal_items'] = $this->decodeItems($proposal->items);
            } else {
                $row += [
                    'proposal_id' => null,
                    'project_title' => null,
                    'client_name' => null,
                    'client_company' => null,
                    'client_email' => null,
                    'client_phone' => null,
                    'proposal_total_amount' => null,
                    'payment_terms' => null,
                    'delivery_time' => null,
                    'warranty' => null,
                    'proposal_items' => null,
                ];
            }

            return $row;
        });

        return response()->json(['ok' => true, 'services' => $payload]);
    }

    public function createService(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'price' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'unitPrice' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'category' => ['nullable', 'string', 'max:50'],
        ]);
        $userId = (int) $request->user()->getKey();
        $price = (float) ($data['price'] ?? $data['unitPrice'] ?? 0);

        return DB::transaction(function () use ($data, $userId, $price): JsonResponse {
            $id = DB::table('finance_services')->insertGetId([
                'user_id' => $userId,
                'name' => trim($data['name']),
                'description' => $this->nullableTrim($data['description'] ?? null),
                'price' => $price,
                'category' => $data['category'] ?? 'desarrollo',
                'created_at' => now(),
            ]);
            if (($data['category'] ?? 'desarrollo') === 'adquisicion') {
                $this->createLinkedProposal($userId, $id, trim($data['name']), $price);
            }

            return response()->json([
                'ok' => true,
                'service' => (array) DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->first(),
            ], 201);
        });
    }

    public function updateService(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'price' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'unitPrice' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'category' => ['nullable', 'string', 'max:50'],
        ]);
        $userId = (int) $request->user()->getKey();
        $service = DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->first();
        if ($service === null) {
            return response()->json(['ok' => false, 'message' => 'Servicio no encontrado'], 404);
        }
        $price = (float) ($data['price'] ?? $data['unitPrice'] ?? 0);
        $category = $data['category'] ?? 'desarrollo';

        return DB::transaction(function () use ($data, $id, $userId, $price, $category): JsonResponse {
            DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->update([
                'name' => trim($data['name']),
                'description' => $this->nullableTrim($data['description'] ?? null),
                'price' => $price,
                'category' => $category,
            ]);
            if ($category === 'adquisicion') {
                $this->upsertLinkedProposal($userId, $id, trim($data['name']), $price);
            }
            $service = (array) DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->first();

            return response()->json(['ok' => true, 'service' => $service]);
        });
    }

    public function deleteService(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $exists = DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->exists();
        if (! $exists) {
            return response()->json(['ok' => false, 'message' => 'Servicio no encontrado'], 404);
        }

        DB::transaction(function () use ($id, $userId): void {
            DB::table('finance_software_proposals')->where('service_id', $id)->where('user_id', $userId)->delete();
            DB::table('finance_services')->where('id', $id)->where('user_id', $userId)->delete();
        });

        return response()->json(['ok' => true, 'message' => 'Servicio eliminado']);
    }

    public function proposals(Request $request): JsonResponse
    {
        $proposals = DB::table('finance_software_proposals')
            ->where('user_id', $request->user()->getKey())
            ->orderByDesc('created_at')
            ->get()
            ->map(function (object $proposal): array {
                $row = (array) $proposal;
                $row['items'] = $this->decodeItems($proposal->items);

                return $row;
            });

        return response()->json(['ok' => true, 'proposals' => $proposals]);
    }

    public function createProposal(Request $request): JsonResponse
    {
        $data = $this->validateProposal($request);
        $userId = (int) $request->user()->getKey();
        $items = $this->sanitizeProposalItems($data['items'] ?? []);

        return DB::transaction(function () use ($data, $userId, $items): JsonResponse {
            $title = $data['projectTitle'] ?? $data['project_title'] ?? 'Ecosistema Digital PortaLink';
            $clientName = $data['clientName'] ?? $data['client_name'] ?? 'Cliente';
            $company = $data['clientCompany'] ?? $data['client_company'] ?? '';
            $amount = (float) ($data['totalAmount'] ?? $data['total_amount'] ?? 0);
            $serviceId = DB::table('finance_services')->insertGetId([
                'user_id' => $userId,
                'name' => '[Adquisición] '.$title,
                'description' => $this->proposalServiceDescription($data, $clientName, $company, $items),
                'price' => $amount,
                'category' => 'adquisicion',
                'created_at' => now(),
            ]);
            $proposalId = DB::table('finance_software_proposals')->insertGetId([
                'user_id' => $userId,
                'service_id' => $serviceId,
                'project_title' => $title,
                'client_name' => $clientName,
                'client_company' => $company ?: null,
                'client_email' => $data['clientEmail'] ?? $data['client_email'] ?? null,
                'client_phone' => $data['clientPhone'] ?? $data['client_phone'] ?? null,
                'total_amount' => $amount,
                'payment_terms' => $data['paymentTerms'] ?? $data['payment_terms'] ?? null,
                'delivery_time' => $data['deliveryTime'] ?? $data['delivery_time'] ?? null,
                'warranty' => $data['warranty'] ?? null,
                'items' => json_encode($items, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json([
                'ok' => true,
                'message' => 'Propuesta comercial guardada exitosamente en la base de datos',
                'proposalId' => $proposalId,
                'serviceId' => $serviceId,
                'service' => (array) DB::table('finance_services')->where('id', $serviceId)->first(),
            ], 201);
        });
    }

    public function updateProposal(Request $request, int $id): JsonResponse
    {
        $data = $this->validateProposal($request);
        $userId = (int) $request->user()->getKey();
        $items = $this->sanitizeProposalItems($data['items'] ?? []);
        $proposal = DB::table('finance_software_proposals')->where('id', $id)->where('user_id', $userId)->first();
        if ($proposal === null) {
            $proposal = DB::table('finance_software_proposals')
                ->where('service_id', $id)
                ->where('user_id', $userId)
                ->orderByDesc('id')
                ->first();
        }
        if ($proposal === null) {
            return response()->json(['ok' => false, 'message' => 'Propuesta o servicio no encontrado'], 404);
        }
        $title = $data['projectTitle'] ?? $data['project_title'] ?? 'Ecosistema Digital PortaLink';
        $clientName = $data['clientName'] ?? $data['client_name'] ?? 'Cliente';
        $company = $data['clientCompany'] ?? $data['client_company'] ?? '';
        $amount = (float) ($data['totalAmount'] ?? $data['total_amount'] ?? 0);
        $serviceId = (int) ($proposal->service_id ?: $id);

        DB::transaction(function () use ($proposal, $serviceId, $userId, $data, $items, $title, $clientName, $company, $amount): void {
            DB::table('finance_software_proposals')->where('id', $proposal->id)->where('user_id', $userId)->update([
                'project_title' => $title,
                'client_name' => $clientName,
                'client_company' => $company ?: null,
                'client_email' => $data['clientEmail'] ?? $data['client_email'] ?? null,
                'client_phone' => $data['clientPhone'] ?? $data['client_phone'] ?? null,
                'total_amount' => $amount,
                'payment_terms' => $data['paymentTerms'] ?? $data['payment_terms'] ?? null,
                'delivery_time' => $data['deliveryTime'] ?? $data['delivery_time'] ?? null,
                'warranty' => $data['warranty'] ?? null,
                'items' => json_encode($items, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                'updated_at' => now(),
            ]);
            DB::table('finance_services')->where('id', $serviceId)->where('user_id', $userId)->update([
                'name' => '[Adquisición] '.$title,
                'description' => $this->proposalServiceDescription($data, $clientName, $company, $items),
                'price' => $amount,
                'category' => 'adquisicion',
            ]);
        });

        return response()->json([
            'ok' => true,
            'message' => 'Propuesta comercial actualizada correctamente',
            'proposalId' => (int) $proposal->id,
            'serviceId' => $serviceId,
        ]);
    }

    public function deleteProposal(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $proposal = DB::table('finance_software_proposals')->where('id', $id)->where('user_id', $userId)->first();
        if ($proposal === null) {
            return response()->json(['ok' => false, 'message' => 'Propuesta no encontrada'], 404);
        }
        DB::transaction(function () use ($proposal, $userId): void {
            DB::table('finance_software_proposals')->where('id', $proposal->id)->where('user_id', $userId)->delete();
            if ($proposal->service_id) {
                DB::table('finance_services')->where('id', $proposal->service_id)->where('user_id', $userId)->delete();
            }
        });

        return response()->json(['ok' => true, 'message' => 'Propuesta eliminada correctamente']);
    }

    public function invoices(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $paidSubquery = DB::table('finance_invoice_payments')
            ->select('invoice_id', 'user_id')
            ->selectRaw('SUM(amount) as paid_amount')
            ->where('user_id', $userId)
            ->groupBy('invoice_id', 'user_id');
        $rows = DB::table('finance_invoices as invoices')
            ->leftJoin('finance_clients as clients', function ($join): void {
                $join->on('invoices.client_id', '=', 'clients.id')
                    ->on('invoices.user_id', '=', 'clients.user_id');
            })
            ->leftJoinSub($paidSubquery, 'paid', function ($join): void {
                $join->on('invoices.id', '=', 'paid.invoice_id')
                    ->on('invoices.user_id', '=', 'paid.user_id');
            })
            ->where('invoices.user_id', $userId)
            ->orderByDesc('invoices.created_at')
            ->get([
                'invoices.*',
                DB::raw("COALESCE(clients.name, 'Cliente') as client_name"),
                'clients.company',
                DB::raw("COALESCE(paid.paid_amount, CASE WHEN invoices.status = 'PAGADA' THEN invoices.total_amount ELSE 0 END) as paid_amount"),
            ]);
        $payments = DB::table('finance_invoice_payments')
            ->where('user_id', $userId)
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get()
            ->groupBy('invoice_id');
        $invoices = $rows->map(function (object $invoice) use ($payments): array {
            $row = (array) $invoice;
            $row['paid_amount'] = (float) $invoice->paid_amount;
            $row['pending_amount'] = max(0, (float) $invoice->total_amount - $row['paid_amount']);
            $row['payments'] = ($payments->get($invoice->id) ?? collect())
                ->map(fn (object $payment): array => $this->decryptFields((array) $payment, ['notes']))
                ->values()
                ->all();

            return $this->decryptFields($row, ['notes', 'payment_notes']);
        });

        return response()->json(['ok' => true, 'invoices' => $invoices]);
    }

    public function invoiceDetails(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $invoice = DB::table('finance_invoices as invoices')
            ->leftJoin('finance_clients as clients', function ($join): void {
                $join->on('invoices.client_id', '=', 'clients.id')
                    ->on('invoices.user_id', '=', 'clients.user_id');
            })
            ->where('invoices.id', $id)
            ->where('invoices.user_id', $userId)
            ->first([
                'invoices.*',
                DB::raw("COALESCE(clients.name, 'Cliente') as client_name"),
                'clients.email',
                'clients.phone',
                'clients.company',
                'clients.tax_id',
            ]);
        if ($invoice === null) {
            return response()->json(['ok' => false, 'message' => 'Cuenta de cobro no encontrada'], 404);
        }

        $invoice = (array) $invoice;
        $invoice['paid_amount'] = $this->paidAmount($id, $userId, $invoice['status'], (float) $invoice['total_amount']);
        $invoice['pending_amount'] = max(0, (float) $invoice['total_amount'] - $invoice['paid_amount']);
        $invoice['payments'] = DB::table('finance_invoice_payments')
            ->where('invoice_id', $id)
            ->where('user_id', $userId)
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (object $payment): array => $this->decryptFields((array) $payment, ['notes']))
            ->values()
            ->all();
        $invoice['items'] = DB::table('finance_invoice_items as items')
            ->leftJoin('finance_services as services', function ($join) use ($userId): void {
                $join->on('items.service_id', '=', 'services.id')->where('services.user_id', '=', $userId);
            })
            ->where('items.invoice_id', $id)
            ->get(['items.*', DB::raw('COALESCE(services.name, items.description) as service_name')])
            ->map(fn (object $item): array => (array) $item)
            ->all();

        return response()->json([
            'ok' => true,
            'invoice' => $this->decryptFields($invoice, ['notes', 'payment_notes', 'tax_id']),
        ]);
    }

    public function createInvoice(Request $request): JsonResponse
    {
        $data = $this->validateInvoice($request);
        $userId = (int) $request->user()->getKey();
        $this->assertInvoiceReferencesOwned($data, $userId);
        $amounts = $this->calculateInvoiceAmounts($data['items'] ?? [], (float) ($data['tax_amount'] ?? 0));
        if ($amounts['total_amount'] > 999999999999.99) {
            return response()->json(['ok' => false, 'message' => 'El monto total calculado de la cuenta de cobro es inválido'], 422);
        }
        $invoiceNumber = trim($data['invoice_number'] ?? '');
        if ($invoiceNumber === '') {
            $invoiceNumber = 'PL-'.now()->format('Y').'-'.random_int(1000, 9999);
        }
        $status = $this->normalizeInvoiceStatus($data['status'] ?? 'DRAFT');

        $invoiceId = DB::transaction(function () use ($data, $userId, $amounts, $invoiceNumber, $status): int {
            $invoiceId = DB::table('finance_invoices')->insertGetId([
                'user_id' => $userId,
                'client_id' => $data['client_id'] ?? null,
                'invoice_number' => $invoiceNumber,
                'title' => $this->nullableTrim($data['title'] ?? null),
                'issue_date' => $data['issue_date'] ?? null,
                'due_date' => $data['due_date'] ?? null,
                'status' => $status,
                'subtotal' => $amounts['subtotal'],
                'tax_amount' => $amounts['tax_amount'],
                'total_amount' => $amounts['total_amount'],
                'notes' => $this->cipher->encrypt($data['notes'] ?? null),
                'paid_at' => $status === 'PAGADA' ? ($data['paid_at'] ?? now()) : null,
                'payment_method' => $this->nullableTrim($data['payment_method'] ?? null),
                'payment_notes' => $this->cipher->encrypt($data['payment_notes'] ?? null),
                'created_at' => now(),
            ]);
            $this->replaceInvoiceItems($invoiceId, $data['items'] ?? []);

            return $invoiceId;
        });
        $invoice = (array) DB::table('finance_invoices')->where('id', $invoiceId)->where('user_id', $userId)->first();

        return response()->json([
            'ok' => true,
            'invoice' => $this->decryptFields($invoice, ['notes', 'payment_notes']),
        ], 201);
    }

    public function updateInvoice(Request $request, int $id): JsonResponse
    {
        $data = $this->validateInvoice($request);
        $userId = (int) $request->user()->getKey();
        if (! DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->exists()) {
            return response()->json(['ok' => false, 'message' => 'Cuenta de cobro no encontrada'], 404);
        }
        $this->assertInvoiceReferencesOwned($data, $userId);
        $amounts = $this->calculateInvoiceAmounts($data['items'] ?? [], (float) ($data['tax_amount'] ?? 0));
        $paid = (float) DB::table('finance_invoice_payments')->where('invoice_id', $id)->where('user_id', $userId)->sum('amount');
        if ($paid > $amounts['total_amount'] + 0.01) {
            return response()->json(['ok' => false, 'message' => 'El nuevo total no puede ser menor que los abonos ya registrados'], 422);
        }
        $status = $this->normalizeInvoiceStatus($data['status'] ?? 'DRAFT');
        if ($paid > 0) {
            $status = $paid >= $amounts['total_amount'] - 0.01 ? 'PAGADA' : 'PARCIAL';
        }

        DB::transaction(function () use ($data, $id, $userId, $amounts, $status): void {
            DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->update([
                'client_id' => $data['client_id'] ?? null,
                'title' => $this->nullableTrim($data['title'] ?? null),
                'issue_date' => $data['issue_date'] ?? null,
                'due_date' => $data['due_date'] ?? null,
                'status' => $status,
                'subtotal' => $amounts['subtotal'],
                'tax_amount' => $amounts['tax_amount'],
                'total_amount' => $amounts['total_amount'],
                'notes' => $this->cipher->encrypt($data['notes'] ?? null),
                'paid_at' => $status === 'PAGADA' ? ($data['paid_at'] ?? now()) : null,
                'payment_method' => $this->nullableTrim($data['payment_method'] ?? null),
                'payment_notes' => $this->cipher->encrypt($data['payment_notes'] ?? null),
            ]);
            $this->replaceInvoiceItems($id, $data['items'] ?? []);
        });
        $invoice = (array) DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->first();

        return response()->json([
            'ok' => true,
            'invoice' => $this->decryptFields($invoice, ['notes', 'payment_notes']),
        ]);
    }

    public function updateInvoiceStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'string', Rule::in(['DRAFT', 'ENVIADA', 'PARCIAL', 'PAGADA', 'VENCIDA', 'ANULADA', 'BORRADOR'])],
            'paid_at' => ['nullable', 'date'],
            'payment_method' => ['nullable', 'string', 'max:100'],
            'payment_notes' => ['nullable', 'string', 'max:10000'],
        ]);
        $userId = (int) $request->user()->getKey();
        $invoice = DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->first();
        if ($invoice === null) {
            return response()->json(['ok' => false, 'message' => 'Factura no encontrada'], 404);
        }
        $status = $this->normalizeInvoiceStatus($data['status']);
        $updates = ['status' => $status];
        if ($status === 'PAGADA') {
            $updates['paid_at'] = $data['paid_at'] ?? now();
            $updates['payment_method'] = $this->nullableTrim($data['payment_method'] ?? null);
            $updates['payment_notes'] = $this->cipher->encrypt($data['payment_notes'] ?? null);
        }
        DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->update($updates);
        $invoice = (array) DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->first();

        return response()->json([
            'ok' => true,
            'invoice' => $this->decryptFields($invoice, ['notes', 'payment_notes']),
        ]);
    }

    public function deleteInvoice(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $exists = DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->exists();
        if (! $exists) {
            return response()->json(['ok' => false, 'message' => 'Cuenta de cobro no encontrada'], 404);
        }
        DB::transaction(function () use ($id, $userId): void {
            $transactionIds = DB::table('finance_invoice_payments')
                ->where('invoice_id', $id)
                ->where('user_id', $userId)
                ->whereNotNull('transaction_id')
                ->pluck('transaction_id');
            if ($transactionIds->isNotEmpty()) {
                DB::table('finance_transactions')->where('user_id', $userId)->whereIn('id', $transactionIds)->delete();
            }
            DB::table('finance_invoice_payments')->where('invoice_id', $id)->where('user_id', $userId)->delete();
            DB::table('finance_invoice_items')->where('invoice_id', $id)->delete();
            DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->delete();
        });

        return response()->json(['ok' => true, 'message' => 'Cuenta de cobro eliminada con éxito']);
    }

    public function addInvoicePayment(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0', 'max:999999999999.99'],
            'payment_date' => ['sometimes', 'date_format:Y-m-d'],
            'payment_method' => ['sometimes', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ]);
        $userId = (int) $request->user()->getKey();

        $result = DB::transaction(function () use ($data, $id, $userId): array {
            $invoice = DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->lockForUpdate()->first();
            if ($invoice === null) {
                throw new HttpException(404, 'Factura no encontrada');
            }
            $amount = round((float) $data['amount'], 2);
            $paid = (float) DB::table('finance_invoice_payments')->where('invoice_id', $id)->where('user_id', $userId)->sum('amount');
            if ($paid <= 0 && $invoice->status === 'PAGADA') {
                $paid = (float) $invoice->total_amount;
            }
            $pending = max(0, (float) $invoice->total_amount - $paid);
            if ($amount > $pending + 0.01) {
                throw new HttpException(422, 'El abono supera el saldo pendiente.');
            }
            $paymentDate = $data['payment_date'] ?? now()->toDateString();
            $paymentMethod = trim($data['payment_method'] ?? 'Transferencia Bancaria');
            $notes = $data['notes'] ?? null;
            $transactionId = DB::table('finance_transactions')->insertGetId([
                'user_id' => $userId,
                'type' => 'INGRESO',
                'concept' => 'Abono a Cuenta #'.($invoice->invoice_number ?: $invoice->id),
                'category' => 'Facturación',
                'client_id' => $invoice->client_id,
                'amount_cop' => $amount,
                'amount_usd' => 0,
                'currency' => 'COP',
                'transaction_date' => $paymentDate,
                'status' => 'COMPLETADO',
                'payment_method' => $paymentMethod,
                'notes' => $this->cipher->encrypt($notes ?: 'Abono registrado para cuenta '.$invoice->invoice_number),
                'created_at' => now(),
            ]);
            $paymentId = DB::table('finance_invoice_payments')->insertGetId([
                'invoice_id' => $id,
                'user_id' => $userId,
                'amount' => $amount,
                'payment_date' => $paymentDate,
                'payment_method' => $paymentMethod,
                'notes' => $this->cipher->encrypt($notes),
                'transaction_id' => $transactionId,
                'created_at' => now(),
            ]);
            $newPaid = $paid + $amount;
            $status = $newPaid >= (float) $invoice->total_amount - 0.01 ? 'PAGADA' : 'PARCIAL';
            DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->update([
                'status' => $status,
                'paid_at' => $status === 'PAGADA' ? ($invoice->paid_at ?? now()) : $invoice->paid_at,
                'payment_method' => $paymentMethod,
            ]);

            return [
                'payment' => [
                    'id' => $paymentId,
                    'invoice_id' => $id,
                    'amount' => $amount,
                    'payment_date' => $paymentDate,
                    'payment_method' => $paymentMethod,
                    'notes' => $notes,
                    'transaction_id' => $transactionId,
                ],
                'invoice_status' => $status,
                'paid_amount' => $newPaid,
                'pending_amount' => max(0, (float) $invoice->total_amount - $newPaid),
            ];
        });

        return response()->json([
            'ok' => true,
            'message' => 'Abono registrado correctamente',
        ] + $result, 201);
    }

    public function invoicePayments(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        if (! DB::table('finance_invoices')->where('id', $id)->where('user_id', $userId)->exists()) {
            return response()->json(['ok' => false, 'message' => 'Factura no encontrada'], 404);
        }
        $payments = DB::table('finance_invoice_payments')
            ->where('invoice_id', $id)
            ->where('user_id', $userId)
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (object $payment): array => $this->decryptFields((array) $payment, ['notes']));

        return response()->json(['ok' => true, 'payments' => $payments]);
    }

    public function deleteInvoicePayment(Request $request, int $paymentId): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $result = DB::transaction(function () use ($paymentId, $userId): array {
            $payment = DB::table('finance_invoice_payments')->where('id', $paymentId)->where('user_id', $userId)->lockForUpdate()->first();
            if ($payment === null) {
                throw new HttpException(404, 'Abono no encontrado');
            }
            $invoice = DB::table('finance_invoices')->where('id', $payment->invoice_id)->where('user_id', $userId)->lockForUpdate()->first();
            if ($invoice === null) {
                throw new HttpException(404, 'Factura asociada no encontrada');
            }
            DB::table('finance_invoice_payments')->where('id', $paymentId)->where('user_id', $userId)->delete();
            if ($payment->transaction_id) {
                DB::table('finance_transactions')
                    ->where('id', $payment->transaction_id)
                    ->where('user_id', $userId)
                    ->delete();
            }
            $paid = (float) DB::table('finance_invoice_payments')->where('invoice_id', $invoice->id)->where('user_id', $userId)->sum('amount');
            $status = $paid >= (float) $invoice->total_amount - 0.01 && (float) $invoice->total_amount > 0
                ? 'PAGADA'
                : ($paid > 0 ? 'PARCIAL' : 'ENVIADA');
            DB::table('finance_invoices')->where('id', $invoice->id)->where('user_id', $userId)->update(['status' => $status]);

            return [
                'invoice_status' => $status,
                'paid_amount' => $paid,
                'pending_amount' => max(0, (float) $invoice->total_amount - $paid),
            ];
        });

        return response()->json([
            'ok' => true,
            'message' => 'Abono eliminado y saldo recalculado',
        ] + $result);
    }

    public function controlSummary(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $invoices = DB::table('finance_invoices')->where('user_id', $userId)->get(['id', 'status', 'total_amount']);
        $paidInvoices = 0.0;
        foreach ($invoices as $invoice) {
            $paidInvoices += $this->paidAmount((int) $invoice->id, $userId, $invoice->status, (float) $invoice->total_amount);
        }
        $manualIncomes = (float) DB::table('finance_transactions as transactions')
            ->where('transactions.user_id', $userId)
            ->where('transactions.type', 'INGRESO')
            ->whereNotExists(function (Builder $query): void {
                $query->selectRaw('1')
                    ->from('finance_invoice_payments as payments')
                    ->whereColumn('payments.transaction_id', 'transactions.id')
                    ->whereColumn('payments.user_id', 'transactions.user_id');
            })
            ->sum('transactions.amount_cop');
        $expenses = (float) DB::table('finance_transactions')->where('user_id', $userId)->where('type', 'EGRESO')->sum('amount_cop');
        $activeClients = DB::table('finance_invoices')->where('user_id', $userId)->whereNotNull('client_id')->distinct()->count('client_id');
        $income = $paidInvoices + $manualIncomes;
        $profit = $income - $expenses;

        return response()->json([
            'ok' => true,
            'summary' => [
                'arr_total' => $income,
                'mrr_promedio' => round($income / 12),
                'utilidad_neta' => $profit,
                'margen_neto_pct' => $income > 0 ? round(($profit / $income) * 100, 1) : 0,
                'egresos_total' => $expenses,
                'facturas_pagadas_total' => $paidInvoices,
                'ingresos_manuales_total' => $manualIncomes,
                'clientes_activos' => $activeClients,
            ],
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'string', 'max:255'],
            'type' => ['sometimes', Rule::in(['INGRESO', 'EGRESO', 'ingreso', 'egreso'])],
        ]);
        $userId = (int) $request->user()->getKey();
        $query = DB::table('finance_transactions as transactions')
            ->leftJoin('finance_clients as clients', function ($join): void {
                $join->on('transactions.client_id', '=', 'clients.id')
                    ->on('transactions.user_id', '=', 'clients.user_id');
            })
            ->where('transactions.user_id', $userId);
        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $query->where(function (Builder $builder) use ($search): void {
                $builder->where('transactions.concept', 'like', $search)
                    ->orWhere('transactions.category', 'like', $search)
                    ->orWhere('clients.name', 'like', $search);
            });
        }
        if (! empty($filters['type'])) {
            $query->where('transactions.type', strtoupper($filters['type']));
        }
        $rows = $query->orderByDesc('transactions.transaction_date')
            ->orderByDesc('transactions.id')
            ->limit(100)
            ->get(['transactions.*', 'clients.name as client_name'])
            ->map(fn (object $row): array => $this->decryptFields((array) $row, ['notes']));

        return response()->json(['ok' => true, 'transactions' => $rows]);
    }

    public function createTransaction(Request $request): JsonResponse
    {
        $data = $this->validateTransaction($request);
        $userId = (int) $request->user()->getKey();
        $this->assertTransactionClientOwned($data, $userId);
        $transactionId = DB::table('finance_transactions')->insertGetId($this->transactionValues($data, $userId));
        $transaction = (array) DB::table('finance_transactions')->where('id', $transactionId)->where('user_id', $userId)->first();

        return response()->json([
            'ok' => true,
            'message' => 'Transacción registrada exitosamente',
            'transaction' => $this->decryptFields($transaction, ['notes']),
        ], 201);
    }

    public function updateTransaction(Request $request, int $id): JsonResponse
    {
        $data = $this->validateTransaction($request);
        $userId = (int) $request->user()->getKey();
        $exists = DB::table('finance_transactions')->where('id', $id)->where('user_id', $userId)->exists();
        if (! $exists) {
            return response()->json(['ok' => false, 'message' => 'Transacción no encontrada'], 404);
        }
        if (DB::table('finance_invoice_payments')->where('transaction_id', $id)->where('user_id', $userId)->exists()) {
            return response()->json(['ok' => false, 'message' => 'Los movimientos generados por abonos no se pueden editar por separado.'], 409);
        }
        $this->assertTransactionClientOwned($data, $userId);
        DB::table('finance_transactions')->where('id', $id)->where('user_id', $userId)->update($this->transactionValues($data, $userId, false));
        $transaction = (array) DB::table('finance_transactions')->where('id', $id)->where('user_id', $userId)->first();

        return response()->json([
            'ok' => true,
            'message' => 'Transacción actualizada',
            'transaction' => $this->decryptFields($transaction, ['notes']),
        ]);
    }

    public function deleteTransaction(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        if (DB::table('finance_invoice_payments')->where('transaction_id', $id)->where('user_id', $userId)->exists()) {
            return response()->json(['ok' => false, 'message' => 'Elimina el abono desde su cuenta de cobro para mantener los saldos consistentes.'], 409);
        }
        $deleted = DB::table('finance_transactions')->where('id', $id)->where('user_id', $userId)->delete();
        if ($deleted === 0) {
            return response()->json(['ok' => false, 'message' => 'Transacción no encontrada'], 404);
        }

        return response()->json(['ok' => true, 'message' => 'Transacción eliminada exitosamente']);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'string', 'max:255'],
            'min_price' => ['sometimes', 'numeric', 'min:0'],
            'max_price' => ['sometimes', 'numeric', 'min:0'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d'],
        ]);
        $userId = (int) $request->user()->getKey();
        $query = DB::table('finance_invoices as invoices')
            ->leftJoin('finance_clients as clients', function ($join): void {
                $join->on('invoices.client_id', '=', 'clients.id')
                    ->on('invoices.user_id', '=', 'clients.user_id');
            })
            ->where('invoices.user_id', $userId);
        if (! empty($filters['search'])) {
            $query->where('clients.name', 'like', '%'.$filters['search'].'%');
        }
        if (isset($filters['min_price'])) {
            $query->where('invoices.total_amount', '>=', $filters['min_price']);
        }
        if (isset($filters['max_price'])) {
            $query->where('invoices.total_amount', '<=', $filters['max_price']);
        }
        if (isset($filters['date_from'])) {
            $query->whereRaw('COALESCE(invoices.due_date, invoices.issue_date) >= ?', [$filters['date_from']]);
        }
        if (isset($filters['date_to'])) {
            $query->whereRaw('COALESCE(invoices.due_date, invoices.issue_date) <= ?', [$filters['date_to']]);
        }
        $filtered = $query->get(['invoices.*', DB::raw("COALESCE(clients.name, 'Cliente') as client_name")]);
        $totalInvoiced = (float) $filtered->sum(fn (object $invoice): float => (float) $invoice->total_amount);
        $totalPaid = 0.0;
        foreach ($filtered as $invoice) {
            $totalPaid += $this->paidAmount((int) $invoice->id, $userId, $invoice->status, (float) $invoice->total_amount);
        }
        $ledger = $filtered->sortByDesc('created_at')->take(50)->map(function (object $invoice) use ($userId): array {
            $row = (array) $invoice;
            $row['updated_at'] = $invoice->created_at;
            $row['paid_amount'] = $this->paidAmount((int) $invoice->id, $userId, $invoice->status, (float) $invoice->total_amount);

            return $this->decryptFields($row, ['notes', 'payment_notes']);
        })->values();

        return response()->json([
            'ok' => true,
            'kpis' => [
                'total_facturado' => $totalInvoiced,
                'total_pagado' => $totalPaid,
                'total_por_cobrar' => max(0, $totalInvoiced - $totalPaid),
                'clientes_facturados' => $filtered->pluck('client_id')->filter()->unique()->count(),
            ],
            'ledger' => $ledger,
        ]);
    }

    private function clientRow(int $userId, int $id): array
    {
        $row = DB::table('finance_clients')->where('id', $id)->where('user_id', $userId)->first();
        if ($row === null) {
            throw new HttpException(404, 'Cliente no encontrado');
        }

        return $this->decryptFields((array) $row, ['tax_id', 'address', 'notes']);
    }

    private function validateProposal(Request $request): array
    {
        return $request->validate([
            'projectTitle' => ['sometimes', 'string', 'max:255'],
            'project_title' => ['sometimes', 'string', 'max:255'],
            'clientName' => ['sometimes', 'string', 'max:255'],
            'client_name' => ['sometimes', 'string', 'max:255'],
            'clientCompany' => ['sometimes', 'nullable', 'string', 'max:255'],
            'client_company' => ['sometimes', 'nullable', 'string', 'max:255'],
            'clientEmail' => ['sometimes', 'nullable', 'email', 'max:255'],
            'client_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'clientPhone' => ['sometimes', 'nullable', 'string', 'max:100'],
            'client_phone' => ['sometimes', 'nullable', 'string', 'max:100'],
            'totalAmount' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'total_amount' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'paymentTerms' => ['sometimes', 'nullable', 'string', 'max:255'],
            'payment_terms' => ['sometimes', 'nullable', 'string', 'max:255'],
            'deliveryTime' => ['sometimes', 'nullable', 'string', 'max:255'],
            'delivery_time' => ['sometimes', 'nullable', 'string', 'max:255'],
            'warranty' => ['sometimes', 'nullable', 'string', 'max:255'],
            'items' => ['sometimes', 'array', 'max:100'],
            'items.*.title' => ['sometimes', 'string', 'max:255'],
            'items.*.description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'items.*.included' => ['sometimes', 'boolean'],
        ]);
    }

    private function validateInvoice(Request $request): array
    {
        return $request->validate([
            'client_id' => ['nullable', 'integer', 'min:1'],
            'invoice_number' => ['sometimes', 'nullable', 'string', 'max:100'],
            'title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'issue_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'nullable', 'string', Rule::in(['DRAFT', 'BORRADOR', 'ENVIADA', 'PAGADA'])],
            'paid_at' => ['sometimes', 'nullable', 'date'],
            'payment_method' => ['sometimes', 'nullable', 'string', 'max:100'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:50000'],
            'payment_notes' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'tax_amount' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
            'items' => ['sometimes', 'array', 'max:500'],
            'items.*.service_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'items.*.description' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'items.*.service_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'items.*.quantity' => ['sometimes', 'numeric', 'gt:0', 'max:1000000'],
            'items.*.unit_price' => ['sometimes', 'numeric', 'min:0', 'max:999999999999.99'],
        ]);
    }

    private function assertInvoiceReferencesOwned(array $data, int $userId): void
    {
        if (! empty($data['client_id']) && ! DB::table('finance_clients')->where('id', $data['client_id'])->where('user_id', $userId)->exists()) {
            throw new HttpException(403, 'El cliente seleccionado no existe o no pertenece a tu cuenta');
        }
        foreach ($data['items'] ?? [] as $item) {
            if (! empty($item['service_id']) && ! DB::table('finance_services')->where('id', $item['service_id'])->where('user_id', $userId)->exists()) {
                throw new HttpException(403, 'Uno de los servicios seleccionados no pertenece a tu cuenta');
            }
        }
    }

    private function calculateInvoiceAmounts(array $items, float $taxAmount): array
    {
        if (! is_finite($taxAmount) || $taxAmount < 0 || $taxAmount > 999999999999.99) {
            throw new HttpException(422, 'El monto de impuestos no puede ser negativo ni exceder el límite permitido');
        }
        $subtotal = 0.0;
        foreach ($items as $item) {
            $quantity = (float) ($item['quantity'] ?? 1);
            $price = (float) ($item['unit_price'] ?? 0);
            if (! is_finite($quantity) || $quantity <= 0 || $quantity > 1000000) {
                throw new HttpException(422, 'La cantidad de cada ítem debe ser mayor a cero');
            }
            if (! is_finite($price) || $price < 0 || $price > 999999999999.99) {
                throw new HttpException(422, 'El precio unitario de los ítems no puede ser negativo');
            }
            $subtotal += $quantity * $price;
        }
        $subtotal = round($subtotal, 2);
        $total = round($subtotal + $taxAmount, 2);
        if (! is_finite($total) || $total > 999999999999.99) {
            throw new HttpException(422, 'El monto total calculado de la cuenta de cobro es inválido');
        }

        return ['subtotal' => $subtotal, 'tax_amount' => round($taxAmount, 2), 'total_amount' => $total];
    }

    private function replaceInvoiceItems(int $invoiceId, array $items): void
    {
        DB::table('finance_invoice_items')->where('invoice_id', $invoiceId)->delete();
        foreach ($items as $item) {
            $quantity = (float) ($item['quantity'] ?? 1);
            $unitPrice = (float) ($item['unit_price'] ?? 0);
            DB::table('finance_invoice_items')->insert([
                'invoice_id' => $invoiceId,
                'service_id' => $item['service_id'] ?? null,
                'description' => $item['description'] ?? $item['service_name'] ?? null,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'total_price' => round($quantity * $unitPrice, 2),
            ]);
        }
    }

    private function normalizeInvoiceStatus(string $status): string
    {
        $normalized = strtoupper(trim($status));

        return $normalized === 'BORRADOR' ? 'DRAFT' : $normalized;
    }

    private function paidAmount(int $invoiceId, int $userId, string $status, float $total): float
    {
        $payments = (float) DB::table('finance_invoice_payments')
            ->where('invoice_id', $invoiceId)
            ->where('user_id', $userId)
            ->sum('amount');

        return $payments > 0 ? $payments : ($status === 'PAGADA' ? $total : 0.0);
    }

    private function validateTransaction(Request $request): array
    {
        return $request->validate([
            'type' => ['sometimes', Rule::in(['INGRESO', 'EGRESO', 'ingreso', 'egreso'])],
            'concept' => ['required', 'string', 'min:1', 'max:255'],
            'category' => ['sometimes', 'string', 'max:100'],
            'client_id' => ['nullable', 'integer', 'min:1'],
            'amount_cop' => ['required', 'numeric', 'gt:0', 'max:999999999999.99'],
            'amount_usd' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'currency' => ['sometimes', 'string', 'max:10'],
            'transaction_date' => ['sometimes', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'string', 'max:50'],
            'payment_method' => ['sometimes', 'nullable', 'string', 'max:100'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:10000'],
        ]);
    }

    private function assertTransactionClientOwned(array $data, int $userId): void
    {
        if (! empty($data['client_id']) && ! DB::table('finance_clients')->where('id', $data['client_id'])->where('user_id', $userId)->exists()) {
            throw new HttpException(403, 'El cliente seleccionado no pertenece a tu cuenta');
        }
    }

    private function transactionValues(array $data, int $userId, bool $includeCreatedAt = true): array
    {
        $amountCop = (float) $data['amount_cop'];
        $values = [
            'user_id' => $userId,
            'type' => strtoupper($data['type'] ?? 'INGRESO'),
            'concept' => trim($data['concept']),
            'category' => trim($data['category'] ?? 'General'),
            'client_id' => $data['client_id'] ?? null,
            'amount_cop' => round($amountCop, 2),
            'amount_usd' => isset($data['amount_usd']) ? round((float) $data['amount_usd'], 2) : round($amountCop / 4000, 2),
            'currency' => strtoupper($data['currency'] ?? 'COP'),
            'transaction_date' => $data['transaction_date'] ?? now()->toDateString(),
            'status' => strtoupper($data['status'] ?? 'COMPLETADO'),
            'payment_method' => $this->nullableTrim($data['payment_method'] ?? 'Transferencia'),
            'notes' => $this->cipher->encrypt($data['notes'] ?? null),
        ];
        if ($includeCreatedAt) {
            $values['created_at'] = now();
        }

        return $values;
    }

    private function createLinkedProposal(int $userId, int $serviceId, string $name, float $amount): void
    {
        $title = preg_replace('/^\[(Adquisición|Adquisicion)\]\s*/i', '', $name) ?: 'Propuesta Comercial de Software';
        DB::table('finance_software_proposals')->insert([
            'user_id' => $userId,
            'service_id' => $serviceId,
            'project_title' => $title,
            'client_name' => 'Cliente Particular / Corporativo',
            'total_amount' => $amount,
            'items' => '[]',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function upsertLinkedProposal(int $userId, int $serviceId, string $name, float $amount): void
    {
        $proposal = DB::table('finance_software_proposals')->where('service_id', $serviceId)->where('user_id', $userId)->orderByDesc('id')->first();
        $title = preg_replace('/^\[(Adquisición|Adquisicion)\]\s*/i', '', $name) ?: 'Propuesta Comercial de Software';
        if ($proposal === null) {
            $this->createLinkedProposal($userId, $serviceId, $name, $amount);

            return;
        }
        DB::table('finance_software_proposals')->where('id', $proposal->id)->where('user_id', $userId)->update([
            'project_title' => $title,
            'total_amount' => $amount,
            'updated_at' => now(),
        ]);
    }

    private function proposalServiceDescription(array $data, string $clientName, string $company, array $items): string
    {
        $included = array_column(array_filter($items, fn (array $item): bool => $item['included']), 'title');
        $summary = $included === [] ? '' : ' • Entregables: '.implode(' | ', $included);
        $payment = $data['paymentTerms'] ?? $data['payment_terms'] ?? '';
        $delivery = $data['deliveryTime'] ?? $data['delivery_time'] ?? '';

        return '[Adquisición de Software] Propuesta para '.$clientName
            .($company === '' ? '' : ' ('.$company.')')
            .($payment === '' ? '' : ' • Pago: '.$payment)
            .($delivery === '' ? '' : ' • Tiempo: '.$delivery)
            .$summary;
    }

    private function sanitizeProposalItems(array $items): array
    {
        $clean = [];
        $seen = [];
        foreach ($items as $item) {
            $title = trim($item['title'] ?? '');
            $key = mb_strtolower($title);
            if ($key === '' || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $clean[] = [
                'title' => $title,
                'description' => trim($item['description'] ?? 'Especificaciones técnicas acordadas.'),
                'included' => ($item['included'] ?? true) !== false,
            ];
        }

        return $clean;
    }

    private function decodeItems(?string $items): array
    {
        if ($items === null || $items === '') {
            return [];
        }
        $decoded = json_decode($items, true, 512, JSON_THROW_ON_ERROR);
        if (! is_array($decoded)) {
            throw new JsonException('La lista de ítems almacenada no es un arreglo JSON.');
        }

        return $decoded;
    }

    private function decryptFields(array $row, array $fields): array
    {
        foreach ($fields as $field) {
            if (isset($row[$field]) && is_string($row[$field])) {
                $row[$field] = $this->cipher->decrypt($row[$field]);
            }
        }

        return $row;
    }

    private function nullableTrim(?string $value): ?string
    {
        $value = $value === null ? null : trim($value);

        return $value === '' ? null : $value;
    }
}

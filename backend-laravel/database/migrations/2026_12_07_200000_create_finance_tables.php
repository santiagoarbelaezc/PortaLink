<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('finance_clients')) {
            Schema::create('finance_clients', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->string('name');
                $table->string('email')->nullable();
                $table->string('phone', 100)->nullable();
                $table->string('company')->nullable();
                $table->text('tax_id')->nullable();
                $table->text('address')->nullable();
                $table->text('notes')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        } else {
            foreach ([
                'email' => fn (Blueprint $table) => $table->string('email')->nullable(),
                'phone' => fn (Blueprint $table) => $table->string('phone', 100)->nullable(),
                'company' => fn (Blueprint $table) => $table->string('company')->nullable(),
                'tax_id' => fn (Blueprint $table) => $table->text('tax_id')->nullable(),
                'address' => fn (Blueprint $table) => $table->text('address')->nullable(),
                'notes' => fn (Blueprint $table) => $table->text('notes')->nullable(),
            ] as $column => $addColumn) {
                if (! Schema::hasColumn('finance_clients', $column)) {
                    Schema::table('finance_clients', $addColumn);
                }
            }

            if (Schema::hasColumn('finance_clients', 'tax_id')) {
                Schema::table('finance_clients', function (Blueprint $table): void {
                    $table->text('tax_id')->nullable()->change();
                });
            }
        }

        if (! Schema::hasTable('finance_services')) {
            Schema::create('finance_services', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->string('name');
                $table->text('description')->nullable();
                $table->decimal('price', 15, 2)->default(0);
                $table->string('category', 50)->default('desarrollo');
                $table->timestamp('created_at')->useCurrent();
            });
        } elseif (! Schema::hasColumn('finance_services', 'category')) {
            Schema::table('finance_services', function (Blueprint $table): void {
                $table->string('category', 50)->default('desarrollo');
            });
        }

        if (! Schema::hasTable('finance_software_proposals')) {
            Schema::create('finance_software_proposals', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->integer('service_id')->nullable()->index();
                $table->string('project_title');
                $table->string('client_name');
                $table->string('client_company')->nullable();
                $table->string('client_email')->nullable();
                $table->string('client_phone', 100)->nullable();
                $table->decimal('total_amount', 15, 2)->default(0);
                $table->string('payment_terms')->nullable();
                $table->string('delivery_time')->nullable();
                $table->string('warranty')->nullable();
                $table->longText('items')->nullable();
                $table->timestamps();
            });
        } elseif (! Schema::hasColumn('finance_software_proposals', 'updated_at')) {
            Schema::table('finance_software_proposals', function (Blueprint $table): void {
                $table->timestamp('updated_at')->nullable();
            });
        }

        if (! Schema::hasTable('finance_invoices')) {
            Schema::create('finance_invoices', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->integer('client_id')->nullable()->index();
                $table->string('invoice_number', 100);
                $table->string('title')->nullable();
                $table->date('issue_date')->nullable();
                $table->date('due_date')->nullable();
                $table->string('status', 50)->default('DRAFT');
                $table->decimal('subtotal', 15, 2)->default(0);
                $table->decimal('tax_amount', 15, 2)->default(0);
                $table->decimal('total_amount', 15, 2)->default(0);
                $table->text('notes')->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->string('payment_method', 100)->nullable();
                $table->text('payment_notes')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        } elseif (! Schema::hasColumn('finance_invoices', 'title')) {
            Schema::table('finance_invoices', function (Blueprint $table): void {
                $table->string('title')->nullable();
            });
        }

        if (! Schema::hasTable('finance_invoice_items')) {
            Schema::create('finance_invoice_items', function (Blueprint $table): void {
                $table->increments('id');
                $table->unsignedInteger('invoice_id')->index();
                $table->integer('service_id')->nullable();
                $table->text('description')->nullable();
                $table->decimal('quantity', 10, 2)->default(1);
                $table->decimal('unit_price', 15, 2)->default(0);
                $table->decimal('total_price', 15, 2)->default(0);
            });
        }

        if (! Schema::hasTable('finance_invoice_payments')) {
            Schema::create('finance_invoice_payments', function (Blueprint $table): void {
                $table->increments('id');
                $table->unsignedInteger('invoice_id')->index();
                $table->integer('user_id')->index();
                $table->decimal('amount', 15, 2);
                $table->date('payment_date');
                $table->string('payment_method', 100);
                $table->text('notes')->nullable();
                $table->integer('transaction_id')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        } else {
            if (! Schema::hasColumn('finance_invoice_payments', 'notes')) {
                Schema::table('finance_invoice_payments', function (Blueprint $table): void {
                    $table->text('notes')->nullable();
                });
            }
            if (! Schema::hasColumn('finance_invoice_payments', 'transaction_id')) {
                Schema::table('finance_invoice_payments', function (Blueprint $table): void {
                    $table->integer('transaction_id')->nullable();
                });
            }
        }

        if (! Schema::hasTable('finance_transactions')) {
            Schema::create('finance_transactions', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->string('type', 20)->default('INGRESO');
                $table->string('concept');
                $table->string('category', 100);
                $table->integer('client_id')->nullable();
                $table->decimal('amount_cop', 15, 2)->default(0);
                $table->decimal('amount_usd', 15, 2)->nullable()->default(0);
                $table->string('currency', 10)->default('COP');
                $table->date('transaction_date')->index();
                $table->string('status', 50)->default('COMPLETADO');
                $table->string('payment_method', 100)->nullable();
                $table->text('notes')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

    }

    public function down(): void
    {
        // Financial tables can contain production data; rolling back must never drop them.
    }
};

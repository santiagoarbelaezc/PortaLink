<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('system_settings')) {
            Schema::create('system_settings', function (Blueprint $table): void {
                $table->increments('id');
                $table->string('key', 100)->unique();
                $table->text('value')->nullable();
                $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();
            });

            return;
        }

        if (! Schema::hasColumn('system_settings', 'key')) {
            Schema::table('system_settings', function (Blueprint $table): void {
                $table->string('key', 100)->unique();
            });
        }
        if (! Schema::hasColumn('system_settings', 'value')) {
            Schema::table('system_settings', function (Blueprint $table): void {
                $table->text('value')->nullable();
            });
        }
        if (! Schema::hasColumn('system_settings', 'updated_at')) {
            Schema::table('system_settings', function (Blueprint $table): void {
                $table->timestamp('updated_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        // Existing system settings may predate Laravel and must survive rollback.
    }
};

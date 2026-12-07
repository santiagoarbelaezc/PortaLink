<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('contact_messages')) {
            Schema::create('contact_messages', function (Blueprint $table): void {
                $table->increments('id');
                $table->string('name');
                $table->string('email');
                $table->string('subject')->default('Contacto desde PortaLink Web');
                $table->text('message');
                $table->string('status', 50)->default('UNREAD');
                $table->timestamp('created_at')->useCurrent();
                $table->index(['status', 'created_at']);
            });
        }

        if (! Schema::hasTable('user_sites')) {
            Schema::create('user_sites', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->unique();
                $table->json('site_data')->nullable();
                $table->string('slug')->nullable()->unique();
                $table->timestamp('updated_at')->useCurrent();
            });
        } else {
            if (! Schema::hasColumn('user_sites', 'site_data')) {
                Schema::table('user_sites', function (Blueprint $table): void {
                    $table->json('site_data')->nullable();
                });
            }
            if (! Schema::hasColumn('user_sites', 'slug')) {
                Schema::table('user_sites', function (Blueprint $table): void {
                    $table->string('slug')->nullable()->unique();
                });
            }
            if (! Schema::hasColumn('user_sites', 'updated_at')) {
                Schema::table('user_sites', function (Blueprint $table): void {
                    $table->timestamp('updated_at')->nullable();
                });
            }
        }
    }

    public function down(): void
    {
        // Legacy messages and published sites must survive migration rollback.
    }
};

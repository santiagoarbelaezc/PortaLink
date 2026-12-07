<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('usuarios')) {
            Schema::create('usuarios', function (Blueprint $table) {
                $table->id();
                $table->string('nombre');
                $table->string('email')->unique();
                $table->string('password');
                $table->string('telefono', 50)->nullable();
                $table->string('rol', 50)->default('usuario');
                $table->boolean('verified')->default(false);
                $table->string('avatar', 500)->nullable();
                $table->text('bio')->nullable();
                $table->rememberToken();
                $table->timestamps();
            });
        } else {
            Schema::table('usuarios', function (Blueprint $table) {
                if (! Schema::hasColumn('usuarios', 'telefono')) {
                    $table->string('telefono', 50)->nullable();
                }

                if (! Schema::hasColumn('usuarios', 'rol')) {
                    $table->string('rol', 50)->default('usuario');
                }

                if (! Schema::hasColumn('usuarios', 'verified')) {
                    $table->boolean('verified')->default(false);
                }

                if (! Schema::hasColumn('usuarios', 'avatar')) {
                    $table->string('avatar', 500)->nullable();
                }

                if (! Schema::hasColumn('usuarios', 'bio')) {
                    $table->text('bio')->nullable();
                }

                if (! Schema::hasColumn('usuarios', 'remember_token')) {
                    $table->rememberToken();
                }

                if (! Schema::hasColumn('usuarios', 'created_at')) {
                    $table->timestamps();
                } elseif (! Schema::hasColumn('usuarios', 'updated_at')) {
                    $table->timestamp('updated_at')->nullable();
                }
            });
        }

        if (! Schema::hasTable('password_reset_tokens')) {
            Schema::create('password_reset_tokens', function (Blueprint $table) {
                $table->string('email')->primary();
                $table->string('token');
                $table->timestamp('created_at')->nullable();
            });
        }

        if (! Schema::hasTable('sessions')) {
            Schema::create('sessions', function (Blueprint $table) {
                $table->string('id')->primary();
                $table->foreignId('user_id')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->longText('payload');
                $table->integer('last_activity')->index();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');

        // The usuarios table may contain production records adopted from the PHP backend.
    }
};

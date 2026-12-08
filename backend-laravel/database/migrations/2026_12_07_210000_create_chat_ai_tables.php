<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('chat_sessions')) {
            Schema::create('chat_sessions', function (Blueprint $table): void {
                $table->string('id', 100)->primary();
                $table->integer('user_id')->nullable()->index();
                $table->string('session_token', 255)->nullable()->index();
                $table->boolean('is_active')->default(true);
                $table->string('chat_mode', 50)->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->timestamp('updated_at')->useCurrent();
                $table->index(['user_id', 'is_active']);
            });
        }

        if (! Schema::hasTable('chat_messages')) {
            Schema::create('chat_messages', function (Blueprint $table): void {
                $table->increments('id');
                $table->string('session_id', 100)->index();
                $table->string('role', 50);
                $table->text('content');
                $table->timestamp('created_at')->useCurrent();
            });
        }

        if (! Schema::hasTable('chat_usage_daily')) {
            Schema::create('chat_usage_daily', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->nullable();
                $table->string('session_token', 255)->nullable();
                $table->string('ip_address', 100)->nullable();
                $table->date('usage_date');
                $table->unsignedInteger('message_count')->default(1);
                $table->unique(['user_id', 'usage_date'], 'chat_usage_user_date_unique');
                $table->unique(['session_token', 'usage_date'], 'chat_usage_token_date_unique');
            });
        } else {
            if (! Schema::hasColumn('chat_usage_daily', 'session_token')) {
                Schema::table('chat_usage_daily', function (Blueprint $table): void {
                    $table->string('session_token', 255)->nullable()->index();
                });
            }
        }

        if (! Schema::hasTable('dashboard_activity_logs')) {
            Schema::create('dashboard_activity_logs', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->nullable()->index();
                $table->string('activity_type', 100);
                $table->string('section', 50)->index();
                $table->string('title', 255);
                $table->text('details')->nullable();
                $table->string('suggested_prompt', 255)->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }
    }

    public function down(): void
    {
        // Chat histories and user activity are retained on rollback.
    }
};

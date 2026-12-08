<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('itinerary_tasks')) {
            Schema::create('itinerary_tasks', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->string('title');
                $table->text('description')->nullable();
                $table->string('type', 50)->default('general');
                $table->date('task_date')->index();
                $table->time('task_time')->nullable();
                $table->string('reminder_email', 254)->nullable();
                $table->boolean('reminder_sent')->default(false);
                $table->timestamp('reminder_sent_at')->nullable();
                $table->string('status', 50)->default('pending');
                $table->boolean('completed')->default(false);
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
            });
        } else {
            if (! Schema::hasColumn('itinerary_tasks', 'reminder_email')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->string('reminder_email', 254)->nullable();
                });
            }
            if (! Schema::hasColumn('itinerary_tasks', 'reminder_sent')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->boolean('reminder_sent')->default(false);
                });
            }
            if (! Schema::hasColumn('itinerary_tasks', 'reminder_sent_at')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->timestamp('reminder_sent_at')->nullable();
                });
            }
            if (! Schema::hasColumn('itinerary_tasks', 'completed')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->boolean('completed')->default(false);
                });
            }
            if (! Schema::hasColumn('itinerary_tasks', 'completed_at')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->timestamp('completed_at')->nullable();
                });
            }
            if (! Schema::hasColumn('itinerary_tasks', 'updated_at')) {
                Schema::table('itinerary_tasks', function (Blueprint $table): void {
                    $table->timestamp('updated_at')->nullable();
                });
            }
        }

        if (! Schema::hasTable('itinerary_notifications')) {
            Schema::create('itinerary_notifications', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->index();
                $table->unsignedInteger('task_id')->nullable()->index();
                $table->string('type', 100)->default('reminder');
                $table->string('title')->nullable();
                $table->text('message')->nullable();
                $table->boolean('is_read')->default(false);
                $table->boolean('seen')->default(false);
                $table->timestamp('seen_at')->nullable();
                $table->timestamp('sent_at')->useCurrent();
                $table->timestamp('created_at')->useCurrent();
            });
        } else {
            if (! Schema::hasColumn('itinerary_notifications', 'seen')) {
                Schema::table('itinerary_notifications', function (Blueprint $table): void {
                    $table->boolean('seen')->default(false);
                });
            }
            if (! Schema::hasColumn('itinerary_notifications', 'seen_at')) {
                Schema::table('itinerary_notifications', function (Blueprint $table): void {
                    $table->timestamp('seen_at')->nullable();
                });
            }
            if (! Schema::hasColumn('itinerary_notifications', 'sent_at')) {
                Schema::table('itinerary_notifications', function (Blueprint $table): void {
                    $table->timestamp('sent_at')->useCurrent();
                });
            }
        }
    }

    public function down(): void
    {
        // The adopted tables can contain production tasks and notification history.
    }
};

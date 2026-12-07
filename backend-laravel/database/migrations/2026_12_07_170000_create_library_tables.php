<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $createdFolders = ! Schema::hasTable('notebook_folders');
        if ($createdFolders) {
            Schema::create('notebook_folders', function (Blueprint $table): void {
                $table->increments('id');
                $table->integer('user_id')->nullable()->index();
                $table->string('name');
                $table->text('description')->nullable();
                $table->string('color', 50)->default('#2563eb');
                $table->string('icon', 50)->default('folder');
                $table->integer('order_index')->default(0);
                $table->timestamps();
            });
        } elseif (! Schema::hasColumn('notebook_folders', 'user_id')) {
            Schema::table('notebook_folders', function (Blueprint $table): void {
                $table->integer('user_id')->nullable()->index();
            });
        }

        $createdModules = ! Schema::hasTable('notebook_modules');
        if ($createdModules) {
            Schema::create('notebook_modules', function (Blueprint $table) use ($createdFolders): void {
                $table->increments('id');
                $table->unsignedInteger('folder_id')->index();
                $table->integer('user_id')->nullable()->index();
                $table->string('title');
                $table->text('description')->nullable();
                $table->string('color', 50)->default('#3b82f6');
                $table->string('icon', 50)->default('book');
                $table->boolean('is_favorite')->default(false);
                $table->integer('order_index')->default(0);
                $table->timestamps();

                if ($createdFolders) {
                    $table->foreign('folder_id')->references('id')->on('notebook_folders')->cascadeOnDelete();
                }
            });
        } else {
            if (! Schema::hasColumn('notebook_modules', 'user_id')) {
                Schema::table('notebook_modules', function (Blueprint $table): void {
                    $table->integer('user_id')->nullable()->index();
                });
            }
            if (! Schema::hasColumn('notebook_modules', 'is_favorite')) {
                Schema::table('notebook_modules', function (Blueprint $table): void {
                    $table->boolean('is_favorite')->default(false);
                });
            }
        }

        if (! Schema::hasTable('notebook_pages')) {
            Schema::create('notebook_pages', function (Blueprint $table) use ($createdModules): void {
                $table->increments('id');
                $table->unsignedInteger('notebook_id')->index();
                $table->string('title');
                $table->string('slug')->nullable();
                $table->longText('content')->nullable();
                $table->string('tags')->nullable();
                $table->boolean('is_pinned')->default(false);
                $table->integer('order_index')->default(0);
                $table->timestamps();

                if ($createdModules) {
                    $table->foreign('notebook_id')->references('id')->on('notebook_modules')->cascadeOnDelete();
                }
            });
        } else {
            if (! Schema::hasColumn('notebook_pages', 'slug')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->string('slug')->nullable();
                });
            }
            if (! Schema::hasColumn('notebook_pages', 'content')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->longText('content')->nullable();
                });
            }
            if (! Schema::hasColumn('notebook_pages', 'tags')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->string('tags')->nullable();
                });
            }
            if (! Schema::hasColumn('notebook_pages', 'is_pinned')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->boolean('is_pinned')->default(false);
                });
            }
            if (! Schema::hasColumn('notebook_pages', 'order_index')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->integer('order_index')->default(0);
                });
            }
            if (! Schema::hasColumn('notebook_pages', 'created_at')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->timestamps();
                });
            } elseif (! Schema::hasColumn('notebook_pages', 'updated_at')) {
                Schema::table('notebook_pages', function (Blueprint $table): void {
                    $table->timestamp('updated_at')->nullable();
                });
            }
        }

        if (! Schema::hasTable('library_images')) {
            Schema::create('library_images', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->integer('user_id')->index();
                $table->string('path', 500)->unique();
                $table->string('mime_type', 100);
                $table->unsignedInteger('width');
                $table->unsignedInteger('height');
                $table->unsignedBigInteger('size');
                $table->timestamp('created_at');
            });
        }
    }

    public function down(): void
    {
        // The adopted legacy tables can contain production library data; never drop them on rollback.
    }
};

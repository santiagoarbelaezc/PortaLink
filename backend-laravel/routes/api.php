<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LibraryController;
use App\Http\Controllers\Api\MessagesController;
use App\Http\Controllers\Api\SiteController;
use App\Http\Middleware\EnforceSessionLifetime;
use App\Http\Middleware\EnsureAdministrator;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'ok' => true,
    'service' => 'PortaLink API',
]));

Route::prefix('auth')->group(function (): void {
    Route::get('/captcha', [AuthController::class, 'captcha'])->middleware('throttle:20,1');
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
    Route::post('/session/login', [AuthController::class, 'sessionLogin'])->middleware('throttle:20,1');
    Route::get('/verify-email', [AuthController::class, 'verifyEmail'])->middleware('throttle:20,1');
    Route::post('/resend-verification', [AuthController::class, 'resendVerification'])->middleware('throttle:5,1');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');

    Route::middleware(['auth:sanctum', EnforceSessionLifetime::class])->group(function (): void {
        Route::get('/verify', [AuthController::class, 'verify']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/session/logout', [AuthController::class, 'logout']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::put('/password', [AuthController::class, 'updatePassword']);

        Route::middleware(EnsureAdministrator::class)->group(function (): void {
            Route::get('/users', [AuthController::class, 'users']);
            Route::put('/users/{id}/role', [AuthController::class, 'updateUserRole'])->whereNumber('id');
            Route::delete('/users/{id}', [AuthController::class, 'deleteUser'])->whereNumber('id');
        });
    });
});

Route::get('/user', [AuthController::class, 'verify'])->middleware(['auth:sanctum', EnforceSessionLifetime::class]);

Route::post('/messages/send', [MessagesController::class, 'send'])->middleware('throttle:5,1');
Route::post('/messages', [MessagesController::class, 'send'])->middleware('throttle:5,1');

Route::middleware(['auth:sanctum', EnforceSessionLifetime::class])->group(function (): void {
    Route::get('/site/my', [SiteController::class, 'mine']);
    Route::post('/site/save', [SiteController::class, 'save']);

    Route::prefix('messages')->middleware(EnsureAdministrator::class)->group(function (): void {
        Route::get('/', [MessagesController::class, 'index']);
        Route::put('/{id}/status', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::put('/{id}/read', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::put('/{id}', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::delete('/{id}', [MessagesController::class, 'delete'])->whereNumber('id');
    });
});

Route::get('/site/{slug}', [SiteController::class, 'show'])->where('slug', '[a-z0-9-]+');

Route::prefix('library')
    ->middleware(['auth:sanctum', EnforceSessionLifetime::class])
    ->group(function (): void {
        Route::get('/folders', [LibraryController::class, 'folders']);
        Route::post('/folders', [LibraryController::class, 'createFolder']);
        Route::put('/folders/reorder', [LibraryController::class, 'reorderFolders']);
        Route::put('/folders/{id}', [LibraryController::class, 'updateFolder'])->whereNumber('id');
        Route::delete('/folders/{id}', [LibraryController::class, 'deleteFolder'])->whereNumber('id');

        Route::get('/notebooks', [LibraryController::class, 'notebooks']);
        Route::post('/notebooks', [LibraryController::class, 'createNotebook']);
        Route::put('/notebooks/reorder', [LibraryController::class, 'reorderNotebooks']);
        Route::put('/notebooks/{id}', [LibraryController::class, 'updateNotebook'])->whereNumber('id');
        Route::delete('/notebooks/{id}', [LibraryController::class, 'deleteNotebook'])->whereNumber('id');

        Route::get('/pages', [LibraryController::class, 'pages']);
        Route::post('/pages', [LibraryController::class, 'createPage']);
        Route::put('/pages/{id}', [LibraryController::class, 'updatePage'])->whereNumber('id');
        Route::delete('/pages/{id}', [LibraryController::class, 'deletePage'])->whereNumber('id');
        Route::get('/search', [LibraryController::class, 'search']);
        Route::get('/images/{image}', [LibraryController::class, 'showImage'])->whereUuid('image')->name('library.images.show');
        Route::post('/upload-image', [LibraryController::class, 'uploadImage'])->middleware('throttle:10,1');
        Route::post('/validate-code', [LibraryController::class, 'validateCode'])->middleware('throttle:10,1');
    });

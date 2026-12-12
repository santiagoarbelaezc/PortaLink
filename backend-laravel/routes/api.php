<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatAdminController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\CommandCenterController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\IntegrationController;
use App\Http\Controllers\Api\ItineraryController;
use App\Http\Controllers\Api\LibraryController;
use App\Http\Controllers\Api\MessagesController;
use App\Http\Controllers\Api\RobotChatController;
use App\Http\Controllers\Api\SiteController;
use App\Http\Controllers\Api\SystemConfigController;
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

Route::post('/chat/send', [ChatController::class, 'sendMessage'])->middleware('throttle:10,1');
Route::get('/chat/usage', [ChatController::class, 'usage'])->middleware('throttle:30,1');
Route::delete('/chat/clear', [ChatController::class, 'clearHistory'])->middleware('throttle:10,1');
Route::get('/chat/history', [ChatController::class, 'history'])
    ->middleware(['auth:sanctum', EnforceSessionLifetime::class]);
Route::post('/admin/chat', [ChatAdminController::class, 'handle'])
    ->middleware(['auth:sanctum', EnforceSessionLifetime::class, 'throttle:20,1']);
Route::post('/robot/chat', [RobotChatController::class, 'chat'])->middleware('throttle:10,1');
Route::post('/robot/tts', [RobotChatController::class, 'generateTts'])->middleware('throttle:5,1');
Route::post('/robot/transcribe', [RobotChatController::class, 'transcribe'])->middleware('throttle:5,1');
Route::post('/robot_chat.php', [RobotChatController::class, 'chat'])->middleware('throttle:10,1');

Route::middleware(['auth:sanctum', EnforceSessionLifetime::class])->group(function (): void {
    Route::middleware(EnsureAdministrator::class)->group(function (): void {
        Route::get('/config', [SystemConfigController::class, 'show']);
        Route::put('/config', [SystemConfigController::class, 'update']);
        Route::get('/config/settings', [SystemConfigController::class, 'showLegacy']);
        Route::put('/config/settings', [SystemConfigController::class, 'update']);
    });

    Route::post('/command-center/query', [CommandCenterController::class, 'query'])->middleware('throttle:10,1');
    Route::post('/command-center/query-audio', [CommandCenterController::class, 'queryAudio'])->middleware('throttle:5,1');
    Route::post('/command-center/activity', [CommandCenterController::class, 'logActivity']);
    Route::get('/command-center/suggestions', [CommandCenterController::class, 'suggestions']);
    Route::get('/command-center/radar', [CommandCenterController::class, 'radar']);
    Route::get('/command-center/recent-activities', [CommandCenterController::class, 'recentActivities']);

    Route::get('/site/my', [SiteController::class, 'mine']);
    Route::post('/site/save', [SiteController::class, 'save']);

    Route::prefix('messages')->middleware(EnsureAdministrator::class)->group(function (): void {
        Route::get('/', [MessagesController::class, 'index']);
        Route::put('/{id}/status', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::put('/{id}/read', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::put('/{id}', [MessagesController::class, 'updateStatus'])->whereNumber('id');
        Route::delete('/{id}', [MessagesController::class, 'delete'])->whereNumber('id');
    });

    Route::post('/integrations/public-images', [IntegrationController::class, 'uploadPublicImage'])
        ->middleware([EnsureAdministrator::class, 'throttle:10,1']);
});

Route::get('/site/{slug}', [SiteController::class, 'show'])->where('slug', '[a-z0-9-]+');

Route::prefix('itinerary')
    ->middleware(['auth:sanctum', EnforceSessionLifetime::class])
    ->group(function (): void {
        Route::get('/', [ItineraryController::class, 'index']);
        Route::get('/week', [ItineraryController::class, 'week']);
        Route::get('/today', [ItineraryController::class, 'today']);
        Route::get('/notifications', [ItineraryController::class, 'notifications']);
        Route::post('/notifications/{taskId}/seen', [ItineraryController::class, 'markNotificationSeen'])->whereNumber('taskId');
        Route::post('/reminders/check', [ItineraryController::class, 'checkReminders'])->middleware('throttle:10,1');
        Route::get('/reminders/check', [ItineraryController::class, 'checkReminders'])->middleware('throttle:10,1');
        Route::post('/', [ItineraryController::class, 'create'])->middleware('throttle:30,1');
        Route::put('/{id}', [ItineraryController::class, 'update'])->whereNumber('id');
        Route::patch('/{id}/toggle', [ItineraryController::class, 'toggle'])->whereNumber('id');
        Route::delete('/{id}', [ItineraryController::class, 'delete'])->whereNumber('id');
    });

Route::prefix('finance')
    ->middleware(['auth:sanctum', EnforceSessionLifetime::class])
    ->group(function (): void {
        Route::get('/dashboard', [FinanceController::class, 'dashboard']);
        Route::get('/clients', [FinanceController::class, 'clients']);
        Route::post('/clients', [FinanceController::class, 'createClient']);
        Route::put('/clients/{id}', [FinanceController::class, 'updateClient'])->whereNumber('id');
        Route::delete('/clients/{id}', [FinanceController::class, 'deleteClient'])->whereNumber('id');
        Route::get('/services', [FinanceController::class, 'services']);
        Route::post('/services', [FinanceController::class, 'createService']);
        Route::put('/services/{id}', [FinanceController::class, 'updateService'])->whereNumber('id');
        Route::delete('/services/{id}', [FinanceController::class, 'deleteService'])->whereNumber('id');
        Route::get('/software-proposals', [FinanceController::class, 'proposals']);
        Route::post('/software-proposals', [FinanceController::class, 'createProposal']);
        Route::put('/software-proposals/{id}', [FinanceController::class, 'updateProposal'])->whereNumber('id');
        Route::delete('/software-proposals/{id}', [FinanceController::class, 'deleteProposal'])->whereNumber('id');
        Route::get('/invoices', [FinanceController::class, 'invoices']);
        Route::get('/invoices/{id}/payments', [FinanceController::class, 'invoicePayments'])->whereNumber('id');
        Route::post('/invoices/{id}/payments', [FinanceController::class, 'addInvoicePayment'])->whereNumber('id');
        Route::delete('/invoices/payments/{paymentId}', [FinanceController::class, 'deleteInvoicePayment'])->whereNumber('paymentId');
        Route::get('/invoices/{id}', [FinanceController::class, 'invoiceDetails'])->whereNumber('id');
        Route::post('/invoices', [FinanceController::class, 'createInvoice']);
        Route::put('/invoices/{id}', [FinanceController::class, 'updateInvoice'])->whereNumber('id');
        Route::patch('/invoices/{id}/status', [FinanceController::class, 'updateInvoiceStatus'])->whereNumber('id');
        Route::put('/invoices/{id}/status', [FinanceController::class, 'updateInvoiceStatus'])->whereNumber('id');
        Route::delete('/invoices/{id}', [FinanceController::class, 'deleteInvoice'])->whereNumber('id');
        Route::get('/control-summary', [FinanceController::class, 'controlSummary']);
        Route::get('/transactions', [FinanceController::class, 'transactions']);
        Route::post('/transactions', [FinanceController::class, 'createTransaction']);
        Route::put('/transactions/{id}', [FinanceController::class, 'updateTransaction'])->whereNumber('id');
        Route::delete('/transactions/{id}', [FinanceController::class, 'deleteTransaction'])->whereNumber('id');
    });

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

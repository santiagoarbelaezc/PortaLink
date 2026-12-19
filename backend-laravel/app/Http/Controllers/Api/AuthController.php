<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LibraryFolder;
use App\Models\LibraryImage;
use App\Models\LibraryNotebook;
use App\Models\LibraryPage;
use App\Models\User;
use App\Notifications\EmailVerificationLink;
use App\Notifications\PasswordResetLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    private const DUMMY_PASSWORD_HASH = '$2y$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

    private const LOGIN_LIMIT = 5;

    private const LOGIN_DECAY_SECONDS = 900;

    public function captcha(): JsonResponse
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';

        for ($index = 0; $index < 5; $index++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }

        $id = Str::random(48);
        Cache::put('auth-captcha:'.$id, Hash::make(strtolower($code)), now()->addMinutes(5));

        return response()->json([
            'id' => $id,
            'svg' => '<svg xmlns="http://www.w3.org/2000/svg" width="150" height="50" viewBox="0 0 150 50"><rect width="150" height="50" rx="8" fill="#0a0a0a"/><text x="12" y="35" fill="#fff" font-size="26" letter-spacing="8">'.e($code).'</text></svg>',
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'nombre' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:rfc', 'max:254', 'unique:usuarios,email'],
            'password' => ['required', 'string', 'max:72'],
            'telefono' => ['required', 'string', 'max:50'],
            'captchaId' => ['required', 'string', 'max:100'],
            'captchaCode' => ['required', 'string', 'max:10'],
        ]);

        $captchaHash = Cache::pull('auth-captcha:'.$data['captchaId']);
        if (! is_string($captchaHash) || ! Hash::check(strtolower(trim($data['captchaCode'])), $captchaHash)) {
            return response()->json([
                'message' => 'El captcha ha expirado o es incorrecto.',
            ], 422);
        }

        $strengthError = $this->passwordStrengthError($data['password']);
        if ($strengthError !== null) {
            return response()->json(['message' => $strengthError], 422);
        }

        $email = strtolower(trim($data['email']));
        $user = User::create([
            'nombre' => trim($data['nombre']),
            'email' => $email,
            'password' => $data['password'],
            'telefono' => trim($data['telefono']),
            'rol' => 'usuario',
            'verified' => false,
        ]);

        $this->sendVerificationLink($user);

        return response()->json([
            'message' => 'Registro exitoso. Revisa tu correo electrónico para verificar tu cuenta.',
            'requireVerification' => true,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $user = $this->validLoginUser($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        return response()->json($this->tokenResponse($user));
    }

    public function sessionLogin(Request $request): JsonResponse
    {
        if (! $request->hasSession()) {
            return response()->json([
                'message' => 'La autenticación por cookie requiere un origen SPA first-party configurado.',
            ], 400);
        }

        $user = $this->validLoginUser($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $request->session()->put(
            'auth_absolute_expires_at',
            now()->addHours((int) config('auth.session_max_hours', 12))->getTimestamp()
        );

        return response()->json([
            'message' => 'Sesión iniciada correctamente.',
            'usuario' => $this->userPayload($user),
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $expiresAt = null;
        $accessToken = $request->user()?->currentAccessToken();

        if ($accessToken instanceof PersonalAccessToken && $accessToken->expires_at !== null) {
            $expiresAt = $accessToken->expires_at;
        } elseif ($request->hasSession() && $request->session()->has('auth_absolute_expires_at')) {
            $expiresAt = now()->setTimestamp((int) $request->session()->get('auth_absolute_expires_at'));
        }

        $payload = [
            'valid' => true,
            'usuario' => $this->userPayload($request->user()),
        ];

        if ($expiresAt !== null) {
            $payload['expires_in'] = max(0, $expiresAt->getTimestamp() - now()->getTimestamp());
            $payload['expires_at'] = $expiresAt->toISOString();
        }

        return response()->json($payload);
    }

    public function logout(Request $request): JsonResponse
    {
        $accessToken = $request->user()?->currentAccessToken();
        if ($accessToken instanceof PersonalAccessToken) {
            $accessToken->delete();
        }

        if ($request->hasSession() && Auth::guard('web')->check()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'ok' => true,
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $data = $request->validate([
            'nombre' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:rfc', 'max:254', Rule::unique('usuarios', 'email')->ignore($user->getKey())],
            'telefono' => ['required', 'string', 'regex:/^[0-9+() -]{7,50}$/'],
        ]);

        $user->forceFill([
            'nombre' => trim($data['nombre']),
            'email' => strtolower(trim($data['email'])),
            'telefono' => trim($data['telefono']),
        ])->save();

        return response()->json(array_merge([
            'message' => 'Perfil actualizado exitosamente.',
            'usuario' => $this->userPayload($user->refresh()),
        ], $this->rotatePersonalToken($request, $user)));
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'currentPassword' => ['required', 'string', 'max:72'],
            'newPassword' => ['required', 'string', 'max:72'],
        ]);

        $strengthError = $this->passwordStrengthError($data['newPassword']);
        if ($strengthError !== null) {
            return response()->json(['message' => $strengthError], 422);
        }

        /** @var User $user */
        $user = $request->user();
        if (! Hash::check($data['currentPassword'], $user->password)) {
            return response()->json([
                'message' => 'La contraseña actual es incorrecta.',
            ], 422);
        }

        DB::transaction(function () use ($user, $data): void {
            $user->forceFill(['password' => $data['newPassword']])->save();
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->getKey())->delete();
        });

        if ($request->hasSession() && Auth::guard('web')->check()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'Contraseña actualizada. Inicia sesión nuevamente.',
            'reauthenticate' => true,
        ]);
    }

    public function verifyEmail(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'size:64', 'regex:/^[a-f0-9]+$/i'],
        ]);
        $token = $data['token'];
        $verification = DB::table('email_verifications')
            ->where('token', hash('sha256', $token))
            ->orWhere('token', $token)
            ->first();

        if ($verification === null) {
            return response()->json([
                'status' => 'error',
                'message' => 'El enlace de verificación es inválido o no existe.',
            ], 400);
        }

        $user = User::find($verification->user_id);
        if ($user === null) {
            return response()->json([
                'status' => 'error',
                'message' => 'No se encontró la cuenta asociada.',
            ], 404);
        }

        if ($user->verified) {
            return response()->json([
                'status' => 'success',
                'alreadyVerified' => true,
                'message' => 'Tu cuenta ya fue verificada. Ya puedes iniciar sesión.',
            ]);
        }

        if ($verification->used || now()->greaterThan($verification->expires_at)) {
            return response()->json([
                'status' => 'error',
                'message' => 'El enlace de verificación expiró o ya fue utilizado.',
            ], 400);
        }

        DB::transaction(function () use ($user, $verification): void {
            $user->forceFill(['verified' => true])->save();
            DB::table('email_verifications')->where('id', $verification->id)->update(['used' => true]);
            DB::table('email_verifications')
                ->where('user_id', $user->getKey())
                ->where('id', '<>', $verification->id)
                ->where('used', false)
                ->update(['used' => true]);
        });

        return response()->json([
            'status' => 'success',
            'verified' => true,
            'message' => 'Cuenta verificada. Ya puedes iniciar sesión.',
        ]);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email:rfc', 'max:254'],
        ]);
        $email = strtolower(trim($data['email']));
        $key = 'auth-verification:'.hash('sha256', $email);

        if (RateLimiter::tooManyAttempts($key, 1)) {
            return response()->json([
                'message' => 'Espera antes de solicitar otro enlace de verificación.',
            ], 429);
        }
        RateLimiter::hit($key, 120);

        $user = User::where('email', $email)->first();
        if ($user === null || $user->verified) {
            return response()->json([
                'message' => 'Si el correo está registrado y pendiente de verificación, se enviará un enlace.',
            ]);
        }

        DB::table('email_verifications')
            ->where('user_id', $user->getKey())
            ->where('used', false)
            ->update(['used' => true]);
        $this->sendVerificationLink($user);

        return response()->json([
            'message' => 'Si el correo está registrado y pendiente de verificación, se enviará un enlace.',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email:rfc', 'max:254'],
        ]);
        $email = strtolower(trim($data['email']));
        $key = 'auth-password-reset:'.hash('sha256', $email);

        if (RateLimiter::tooManyAttempts($key, 1)) {
            return response()->json([
                'message' => 'Si el correo está registrado, recibirás instrucciones para restablecer la contraseña.',
            ]);
        }
        RateLimiter::hit($key, 60);

        $user = User::where('email', $email)->first();
        if ($user !== null) {
            DB::table('password_resets')
                ->where('email', $email)
                ->where('used', false)
                ->update(['used' => true]);

            $token = bin2hex(random_bytes(32));
            DB::table('password_resets')->insert([
                'email' => $email,
                'token' => hash('sha256', $token),
                'expires_at' => now()->addMinutes(60),
                'used' => false,
                'created_at' => now(),
            ]);
            $user->notify(new PasswordResetLink($token));
        }

        return response()->json([
            'message' => 'Si el correo está registrado, recibirás instrucciones para restablecer la contraseña.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:255'],
            'newPassword' => ['required', 'string', 'max:72'],
        ]);

        $strengthError = $this->passwordStrengthError($data['newPassword']);
        if ($strengthError !== null) {
            return response()->json(['message' => $strengthError], 422);
        }

        $reset = DB::transaction(function () use ($data): bool {
            $tokenHash = hash('sha256', $data['token']);
            $record = DB::table('password_resets')
                ->where(function ($query) use ($tokenHash, $data): void {
                    $query->where('token', $tokenHash)->orWhere('token', $data['token']);
                })
                ->where('used', false)
                ->where('expires_at', '>', now())
                ->lockForUpdate()
                ->first();

            if ($record === null) {
                return false;
            }

            $user = User::where('email', $record->email)->lockForUpdate()->first();
            if ($user === null) {
                return false;
            }

            $user->forceFill(['password' => $data['newPassword']])->save();
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->getKey())->delete();

            DB::table('password_resets')->where('id', $record->id)->update(['used' => true]);
            DB::table('password_resets')
                ->where('email', $record->email)
                ->where('id', '<>', $record->id)
                ->where('used', false)
                ->update(['used' => true]);

            return true;
        });

        if (! $reset) {
            return response()->json([
                'message' => 'El enlace de recuperación es inválido o expiró.',
            ], 400);
        }

        return response()->json([
            'message' => 'Contraseña actualizada. Ya puedes iniciar sesión.',
        ]);
    }

    public function users(): JsonResponse
    {
        return response()->json(
            User::query()
                ->select(['id', 'nombre', 'email', 'rol', 'created_at'])
                ->orderBy('id')
                ->get()
        );
    }

    public function updateUserRole(Request $request, int $id): JsonResponse
    {
        if ((int) $request->user()->getKey() === $id) {
            return response()->json([
                'message' => 'No puedes cambiar tu propio rol.',
            ], 400);
        }

        $data = $request->validate([
            'rol' => ['required', Rule::in(['admin', 'usuario'])],
        ]);

        $user = User::findOrFail($id);
        $user->forceFill(['rol' => $data['rol']])->save();
        $user->tokens()->delete();
        DB::table('sessions')->where('user_id', $user->getKey())->delete();

        return response()->json([
            'message' => 'Rol actualizado correctamente.',
            'user' => $this->userPayload($user->refresh()),
        ]);
    }

    public function deleteUser(Request $request, int $id): JsonResponse
    {
        if ((int) $request->user()->getKey() === $id) {
            return response()->json([
                'message' => 'No puedes eliminar tu propia cuenta de administrador.',
            ], 400);
        }

        $user = User::findOrFail($id);
        DB::transaction(function () use ($user): void {
            $userId = (int) $user->getKey();
            $email = strtolower(trim((string) $user->email));

            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $userId)->delete();
            DB::table('email_verifications')->where('user_id', $userId)->delete();
            DB::table('password_resets')->where('email', $email)->delete();
            DB::table('login_attempts')->where('email', $email)->delete();

            // Biblioteca cifrada
            $folderIds = LibraryFolder::where('user_id', $userId)->pluck('id');
            $notebookIds = LibraryNotebook::whereIn('folder_id', $folderIds)->pluck('id');
            LibraryPage::whereIn('notebook_id', $notebookIds)->delete();
            LibraryNotebook::whereIn('folder_id', $folderIds)->delete();
            LibraryFolder::where('user_id', $userId)->delete();
            LibraryImage::where('user_id', $userId)->get()->each->delete();

            // Finanzas
            $invoiceIds = DB::table('finance_invoices')->where('user_id', $userId)->pluck('id');
            if ($invoiceIds->isNotEmpty()) {
                DB::table('finance_invoice_payments')->whereIn('invoice_id', $invoiceIds)->delete();
                DB::table('finance_invoice_items')->whereIn('invoice_id', $invoiceIds)->delete();
            }
            DB::table('finance_invoice_payments')->where('user_id', $userId)->delete();
            DB::table('finance_invoices')->where('user_id', $userId)->delete();
            DB::table('finance_software_proposals')->where('user_id', $userId)->delete();
            DB::table('finance_services')->where('user_id', $userId)->delete();
            DB::table('finance_clients')->where('user_id', $userId)->delete();
            DB::table('finance_transactions')->where('user_id', $userId)->delete();

            // Itinerario, sitios, chat IA y actividad
            DB::table('itinerary_notifications')->where('user_id', $userId)->delete();
            DB::table('itinerary_tasks')->where('user_id', $userId)->delete();
            DB::table('user_sites')->where('user_id', $userId)->delete();

            $sessionIds = DB::table('chat_sessions')->where('user_id', $userId)->pluck('id');
            if ($sessionIds->isNotEmpty()) {
                DB::table('chat_messages')->whereIn('session_id', $sessionIds)->delete();
            }
            DB::table('chat_sessions')->where('user_id', $userId)->delete();
            DB::table('chat_usage_daily')->where('user_id', $userId)->delete();
            DB::table('dashboard_activity_logs')->where('user_id', $userId)->delete();

            $user->delete();
        });

        return response()->json([
            'message' => 'Usuario eliminado exitosamente.',
        ]);
    }

    private function validLoginUser(Request $request): User|JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email:rfc', 'max:254'],
            'password' => ['required', 'string', 'max:72'],
        ]);
        $email = strtolower(trim($data['email']));
        $key = 'auth-login:'.hash('sha256', $email.'|'.$request->ip());

        if (RateLimiter::tooManyAttempts($key, self::LOGIN_LIMIT)) {
            $seconds = RateLimiter::availableIn($key);

            return response()->json([
                'message' => 'Demasiados intentos fallidos. Inténtalo más tarde.',
                'retry_after' => $seconds,
            ], 429)->header('Retry-After', (string) $seconds);
        }

        $user = User::where('email', $email)->first();
        $passwordMatches = Hash::check($data['password'], (string) ($user?->password ?? self::DUMMY_PASSWORD_HASH));

        if ($user === null || ! $passwordMatches) {
            RateLimiter::hit($key, self::LOGIN_DECAY_SECONDS);

            return response()->json([
                'message' => 'Credenciales inválidas.',
            ], 401);
        }

        if (! $user->verified) {
            return response()->json([
                'message' => 'Tu cuenta aún no está verificada.',
            ], 403);
        }

        RateLimiter::clear($key);

        return $user;
    }

    private function tokenResponse(User $user): array
    {
        $expiresAt = now()->addMinutes((int) config('sanctum.expiration', 720));
        $token = $user->createToken('portalink-api', ['*'], $expiresAt);

        return [
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_in' => max(0, $expiresAt->getTimestamp() - now()->getTimestamp()),
            'expires_at' => $expiresAt->toISOString(),
            'usuario' => $this->userPayload($user),
        ];
    }

    private function rotatePersonalToken(Request $request, User $user): array
    {
        $accessToken = $request->user()?->currentAccessToken();
        if (! $accessToken instanceof PersonalAccessToken) {
            return [];
        }

        $accessToken->delete();

        return $this->tokenResponse($user);
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => (int) $user->getKey(),
            'nombre' => (string) $user->nombre,
            'rol' => (string) $user->rol,
            'email' => (string) $user->email,
            'telefono' => (string) $user->telefono,
        ];
    }

    private function sendVerificationLink(User $user): void
    {
        $token = bin2hex(random_bytes(32));

        DB::table('email_verifications')->insert([
            'user_id' => $user->getKey(),
            'token' => hash('sha256', $token),
            'expires_at' => now()->addHours(24),
            'used' => false,
            'created_at' => now(),
        ]);

        $user->notify(new EmailVerificationLink($token));
    }

    private function passwordStrengthError(string $password): ?string
    {
        if (strlen($password) < 8) {
            return 'La contraseña debe tener al menos 8 caracteres.';
        }

        if (! preg_match('/[A-Z]/', $password)) {
            return 'La contraseña debe contener al menos una letra mayúscula.';
        }

        if (! preg_match('/[0-9]/', $password)) {
            return 'La contraseña debe contener al menos un número.';
        }

        if (! preg_match('/[^a-zA-Z0-9]/', $password)) {
            return 'La contraseña debe contener al menos un carácter especial.';
        }

        return null;
    }
}

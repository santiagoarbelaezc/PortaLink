<?php

namespace Tests\Feature;

use App\Models\LibraryFolder;
use App\Models\LibraryImage;
use App\Models\LibraryNotebook;
use App\Models\LibraryPage;
use App\Models\User;
use App\Notifications\EmailVerificationLink;
use App\Notifications\PasswordResetLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_issues_expiring_sanctum_token_and_logout_revokes_it(): void
    {
        $user = $this->createVerifiedUser();

        $login = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Password1!',
        ])->assertOk()
            ->assertJsonStructure([
                'token',
                'token_type',
                'expires_in',
                'expires_at',
                'usuario' => ['id', 'nombre', 'rol', 'email', 'telefono'],
            ])
            ->assertJsonPath('token_type', 'Bearer');

        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/auth/verify')
            ->assertOk()
            ->assertJsonPath('valid', true)
            ->assertJsonPath('usuario.id', $user->id);

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJsonPath('ok', true);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => explode('|', $token, 2)[0],
        ]);
        Auth::forgetGuards();

        $this->withToken($token)
            ->getJson('/api/auth/verify')
            ->assertUnauthorized();
    }

    public function test_invalid_password_is_generic_and_rate_limited(): void
    {
        $user = $this->createVerifiedUser();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/login', [
                'email' => $user->email,
                'password' => 'Incorrect1!',
            ])->assertUnauthorized()
                ->assertJsonPath('message', 'Credenciales inválidas.');
        }

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Incorrect1!',
        ])->assertStatus(429)
            ->assertJsonStructure(['message', 'retry_after']);
    }

    public function test_token_expires_and_is_not_accepted_after_its_expiration(): void
    {
        $user = $this->createVerifiedUser();
        $token = $user->createToken('expired-test', ['*'], now()->subSecond())->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/auth/verify')
            ->assertUnauthorized();
    }

    public function test_stateful_session_is_rejected_after_its_absolute_expiration(): void
    {
        config(['sanctum.stateful' => ['localhost:4201']]);
        $user = $this->createVerifiedUser();

        $this->withHeader('Origin', 'http://localhost:4201')
            ->actingAs($user)
            ->withSession([
                'auth_absolute_expires_at' => now()->subSecond()->getTimestamp(),
            ])
            ->getJson('/api/auth/verify')
            ->assertUnauthorized()
            ->assertJsonPath('valid', false);
    }

    public function test_registration_consumes_captcha_and_verification_is_one_time(): void
    {
        Notification::fake();
        Cache::put('auth-captcha:one-time-captcha', Hash::make('abc23'), now()->addMinutes(5));

        $this->postJson('/api/auth/register', [
            'nombre' => 'Estudiante',
            'email' => 'estudiante@example.test',
            'password' => 'Password1!',
            'telefono' => '+57 3001234567',
            'captchaId' => 'one-time-captcha',
            'captchaCode' => 'ABC23',
        ])->assertCreated()
            ->assertJsonPath('requireVerification', true);

        $user = User::where('email', 'estudiante@example.test')->firstOrFail();
        $this->assertFalse($user->verified);

        Notification::assertSentTo($user, EmailVerificationLink::class, function (EmailVerificationLink $notification) use ($user): bool {
            $storedHash = DB::table('email_verifications')
                ->where('user_id', $user->id)
                ->value('token');

            return hash_equals((string) $storedHash, hash('sha256', $notification->token));
        });

        $verification = Notification::sent($user, EmailVerificationLink::class)->first();
        $this->getJson('/api/auth/verify-email?token='.$verification->token)
            ->assertOk()
            ->assertJsonPath('verified', true);

        $this->assertTrue($user->fresh()->verified);

        $this->getJson('/api/auth/verify-email?token='.$verification->token)
            ->assertOk()
            ->assertJsonPath('alreadyVerified', true);
    }

    public function test_password_reset_token_is_hashed_single_use_and_revokes_sessions(): void
    {
        Notification::fake();
        $user = $this->createVerifiedUser();
        $activeToken = $user->createToken('reset-revocation-test')->plainTextToken;

        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJsonStructure(['message']);

        Notification::assertSentTo($user, PasswordResetLink::class, function (PasswordResetLink $notification) use ($user): bool {
            $storedHash = DB::table('password_resets')
                ->where('email', $user->email)
                ->value('token');

            return hash_equals((string) $storedHash, hash('sha256', $notification->token));
        });

        $reset = Notification::sent($user, PasswordResetLink::class)->first();
        $this->postJson('/api/auth/reset-password', [
            'token' => $reset->token,
            'newPassword' => 'NewPassword2!',
        ])->assertOk()
            ->assertJsonPath('message', 'Contraseña actualizada. Ya puedes iniciar sesión.');

        $this->assertTrue(Hash::check('NewPassword2!', $user->fresh()->password));
        $this->withToken($activeToken)->getJson('/api/auth/verify')->assertUnauthorized();

        $this->postJson('/api/auth/reset-password', [
            'token' => $reset->token,
            'newPassword' => 'NewPassword2!',
        ])->assertStatus(400);
    }

    public function test_admin_routes_are_role_gated_and_never_return_passwords(): void
    {
        $user = $this->createVerifiedUser();
        $token = $user->createToken('regular-user')->plainTextToken;

        $this->withToken($token)->getJson('/api/auth/users')->assertForbidden();
        Auth::forgetGuards();

        $admin = $this->createVerifiedUser([
            'email' => 'admin@example.test',
            'rol' => 'admin',
        ]);
        $adminToken = $admin->createToken('admin-user')->plainTextToken;

        $this->withToken($adminToken)
            ->getJson('/api/auth/users')
            ->assertOk()
            ->assertJsonMissingPath('0.password');
    }

    public function test_admin_account_deletion_also_removes_private_library_data(): void
    {
        Storage::fake('local');
        $user = $this->createVerifiedUser(['email' => 'library-owner@example.test']);
        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Biblioteca',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'user_id' => $user->id,
            'title' => 'Privado',
            'order_index' => 0,
        ]);
        $page = LibraryPage::create([
            'notebook_id' => $notebook->id,
            'title' => 'Apunte',
            'content' => 'Contenido cifrado preexistente',
        ]);
        $imageId = (string) Str::uuid();
        $imagePath = 'library/'.$user->id.'/'.$imageId.'.enc';
        Storage::disk('local')->put($imagePath, 'ciphertext');
        LibraryImage::create([
            'id' => $imageId,
            'user_id' => $user->id,
            'path' => $imagePath,
            'mime_type' => 'image/png',
            'width' => 1,
            'height' => 1,
            'size' => 10,
            'created_at' => now(),
        ]);
        $admin = $this->createVerifiedUser([
            'email' => 'cleanup-admin@example.test',
            'rol' => 'admin',
        ]);
        $adminToken = $admin->createToken('library-cleanup-admin')->plainTextToken;

        $this->withToken($adminToken)
            ->deleteJson('/api/auth/users/'.$user->id)
            ->assertOk();

        $this->assertDatabaseMissing('usuarios', ['id' => $user->id]);
        $this->assertDatabaseMissing('notebook_folders', ['id' => $folder->id]);
        $this->assertDatabaseMissing('notebook_modules', ['id' => $notebook->id]);
        $this->assertDatabaseMissing('notebook_pages', ['id' => $page->id]);
        $this->assertDatabaseMissing('library_images', ['id' => $imageId]);
        Storage::disk('local')->assertMissing($imagePath);
    }

    private function createVerifiedUser(array $attributes = []): User
    {
        return User::factory()->create(array_merge([
            'password' => 'Password1!',
            'verified' => true,
        ], $attributes));
    }
}

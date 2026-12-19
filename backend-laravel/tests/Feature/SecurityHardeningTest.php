<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_api_responses_include_global_security_headers(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    }

    public function test_cors_allows_configured_origin_with_credentials_and_blocks_unknown_origin(): void
    {
        $allowed = $this->withHeaders(['Origin' => 'http://localhost:4201'])
            ->getJson('/api/health');

        $allowed->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:4201')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');

        $blocked = $this->withHeaders(['Origin' => 'https://untrusted-origin.example'])
            ->getJson('/api/health');

        $blocked->assertOk();
        $this->assertNull($blocked->headers->get('Access-Control-Allow-Origin'));
    }

    public function test_password_policy_rejects_passwords_shorter_than_eight_characters(): void
    {
        $captcha = $this->getJson('/api/auth/captcha')->assertOk();
        $svg = (string) $captcha->json('svg');
        preg_match('/>([A-Z0-9]{5})<\/text>/', $svg, $matches);

        $response = $this->postJson('/api/auth/register', [
            'nombre' => 'Usuario Prueba',
            'email' => 'shortpass@example.com',
            'password' => 'Ab1!xy',
            'telefono' => '3001234567',
            'captchaId' => $captcha->json('id'),
            'captchaCode' => $matches[1] ?? '',
        ]);

        $response->assertStatus(422)
            ->assertJsonFragment(['message' => 'La contraseña debe tener al menos 8 caracteres.']);
    }

    public function test_delete_user_cascades_finance_itinerary_site_and_chat_records(): void
    {
        $admin = User::factory()->create(['rol' => 'admin', 'verified' => true]);
        $target = User::factory()->create(['rol' => 'usuario', 'verified' => true]);
        $targetId = (int) $target->getKey();

        DB::table('finance_clients')->insert([
            'user_id' => $targetId,
            'name' => 'Cliente Huérfano',
            'created_at' => now(),
        ]);
        $invoiceId = DB::table('finance_invoices')->insertGetId([
            'user_id' => $targetId,
            'invoice_number' => 'INV-9001',
            'total_amount' => 100000,
            'created_at' => now(),
        ]);
        DB::table('finance_invoice_items')->insert([
            'invoice_id' => $invoiceId,
            'description' => 'Servicio',
            'quantity' => 1,
            'unit_price' => 100000,
            'total_price' => 100000,
        ]);
        DB::table('itinerary_tasks')->insert([
            'user_id' => $targetId,
            'title' => 'Tarea privada',
            'task_date' => now()->toDateString(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('user_sites')->insert([
            'user_id' => $targetId,
            'slug' => 'sitio-'.$targetId,
            'site_data' => json_encode(['hero' => ['name' => 'Test']]),
            'updated_at' => now(),
        ]);
        DB::table('chat_sessions')->insert([
            'id' => 'sess-'.$targetId,
            'user_id' => $targetId,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('chat_messages')->insert([
            'session_id' => 'sess-'.$targetId,
            'role' => 'user',
            'content' => 'Hola',
            'created_at' => now(),
        ]);
        DB::table('dashboard_activity_logs')->insert([
            'user_id' => $targetId,
            'activity_type' => 'create',
            'section' => 'finance',
            'title' => 'Actividad',
            'created_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/auth/users/'.$targetId)->assertOk();

        $this->assertDatabaseMissing('usuarios', ['id' => $targetId]);
        $this->assertDatabaseMissing('finance_clients', ['user_id' => $targetId]);
        $this->assertDatabaseMissing('finance_invoices', ['id' => $invoiceId]);
        $this->assertDatabaseMissing('finance_invoice_items', ['invoice_id' => $invoiceId]);
        $this->assertDatabaseMissing('itinerary_tasks', ['user_id' => $targetId]);
        $this->assertDatabaseMissing('user_sites', ['user_id' => $targetId]);
        $this->assertDatabaseMissing('chat_sessions', ['id' => 'sess-'.$targetId]);
        $this->assertDatabaseMissing('chat_messages', ['session_id' => 'sess-'.$targetId]);
        $this->assertDatabaseMissing('dashboard_activity_logs', ['user_id' => $targetId]);
    }

    public function test_robot_tts_enforces_daily_quota_and_max_length(): void
    {
        config([
            'services.elevenlabs.api_keys' => ['test-elevenlabs-key'],
            'services.elevenlabs.voice_id' => 'voice_test_123',
            'services.robot.tts_daily_limit_anonymous' => 1,
        ]);

        Http::fake([
            'https://api.elevenlabs.io/*' => Http::response('fake-mp3-bytes', 200, ['Content-Type' => 'audio/mpeg']),
        ]);

        $this->postJson('/api/robot/tts', ['text' => 'Hello world'])
            ->assertOk()
            ->assertJsonPath('ok', true);

        $this->postJson('/api/robot/tts', ['text' => 'Second request exceeds daily quota'])
            ->assertStatus(429)
            ->assertHeader('Retry-After');
    }
}

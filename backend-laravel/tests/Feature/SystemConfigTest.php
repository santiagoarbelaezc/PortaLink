<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SystemConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_system_settings_require_an_administrator_for_both_contracts(): void
    {
        $this->getJson('/api/config')->assertUnauthorized();
        $this->getJson('/api/config/settings')->assertUnauthorized();

        $user = User::factory()->create(['rol' => 'usuario']);
        $token = $user->createToken('config-user')->plainTextToken;
        $this->withToken($token)->getJson('/api/config')->assertForbidden();
        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/config', ['currency' => 'USD'])->assertForbidden();

        Auth::forgetGuards();
        $admin = User::factory()->create(['rol' => 'administrador']);
        $adminToken = $admin->createToken('config-admin')->plainTextToken;
        $this->withToken($adminToken)->getJson('/api/config')
            ->assertOk()
            ->assertExactJson([
                'currency' => 'COP',
                'language' => 'es',
                'timeFormat' => '12h',
                'emailReminders' => false,
                'feedbackLoop' => false,
                'overdueAlerts' => true,
                'chatbotName' => 'Rotbot',
                'assistantPersonality' => 'formal',
                'maintenanceMode' => false,
            ]);

        Auth::forgetGuards();
        $this->withToken($adminToken)->getJson('/api/config/settings')
            ->assertOk()
            ->assertJsonPath('settings.currency', 'COP')
            ->assertJsonPath('settings.rotbot_active', 'true');
    }

    public function test_admin_can_update_flat_and_legacy_settings_without_changing_other_values(): void
    {
        $admin = User::factory()->create(['rol' => 'admin']);
        $token = $admin->createToken('config-update-admin')->plainTextToken;

        $this->withToken($token)->putJson('/api/config', [
            'currency' => 'USD',
            'emailReminders' => true,
        ])->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('settings.currency', 'USD')
            ->assertJsonPath('settings.emailReminders', true)
            ->assertJsonPath('settings.language', 'es');

        $this->withToken($token)->putJson('/api/config/settings', [
            'settings' => [
                'language' => 'en',
                'maintenanceMode' => true,
                'rotbot_active' => true,
            ],
        ])->assertOk()
            ->assertExactJson(['message' => 'Configuraciones actualizadas']);

        $this->withToken($token)->getJson('/api/config')
            ->assertOk()
            ->assertJsonPath('currency', 'USD')
            ->assertJsonPath('language', 'en')
            ->assertJsonPath('emailReminders', true)
            ->assertJsonPath('maintenanceMode', true);
        $this->assertDatabaseHas('system_settings', ['key' => 'currency', 'value' => '"USD"']);
        $this->assertDatabaseMissing('system_settings', ['key' => 'rotbot_active']);
    }

    public function test_unknown_keys_read_only_values_and_invalid_values_are_rejected_atomically(): void
    {
        $admin = User::factory()->create(['rol' => 'admin']);
        $token = $admin->createToken('config-invalid-admin')->plainTextToken;

        $this->withToken($token)->putJson('/api/config', [
            'currency' => 'USD',
            'maintenanceMode' => true,
            'role' => 'admin',
        ])->assertUnprocessable();
        $this->assertDatabaseMissing('system_settings', ['key' => 'currency']);
        $this->assertDatabaseMissing('system_settings', ['key' => 'maintenanceMode']);

        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/config/settings', [
            'settings' => ['rotbot_active' => false],
        ])->assertUnprocessable();
        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/config', [
            'language' => 'xx',
            'maintenanceMode' => 'enabled',
        ])->assertUnprocessable();
        $this->assertSame(0, DB::table('system_settings')->count());
    }

    public function test_legacy_rows_are_projected_through_allowlist_and_corrupt_values_use_logged_defaults(): void
    {
        DB::table('system_settings')->insert([
            ['key' => 'currency', 'value' => 'EUR', 'updated_at' => now()],
            ['key' => 'maintenanceMode', 'value' => 'true', 'updated_at' => now()],
            ['key' => 'provider_api_key', 'value' => 'must-not-be-exposed', 'updated_at' => now()],
            ['key' => 'language', 'value' => '"invalid"', 'updated_at' => now()],
        ]);
        $admin = User::factory()->create(['rol' => 'admin']);
        $token = $admin->createToken('config-legacy-admin')->plainTextToken;

        $this->withToken($token)->getJson('/api/config')
            ->assertOk()
            ->assertJsonPath('currency', 'EUR')
            ->assertJsonPath('maintenanceMode', true)
            ->assertJsonPath('language', 'es')
            ->assertJsonMissingPath('provider_api_key')
            ->assertJsonMissingPath('rotbot_active');
    }
}

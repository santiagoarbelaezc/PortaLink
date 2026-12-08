<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Integrations\AudioTranscriber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CommandCenterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.groq.api_keys' => ['test-command-center-key'],
            'services.groq.chat_model' => 'llama-3.3-70b-versatile',
            'services.gemini.api_keys' => [],
        ]);
        Http::fake([
            'api.groq.com/*' => Http::response([
                'model' => 'llama-3.3-70b-versatile',
                'choices' => [[
                    'message' => [
                        'content' => json_encode([
                            'summary' => 'Resumen del usuario',
                            'analysis' => 'La consulta se procesó.',
                            'metrics' => [],
                            'items' => [],
                            'targetTab' => 'finances',
                            'actionText' => 'Ver finanzas',
                        ], JSON_UNESCAPED_UNICODE),
                    ],
                ]],
            ]),
        ]);
    }

    public function test_assistant_receives_only_owner_aggregates_and_activities_are_isolated(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('command-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('command-other')->plainTextToken;
        $ownerClientId = DB::table('finance_clients')->insertGetId([
            'user_id' => $owner->id,
            'name' => 'PRIVATE_OWNER_CLIENT_123',
            'email' => 'owner-private@example.test',
            'created_at' => now(),
        ]);
        DB::table('finance_clients')->insert([
            'user_id' => $otherUser->id,
            'name' => 'PRIVATE_OTHER_CLIENT_456',
            'created_at' => now(),
        ]);
        DB::table('finance_invoices')->insert([
            'user_id' => $owner->id,
            'client_id' => $ownerClientId,
            'invoice_number' => 'PRIVATE_INVOICE_NUMBER',
            'status' => 'ENVIADA',
            'total_amount' => 120,
            'created_at' => now(),
        ]);
        DB::table('notebook_folders')->insert([
            'user_id' => $owner->id,
            'name' => 'PRIVATE_LIBRARY_NAME',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->withToken($ownerToken)->postJson('/api/command-center/query', [
            'query' => 'Resume mis finanzas',
        ])->assertOk()
            ->assertJsonPath('data.targetTab', 'finances');

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'api.groq.com')
            && ! str_contains(
                json_encode($request->data()['messages'], JSON_UNESCAPED_UNICODE),
                'PRIVATE_OWNER_CLIENT_123'
            ) && ! str_contains(
                json_encode($request->data()['messages'], JSON_UNESCAPED_UNICODE),
                'owner-private@example.test'
            ) && ! str_contains(
                json_encode($request->data()['messages'], JSON_UNESCAPED_UNICODE),
                'PRIVATE_LIBRARY_NAME'
            ) && ! str_contains(
                json_encode($request->data()['messages'], JSON_UNESCAPED_UNICODE),
                'PRIVATE_OTHER_CLIENT_456'
            ));
        $this->assertDatabaseHas('dashboard_activity_logs', [
            'user_id' => $owner->id,
            'activity_type' => 'ai_query',
        ]);

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/command-center/recent-activities')
            ->assertOk()
            ->assertJsonPath('activities', []);
        $this->withToken($otherToken)->getJson('/api/command-center/suggestions')
            ->assertOk()
            ->assertJsonPath('suggestions.0', 'Dame un resumen de mis finanzas');
    }

    public function test_command_center_requires_sanctum_and_redacts_activity_details(): void
    {
        $this->getJson('/api/command-center/radar')->assertUnauthorized();
        $user = User::factory()->create();
        $token = $user->createToken('command-activity')->plainTextToken;

        $this->withToken($token)->postJson('/api/command-center/activity', [
            'section' => 'library',
            'title' => 'Visitó biblioteca',
            'details' => ['token' => 'Authorization: Bearer abcdefghijklmnop'],
            'suggested_prompt' => 'Abrir apuntes',
        ])->assertOk()
            ->assertJsonPath('ok', true);
        $this->assertDatabaseHas('dashboard_activity_logs', [
            'user_id' => $user->id,
            'details' => json_encode(['token' => 'Authorization: Bearer [SECRET_REDACTED]']),
        ]);
        $this->withToken($token)->getJson('/api/command-center/radar')
            ->assertOk()
            ->assertJsonStructure(['healthScore', 'healthStatus', 'insights', 'recentAccesses']);
    }

    public function test_audio_query_transcribes_processes_and_does_not_persist_the_transcript(): void
    {
        $this->mock(AudioTranscriber::class)
            ->shouldReceive('transcribe')
            ->once()
            ->with(base64_encode('test recording'), 'audio/webm')
            ->andReturn('Resume mis finanzas privadas');

        $user = User::factory()->create();
        $token = $user->createToken('command-audio')->plainTextToken;
        $this->withToken($token)->postJson('/api/command-center/query-audio', [
            'audio' => base64_encode('test recording'),
            'mimeType' => 'audio/webm',
        ])->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('transcript', 'Resume mis finanzas privadas')
            ->assertJsonPath('intent', 'query')
            ->assertJsonPath('targetTab', 'finances');

        $activity = DB::table('dashboard_activity_logs')
            ->where('user_id', $user->id)
            ->where('activity_type', 'voice_query')
            ->first();
        $this->assertNotNull($activity);
        $this->assertSame('Procesó una consulta de voz', $activity->title);
        $this->assertStringNotContainsString('finanzas privadas', json_encode($activity));
    }
}

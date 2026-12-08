<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class IntegrationMediaTest extends TestCase
{
    use RefreshDatabase;

    public function test_cloudinary_public_upload_requires_an_administrator_and_returns_safe_metadata(): void
    {
        config([
            'services.cloudinary.cloud_name' => 'test-cloud',
            'services.cloudinary.api_key' => 'test-api-key',
            'services.cloudinary.api_secret' => 'test-api-secret',
            'services.cloudinary.public_folder' => 'portalink_public',
        ]);
        Http::fake([
            'api.cloudinary.com/*' => Http::response([
                'secure_url' => 'https://res.cloudinary.com/test-cloud/image/upload/public.png',
                'public_id' => 'portalink_public/public',
                'width' => 80,
                'height' => 60,
                'format' => 'png',
                'bytes' => 1024,
            ]),
        ]);

        $user = User::factory()->create(['rol' => 'usuario']);
        $userToken = $user->createToken('public-image-user')->plainTextToken;
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $this->withToken($userToken)
            ->post('/api/integrations/public-images', ['image' => UploadedFile::fake()->createWithContent('cover.png', $png)], [
                'Accept' => 'application/json',
            ])
            ->assertForbidden();

        Auth::forgetGuards();
        $admin = User::factory()->create(['rol' => 'admin']);
        $adminToken = $admin->createToken('public-image-admin')->plainTextToken;
        $this->withToken($adminToken)
            ->post('/api/integrations/public-images', ['image' => UploadedFile::fake()->createWithContent('cover.png', $png)], [
                'Accept' => 'application/json',
            ])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.secure_url', 'https://res.cloudinary.com/test-cloud/image/upload/public.png')
            ->assertJsonPath('data.public_id', 'portalink_public/public');

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'api.cloudinary.com'));
        Http::assertNotSent(fn ($request): bool => str_contains(json_encode($request->data()), 'test-api-secret'));
    }

    public function test_library_image_upload_does_not_send_private_assets_to_cloudinary(): void
    {
        Http::fake();
        config(['library.vault_key' => 'library-test-key-with-sufficient-length-123456']);
        $user = User::factory()->create();
        $token = $user->createToken('private-library-image')->plainTextToken;
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        $this->withToken($token)
            ->post('/api/library/upload-image', ['file' => UploadedFile::fake()->createWithContent('note.png', $png)], [
                'Accept' => 'application/json',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Imagen almacenada de forma privada y cifrada');

        Http::assertNothingSent();
    }

    public function test_tts_and_transcription_use_configured_providers_and_validate_inputs(): void
    {
        config([
            'services.elevenlabs.api_keys' => ['eleven-test-key'],
            'services.elevenlabs.voice_id' => 'voice-test',
            'services.groq.api_keys' => ['groq-transcription-test-key'],
            'services.gemini.api_keys' => [],
        ]);
        Http::fake([
            'api.elevenlabs.io/*' => Http::response('mp3 bytes', 200, ['Content-Type' => 'audio/mpeg']),
            'api.groq.com/openai/v1/audio/transcriptions' => Http::response(['text' => 'Transcripción privada']),
        ]);

        $this->postJson('/api/robot/tts', [
            'text' => 'Mi clave es password=private-value',
            'lang' => 'es',
        ])->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('audio', 'data:audio/mpeg;base64,'.base64_encode('mp3 bytes'));

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'api.elevenlabs.io')
            && $request->hasHeader('xi-api-key', 'eleven-test-key')
            && ! str_contains(json_encode($request->data()), 'private-value'));

        $this->postJson('/api/robot/transcribe', [
            'audio' => base64_encode('audio bytes'),
            'mimeType' => 'audio/webm',
        ])->assertOk()
            ->assertJsonPath('transcript', 'Transcripción privada');

        $this->postJson('/api/robot/transcribe', [
            'audio' => base64_encode('audio bytes'),
            'mimeType' => 'image/png',
        ])->assertUnprocessable();
        $this->postJson('/api/robot/tts', ['text' => 'Texto', 'voice_id' => 'invalid voice id'])
            ->assertUnprocessable();
    }

    public function test_provider_failures_are_reported_without_exposing_provider_details(): void
    {
        config([
            'services.elevenlabs.api_keys' => [],
            'services.groq.api_keys' => [],
            'services.gemini.api_keys' => [],
        ]);

        $this->postJson('/api/robot/tts', ['text' => 'Hola'])
            ->assertServiceUnavailable()
            ->assertJsonPath('ok', false)
            ->assertJsonMissingPath('provider');
        $this->postJson('/api/robot/transcribe', [
            'audio' => base64_encode('audio bytes'),
            'mimeType' => 'audio/webm',
        ])->assertServiceUnavailable()
            ->assertJsonPath('ok', false);
    }

    public function test_transcription_falls_back_from_groq_to_gemini(): void
    {
        config([
            'services.groq.api_keys' => ['groq-transcription-test-key'],
            'services.gemini.api_keys' => ['gemini-transcription-test-key'],
            'services.gemini.model' => 'gemini-test',
        ]);
        Http::fake([
            'api.groq.com/*' => Http::response(['error' => ['message' => 'provider error']], 503),
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => '"Transcripción de respaldo"']]],
                ]],
            ]),
        ]);

        $this->postJson('/api/robot/transcribe', [
            'audio' => base64_encode('audio bytes'),
            'mimeType' => 'audio/webm',
        ])->assertOk()
            ->assertJsonPath('transcript', 'Transcripción de respaldo');

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'generativelanguage.googleapis.com')
        && $request->hasHeader('X-goog-api-key', 'gemini-transcription-test-key'));
    }
}

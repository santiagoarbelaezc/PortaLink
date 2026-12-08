<?php

namespace App\Services\Integrations;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class SpeechSynthesizer
{
    public function synthesize(string $text, ?string $voiceId = null, string $languageCode = 'en'): string
    {
        $keys = config('services.elevenlabs.api_keys', []);
        $voiceId = $voiceId ?: config('services.elevenlabs.voice_id');
        if ($keys === [] || ! is_string($voiceId) || ! preg_match('/^[A-Za-z0-9_-]{1,64}$/', $voiceId)) {
            throw new RuntimeException('El servicio de voz no está configurado.');
        }

        foreach ($keys as $key) {
            try {
                $response = Http::timeout(20)
                    ->withHeaders([
                        'xi-api-key' => $key,
                        'Accept' => 'audio/mpeg',
                    ])
                    ->post('https://api.elevenlabs.io/v1/text-to-speech/'.rawurlencode($voiceId), [
                        'text' => $text,
                        'model_id' => config('services.elevenlabs.model', 'eleven_turbo_v2_5'),
                        'language_code' => $languageCode,
                        'voice_settings' => [
                            'stability' => 0.5,
                            'similarity_boost' => 0.85,
                            'style' => 0.0,
                            'use_speaker_boost' => true,
                        ],
                    ]);
            } catch (ConnectionException) {
                continue;
            }

            if ($response->successful()
                && str_starts_with((string) $response->header('Content-Type'), 'audio/')
                && $response->body() !== ''
                && strlen($response->body()) <= 8_000_000) {
                return 'data:audio/mpeg;base64,'.base64_encode($response->body());
            }
        }

        throw new RuntimeException('No se pudo generar audio con el proveedor configurado.');
    }
}

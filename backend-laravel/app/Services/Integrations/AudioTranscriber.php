<?php

namespace App\Services\Integrations;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;

class AudioTranscriber
{
    private const MAX_AUDIO_BYTES = 5_000_000;

    private const MIME_EXTENSIONS = [
        'audio/aac' => 'aac',
        'audio/m4a' => 'm4a',
        'audio/mp4' => 'm4a',
        'audio/mpeg' => 'mp3',
        'audio/ogg' => 'ogg',
        'audio/wav' => 'wav',
        'audio/webm' => 'webm',
        'audio/x-m4a' => 'm4a',
    ];

    public function transcribe(string $audio, string $mimeType): string
    {
        [$binary, $mimeType] = $this->decodeAudio($audio, $mimeType);
        $extension = self::MIME_EXTENSIONS[$mimeType];

        foreach (array_unique(config('services.groq.api_keys', [])) as $key) {
            if (! is_string($key) || $key === '') {
                continue;
            }

            try {
                $response = Http::timeout(25)
                    ->withToken($key)
                    ->attach('file', $binary, 'recording.'.$extension, ['Content-Type' => $mimeType])
                    ->post('https://api.groq.com/openai/v1/audio/transcriptions', [
                        'model' => 'whisper-large-v3-turbo',
                        'response_format' => 'json',
                        'temperature' => 0,
                        'prompt' => 'Transcribe verbatim what the user said. Do not translate.',
                    ]);
            } catch (ConnectionException) {
                continue;
            }

            $transcript = $response->json('text');
            if ($response->successful() && is_string($transcript) && trim($transcript) !== '') {
                return trim($transcript);
            }
        }

        $encodedAudio = base64_encode($binary);
        foreach (array_unique(config('services.gemini.api_keys', [])) as $key) {
            if (! is_string($key) || $key === '') {
                continue;
            }

            $model = config('services.gemini.model', 'gemini-2.5-flash');
            try {
                $response = Http::timeout(25)
                    ->withHeaders(['X-goog-api-key' => $key])
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                        'contents' => [[
                            'role' => 'user',
                            'parts' => [
                                ['text' => 'Transcribe verbatim what the user said. Return only the transcript without quotes.'],
                                ['inline_data' => ['mime_type' => $mimeType, 'data' => $encodedAudio]],
                            ],
                        ]],
                        'generationConfig' => ['temperature' => 0.1, 'maxOutputTokens' => 300],
                    ]);
            } catch (ConnectionException) {
                continue;
            }
            $transcript = $response->json('candidates.0.content.parts.0.text');
            if ($response->successful() && is_string($transcript) && trim($transcript) !== '') {
                return trim($transcript, " \t\n\r\0\x0B\"'`");
            }
        }

        throw new RuntimeException('No se pudo transcribir el audio con los proveedores configurados.');
    }

    private function decodeAudio(string $audio, string $mimeType): array
    {
        if (preg_match('/^data:([^;,]+);base64,(.*)$/s', $audio, $matches)) {
            if ($mimeType !== '' && strtolower($mimeType) !== strtolower($matches[1])) {
                throw new InvalidArgumentException('El tipo MIME no coincide con los datos del audio.');
            }
            $mimeType = strtolower($matches[1]);
            $audio = $matches[2];
        }

        $mimeType = $mimeType !== '' ? $mimeType : 'audio/webm';
        $mimeType = strtolower(trim(explode(';', $mimeType)[0]));
        if (! isset(self::MIME_EXTENSIONS[$mimeType])) {
            throw new InvalidArgumentException('El formato de audio no está permitido.');
        }
        if (in_array($mimeType, ['audio/m4a', 'audio/x-m4a'], true)) {
            $mimeType = 'audio/mp4';
        }
        if ($audio === '' || strlen($audio) > 7_000_000) {
            throw new InvalidArgumentException('El audio está vacío o supera el tamaño permitido.');
        }

        $binary = base64_decode($audio, true);
        if (! is_string($binary) || $binary === '' || strlen($binary) > self::MAX_AUDIO_BYTES) {
            throw new InvalidArgumentException('El audio está vacío o supera el tamaño permitido.');
        }

        return [$binary, $mimeType];
    }
}

<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class AiGateway
{
    public function complete(array $messages, array $options = []): array
    {
        $groqKeys = config('services.groq.api_keys', []);
        $groqModels = array_values(array_unique(array_filter([
            $options['model'] ?? null,
            config('services.groq.chat_model'),
            'openai/gpt-oss-120b',
            'llama-3.1-8b-instant',
        ], static fn (mixed $model): bool => is_string($model) && $model !== '')));

        foreach ($groqKeys as $key) {
            foreach ($groqModels as $model) {
                try {
                    $response = Http::withToken($key)
                        ->acceptJson()
                        ->timeout(15)
                        ->post('https://api.groq.com/openai/v1/chat/completions', [
                            'model' => $model,
                            'messages' => $messages,
                            'temperature' => (float) ($options['temperature'] ?? config('services.groq.temperature', 0.6)),
                            'max_completion_tokens' => min(4096, max(1, (int) ($options['max_tokens'] ?? config('services.groq.max_tokens', 4096)))),
                        ]);
                } catch (ConnectionException) {
                    Log::warning('Groq AI request failed to connect.', ['model' => $model]);

                    continue;
                }

                $content = $response->json('choices.0.message.content');
                if ($response->successful() && is_string($content) && trim($content) !== '') {
                    return [
                        'content' => trim($content),
                        'provider' => 'groq',
                        'model' => $response->json('model', $model),
                        'tokens' => (int) $response->json('usage.total_tokens', 0),
                    ];
                }

                Log::warning('Groq AI request returned no usable completion.', [
                    'model' => $model,
                    'status' => $response->status(),
                ]);
            }
        }

        $geminiKeys = config('services.gemini.api_keys', []);
        foreach ($geminiKeys as $key) {
            $payload = [
                'contents' => $this->geminiContents($messages),
                'generationConfig' => [
                    'temperature' => (float) ($options['temperature'] ?? config('services.groq.temperature', 0.6)),
                    'maxOutputTokens' => min(4096, max(1, (int) ($options['max_tokens'] ?? config('services.groq.max_tokens', 4096)))),
                ],
            ];
            $systemInstruction = $this->geminiSystemInstruction($messages);
            if ($systemInstruction !== null) {
                $payload['systemInstruction'] = $systemInstruction;
            }
            try {
                $response = Http::withHeaders(['X-goog-api-key' => $key])
                    ->acceptJson()
                    ->timeout(15)
                    ->post('https://generativelanguage.googleapis.com/v1beta/models/'.config('services.gemini.model').':generateContent', $payload);
            } catch (ConnectionException) {
                Log::warning('Gemini AI request failed to connect.');

                continue;
            }

            $content = $response->json('candidates.0.content.parts.0.text');
            if ($response->successful() && is_string($content) && trim($content) !== '') {
                return [
                    'content' => trim($content),
                    'provider' => 'gemini',
                    'model' => config('services.gemini.model'),
                    'tokens' => (int) $response->json('usageMetadata.totalTokenCount', 0),
                ];
            }

            Log::warning('Gemini AI request returned no usable completion.', ['status' => $response->status()]);
        }

        throw new RuntimeException('Los proveedores de inteligencia artificial no están disponibles.');
    }

    private function geminiSystemInstruction(array $messages): ?array
    {
        foreach ($messages as $message) {
            if (($message['role'] ?? null) === 'system') {
                return ['parts' => [['text' => $message['content']]]];
            }
        }

        return null;
    }

    private function geminiContents(array $messages): array
    {
        $contents = [];
        foreach ($messages as $message) {
            if (! in_array($message['role'] ?? null, ['user', 'assistant'], true)) {
                continue;
            }

            $contents[] = [
                'role' => $message['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $message['content']]],
            ];
        }

        return $contents;
    }
}

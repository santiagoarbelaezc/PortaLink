<?php

namespace App\Services\Ai;

use App\Services\Library\SecretRedactor;

class AiContentSanitizer
{
    public function __construct(private readonly SecretRedactor $redactor) {}

    public function redact(?string $text): string
    {
        return $this->redactor->redact($text ?? '');
    }

    public function whiteboard(?string $text, int $maxLength = 15000): string
    {
        if ($text === null || trim($text) === '') {
            return '';
        }

        $clean = preg_replace(
            '/data:[a-zA-Z0-9\/+\-.]+;base64,[A-Za-z0-9\/+=\r\n]+/',
            '[ARCHIVO_MULTIMEDIA_OMITIDO]',
            trim($text)
        ) ?? trim($text);
        $clean = $this->redactor->redact($clean);
        $clean = str_replace(['"""', '</WHITEBOARD_DATA>', '<WHITEBOARD_DATA>'], ["'''", '[END_TAG]', '[START_TAG]'], $clean);

        if (mb_strlen($clean) > $maxLength) {
            $clean = mb_substr($clean, 0, $maxLength)."\n... [Contenido de pizarra truncado por seguridad]";
        }

        return $clean;
    }

    public function history(mixed $history, int $limit = 10, int $maxMessageLength = 1500): array
    {
        if (! is_array($history)) {
            return [];
        }

        $safe = [];
        foreach (array_slice($history, -$limit) as $message) {
            if (! is_array($message) || ! is_string($message['content'] ?? null)) {
                continue;
            }
            $content = trim($this->redact(mb_substr($message['content'], 0, $maxMessageLength)));
            if ($content === '') {
                continue;
            }
            $safe[] = [
                'role' => ($message['role'] ?? null) === 'user' ? 'user' : 'assistant',
                'content' => $content,
            ];
        }

        return $safe;
    }
}

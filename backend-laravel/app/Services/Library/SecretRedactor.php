<?php

namespace App\Services\Library;

class SecretRedactor
{
    public function redact(string $text): string
    {
        $redacted = preg_replace(
            '/-----BEGIN [A-Z0-9\s]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9\s]*PRIVATE KEY-----/i',
            '[PRIVATE_KEY_REDACTED]',
            $text
        ) ?? $text;

        $pattern = '/\b([A-Z0-9_]*(?:PASS|PASSWORD|PWD|SECRET|KEY|TOKEN|AUTH|CREDENTIAL|PRIVATE|HASH|SALT|DSN|CLOUDINARY_URL|DATABASE_URL|SMTP_PASS|CONTRASENA|CLAVE)[A-Z0-9_]*)\s*([:=])\s*("[^"\r\n]*"|\'[^\'\r\n]*\'|[^\s#"\'\r\n,;]+)/iu';
        $redacted = preg_replace_callback($pattern, static function (array $match): string {
            if (stripos($match[1], 'AUTHORIZATION') !== false) {
                return $match[0];
            }
            $value = strtolower(trim($match[3], "\"'"));
            if ($value === '' || in_array($value, ['null', 'true', 'false', 'none', 'primary', 'foreign', 'unique', 'index'], true)) {
                return $match[0];
            }

            return $match[1].$match[2].'[SECRET_REDACTED]';
        }, $redacted) ?? $redacted;

        $redacted = preg_replace(
            '/\b(Authorization\s*:\s*Bearer|xi-api-key\s*:|X-goog-api-key\s*:|sshpass\s+-p)\s+([^\s"\'\r\n]+)/i',
            '$1 [SECRET_REDACTED]',
            $redacted
        ) ?? $redacted;
        $redacted = preg_replace(
            '/((?:mysql|pgsql|postgres|postgresql|mongodb(?:\+srv)?|redis|rediss|amqp|ftp|sftp|cloudinary):\/\/[^:\s\/]+:)([^@\s\/]+)(@)/i',
            '$1[SECRET_REDACTED]$3',
            $redacted
        ) ?? $redacted;
        $redacted = preg_replace(
            '/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{16,}\b/',
            '[JWT_TOKEN_REDACTED]',
            $redacted
        ) ?? $redacted;

        return preg_replace(
            '/\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|(?:sk|rk)_live_[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{15,})\b/',
            '[API_KEY_REDACTED]',
            $redacted
        ) ?? $redacted;
    }
}

<?php

namespace Tests\Unit;

use App\Services\Library\SecretRedactor;
use Tests\TestCase;

class SecretRedactorTest extends TestCase
{
    public function test_authorization_header_redacts_the_bearer_token_without_leaking_it(): void
    {
        $token = 'abcdefghijklmnop123456789';
        $redacted = (new SecretRedactor)->redact('Authorization: Bearer '.$token);

        self::assertSame('Authorization: Bearer [SECRET_REDACTED]', $redacted);
        self::assertStringNotContainsString($token, $redacted);
    }

    public function test_secret_assignment_and_provider_key_patterns_are_redacted(): void
    {
        $redacted = (new SecretRedactor)->redact(
            'GROQ_API_KEY=gsk_abcdefghijklmnopqrstuvwxyz123456'
        );

        self::assertSame('GROQ_API_KEY=[SECRET_REDACTED]', $redacted);
    }
}

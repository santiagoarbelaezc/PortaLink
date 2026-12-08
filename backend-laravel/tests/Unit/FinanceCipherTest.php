<?php

namespace Tests\Unit;

use App\Services\Finance\FinanceCipher;
use App\Services\Library\VaultCipher;
use Tests\TestCase;

class FinanceCipherTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'finance.vault_key' => str_repeat('finance-test-key-', 3),
            'library.vault_key' => str_repeat('library-test-key-', 3),
            'library.legacy_vault_key' => null,
        ]);
    }

    public function test_financial_values_round_trip_and_reject_tampering(): void
    {
        $cipher = new FinanceCipher(new VaultCipher);
        $encrypted = $cipher->encrypt('Tax identifier 123');

        $this->assertStringStartsWith('FINv1:', $encrypted);
        $this->assertSame('Tax identifier 123', $cipher->decrypt($encrypted));
        $this->expectException(\RuntimeException::class);
        $cipher->decrypt(substr($encrypted, 0, -2).'AA');
    }

    public function test_legacy_library_ciphertext_remains_readable(): void
    {
        $legacyCipher = new VaultCipher;
        $financeCipher = new FinanceCipher($legacyCipher);
        $encrypted = $legacyCipher->encrypt('Legacy encrypted financial note');

        $this->assertSame('Legacy encrypted financial note', $financeCipher->decrypt($encrypted));
    }
}

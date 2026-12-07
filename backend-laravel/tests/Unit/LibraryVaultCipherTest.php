<?php

namespace Tests\Unit;

use App\Services\Library\VaultCipher;
use RuntimeException;
use Tests\TestCase;

class LibraryVaultCipherTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['library.vault_key' => 'unit-test-library-vault-key-1234567890']);
        config(['library.legacy_vault_key' => null]);
    }

    public function test_authenticated_cipher_round_trips_and_rejects_tampering(): void
    {
        $cipher = new VaultCipher;
        $encrypted = $cipher->encrypt('secret library content');

        self::assertStringStartsWith('ENCv1:', $encrypted);
        self::assertSame('secret library content', $cipher->decrypt($encrypted));
        self::assertSame('secret library content', $cipher->decrypt('secret library content'));
        $prefixedPlaintext = $cipher->encrypt('ENCv1:untrusted user content');
        self::assertNotSame('ENCv1:untrusted user content', $prefixedPlaintext);
        self::assertSame('ENCv1:untrusted user content', $cipher->decrypt($prefixedPlaintext));

        $parts = explode(':', $encrypted);
        $parts[3] = substr($parts[3], 0, -4).'AAAA';
        $this->expectException(RuntimeException::class);
        $cipher->decrypt(implode(':', $parts));
    }

    public function test_legacy_vault_key_can_decrypt_existing_ciphertext_without_becoming_the_write_key(): void
    {
        $oldKey = 'previous-library-vault-secret-key-123456';
        $cipher = new VaultCipher;
        config(['library.vault_key' => $oldKey]);
        $legacyCiphertext = $cipher->encrypt('legacy encrypted note');

        config(['library.vault_key' => 'new-library-vault-secret-key-123456']);
        config(['library.legacy_vault_key' => $oldKey]);

        self::assertSame('legacy encrypted note', $cipher->decrypt($legacyCiphertext));
        $newCiphertext = $cipher->encrypt('new key content');

        config(['library.vault_key' => $oldKey]);
        config(['library.legacy_vault_key' => null]);
        $this->expectException(RuntimeException::class);
        $cipher->decrypt($newCiphertext);
    }

    public function test_encryption_fails_closed_when_no_dedicated_key_is_configured(): void
    {
        config(['library.vault_key' => null]);
        $this->expectException(RuntimeException::class);
        (new VaultCipher)->encrypt('sensitive content');
    }
}

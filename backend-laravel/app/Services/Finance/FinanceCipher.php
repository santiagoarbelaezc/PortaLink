<?php

namespace App\Services\Finance;

use App\Services\Library\VaultCipher;
use RuntimeException;

class FinanceCipher
{
    private const PREFIX = 'FINv1:';

    private const INFO = 'portalink-finance-vault-aes256gcm-v1';

    private const SALT = 'portalink-finance-salt-2026';

    public function __construct(private readonly VaultCipher $legacyCipher) {}

    public function encrypt(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $key = $this->deriveKey($this->requiredKey());
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt(trim($value), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16);

        if ($ciphertext === false || strlen($tag) !== 16) {
            throw new RuntimeException('No se pudo cifrar la información financiera.');
        }

        return self::PREFIX.implode(':', [
            base64_encode($iv),
            base64_encode($tag),
            base64_encode($ciphertext),
        ]);
    }

    public function decrypt(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        if (str_starts_with($value, 'ENCv1:')) {
            return $this->legacyCipher->decrypt($value);
        }

        if (! str_starts_with($value, self::PREFIX)) {
            return $value;
        }

        $parts = explode(':', substr($value, strlen(self::PREFIX)), 3);
        if (count($parts) !== 3) {
            throw new RuntimeException('El contenido financiero cifrado tiene un formato inválido.');
        }

        [$iv, $tag, $ciphertext] = array_map(
            static fn (string $part): string|false => base64_decode($part, true),
            $parts
        );
        if ($iv === false || $tag === false || $ciphertext === false || strlen($iv) !== 12 || strlen($tag) !== 16) {
            throw new RuntimeException('Los metadatos de cifrado financiero están dañados.');
        }

        $plaintext = openssl_decrypt(
            $ciphertext,
            'aes-256-gcm',
            $this->deriveKey($this->requiredKey()),
            OPENSSL_RAW_DATA,
            $iv,
            $tag
        );
        if ($plaintext === false) {
            throw new RuntimeException('No fue posible autenticar el contenido financiero cifrado.');
        }

        return $plaintext;
    }

    private function requiredKey(): string
    {
        $key = config('finance.vault_key');
        if (! is_string($key) || strlen(trim($key)) < 32) {
            throw new RuntimeException('FINANCE_VAULT_KEY debe contener al menos 32 caracteres aleatorios.');
        }

        return trim($key);
    }

    private function deriveKey(string $secret): string
    {
        return hash_hkdf('sha256', $secret, 32, self::INFO, self::SALT);
    }
}

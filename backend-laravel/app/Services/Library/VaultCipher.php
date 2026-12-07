<?php

namespace App\Services\Library;

use RuntimeException;

class VaultCipher
{
    private const PREFIX = 'ENCv1:';

    private const INFO = 'portalink-library-vault-aes256gcm-v1';

    private const SALT = 'portalink-vault-salt-2026';

    public function isEncrypted(?string $value): bool
    {
        return is_string($value) && str_starts_with($value, self::PREFIX);
    }

    public function encrypt(?string $plaintext): string
    {
        if ($plaintext === null || $plaintext === '') {
            return '';
        }

        $key = $this->deriveKey($this->requiredKey('library.vault_key'));
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16);

        if ($ciphertext === false || strlen($tag) !== 16) {
            throw new RuntimeException('No se pudo cifrar el contenido de la biblioteca.');
        }

        return self::PREFIX.implode(':', [
            base64_encode($iv),
            base64_encode($tag),
            base64_encode($ciphertext),
        ]);
    }

    public function decrypt(?string $stored): string
    {
        if ($stored === null || $stored === '') {
            return '';
        }

        if (! $this->isEncrypted($stored)) {
            return $stored;
        }

        $parts = explode(':', substr($stored, strlen(self::PREFIX)), 3);
        if (count($parts) !== 3) {
            throw new RuntimeException('El contenido cifrado de la biblioteca tiene un formato inválido.');
        }

        [$iv, $tag, $ciphertext] = array_map(
            static fn (string $part): string|false => base64_decode($part, true),
            $parts
        );

        if ($iv === false || $tag === false || $ciphertext === false || strlen($iv) !== 12 || strlen($tag) !== 16) {
            throw new RuntimeException('Los metadatos cifrados de la biblioteca están dañados.');
        }

        $keys = array_filter([
            config('library.vault_key'),
            config('library.legacy_vault_key'),
        ], static fn (mixed $key): bool => is_string($key) && trim($key) !== '');

        if ($keys === []) {
            throw new RuntimeException('No está configurada la clave de cifrado de la biblioteca.');
        }

        foreach (array_unique($keys) as $secret) {
            $plaintext = openssl_decrypt(
                $ciphertext,
                'aes-256-gcm',
                $this->deriveKey(trim($secret)),
                OPENSSL_RAW_DATA,
                $iv,
                $tag
            );

            if ($plaintext !== false) {
                return $plaintext;
            }
        }

        throw new RuntimeException('No fue posible autenticar el contenido cifrado de la biblioteca.');
    }

    private function requiredKey(string $configKey): string
    {
        $key = config($configKey);
        if (! is_string($key) || strlen(trim($key)) < 32) {
            throw new RuntimeException('LIBRARY_VAULT_KEY debe contener al menos 32 caracteres aleatorios.');
        }

        return trim($key);
    }

    private function deriveKey(string $secret): string
    {
        return hash_hkdf('sha256', $secret, 32, self::INFO, self::SALT);
    }
}

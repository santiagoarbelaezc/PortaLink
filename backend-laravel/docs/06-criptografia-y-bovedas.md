# 06. Criptografía en Reposo, Bóvedas y Redacción de Secretos

## 1. Arquitectura de Doble Bóveda Independiente

PortaLink separa criptográficamente los datos de estudio (Biblioteca) y los datos financieros (Finanzas) en **dos bóvedas con claves independientes**, derivación HKDF-SHA256 y cifrado autenticado **AES-256-GCM**:

| Parámetro | `VaultCipher` (Biblioteca) | `FinanceCipher` (Finanzas) |
|---|---|---|
| Clase | `App\Services\Library\VaultCipher` | `App\Services\Finance\FinanceCipher` |
| Prefijo de carga | `ENCv1:` | `FINv1:` |
| Algoritmo | `aes-256-gcm` (IV 12 bytes, Tag 16 bytes) | `aes-256-gcm` (IV 12 bytes, Tag 16 bytes) |
| Derivación de clave | `hash_hkdf('sha256', key, 32, info, salt)` | `hash_hkdf('sha256', key, 32, info, salt)` |
| `INFO` HKDF | `portalink-library-vault-aes256gcm-v1` | `portalink-finance-vault-aes256gcm-v1` |
| `SALT` HKDF | `portalink-vault-salt-2026` | `portalink-finance-salt-2026` |
| Variable `.env` | `LIBRARY_VAULT_KEY` (>= 32 chars) | `FINANCE_VAULT_KEY` (>= 32 chars) |
| Compatibilidad legada | `LIBRARY_VAULT_LEGACY_KEY` (rotación `ENCv1:`) | Delega descifrado `ENCv1:` a `VaultCipher` |

## 2. Formato de Almacenamiento Cifrado

Cada valor cifrado se serializa en formato verificable e identificable por versión:

```text
<PREFIX><base64(iv_12_bytes)>:<base64(gcm_tag_16_bytes)>:<base64(ciphertext)>
```

Ejemplo lógico:
- Biblioteca: `ENCv1:<iv>:<tag>:<ciphertext>`
- Finanzas: `FINv1:<iv>:<tag>:<ciphertext>`

### Propiedades de Seguridad
- **Fail-closed**: si la clave no existe o mide menos de 32 caracteres, se lanza `RuntimeException` y nunca se guarda texto plano.
- **Autenticación de integridad**: cualquier alteración del IV, el tag GCM o el texto cifrado hace fallar `openssl_decrypt` y lanza excepción.
- **Migración transparente de datos legados**:
  - En Biblioteca, las notas legadas en texto plano se cifran progresivamente al leerlas bajo el propietario; los registros con `user_id` nulo jamás se exponen ni reclaman automáticamente.
  - En Finanzas, si un campo legacy trae prefijo `ENCv1:` (heredado de `backend-php`), `FinanceCipher::decrypt()` delega automáticamente a `VaultCipher::decrypt()`.

## 3. Flujo de Cifrado y Descifrado

```mermaid
flowchart LR
    Plain["Texto Plano / Binario"] --> CheckKey{"Clave >= 32 chars?"}
    CheckKey -- No --> Fail["RuntimeException (Fail-Closed)"]
    CheckKey -- Sí --> HKDF["HKDF-SHA256\n(32 bytes key)"]
    HKDF --> GCM["AES-256-GCM\nIV aleatorio 12B + Tag 16B"]
    GCM --> Store["Prefijo ENCv1: o FINv1:\nBase64(IV):Base64(Tag):Base64(Cipher)"]
```

## 4. Almacenamiento de Imágenes Privadas

- Las imágenes subidas desde apuntes (`POST /api/library/upload-image`) **ya no se suben a Cloudinary público**.
- Se cifran con `VaultCipher`, se guardan en el disco privado `storage/app/private/library/` y se indexan con UUID en la tabla `library_images`.
- El modelo `LibraryImage` registra un hook `static::deleting()` que elimina automáticamente el archivo físico cifrado del disco al borrar el registro.

## 5. Redacción de Secretos (`SecretRedactor`)

`App\Services\Library\SecretRedactor` limpia cualquier texto antes de enviarlo a proveedores externos de IA (Groq / Gemini):

- Bloques PEM de claves privadas (`-----BEGIN ... PRIVATE KEY-----`) → `[PRIVATE_KEY_REDACTED]`
- Variables o asignaciones sensibles (`PASS`, `PASSWORD`, `SECRET`, `KEY`, `TOKEN`, `SMTP_PASS`, `DATABASE_URL`, `CLOUDINARY_URL`, `CONTRASENA`, `CLAVE`, etc.) → `[SECRET_REDACTED]`
- Cabeceras y comandos (`Authorization: Bearer`, `xi-api-key`, `X-goog-api-key`, `sshpass -p`) → `[SECRET_REDACTED]`
- Credenciales embebidas en URIs (`mysql://user:pass@`, `postgresql://`, `redis://`, `mongodb://`, `sftp://`, `cloudinary://`) → `[SECRET_REDACTED]`
- Tokens JWT (`eyJ...`) → `[JWT_TOKEN_REDACTED]`
- Claves API conocidas (`sk-`, `gsk_`, `AIza`, `ghp_`, `github_pat_`, `glpat-`, `xoxb-`) → `[API_KEY_REDACTED]`

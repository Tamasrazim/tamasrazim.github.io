# RELAY OS Credential Vault

Status: native Telegram secret storage is implemented. No frontend command reads or writes secrets yet.

## Backend

The Rust adapter uses `keyring 4.2.0` with the native v1 credential-store interface:

| Operating system | Store |
| --- | --- |
| Windows | Windows Credential Manager |
| macOS | Keychain Services |
| Linux / Unix desktop | Secret Service |

No plaintext file fallback exists. If the platform store is unavailable or locked, the operation returns an error and the caller must stop; it must not silently write the secret to app data.

## Namespaces

All entries use the RELAY application service namespace `com.tamasrazim.relay`.

| Purpose | Entry namespace |
| --- | --- |
| App API hash | `telegram:application:api-hash` |
| TDLib database key | `telegram:account:<relay-account-id>:database-encryption-key` |
| Telegram 2FA password | `telegram:account:<relay-account-id>:two-step-verification-password` |

The API hash is application-scoped. TDLib database keys and 2FA secrets are account-scoped and cannot collide across RELAY account IDs.

## API

Implementation: `desktop/src-tauri/src/telegram/credentials.rs`

- `TelegramCredentialKey::application_api_hash()`
- `TelegramCredentialKey::account(account_id, purpose)`
- `store_telegram_secret(key, bytes)`
- `get_telegram_secret(key)`
- `delete_telegram_secret(key)`

The credential module uses a fixed set of purposes rather than accepting caller-supplied arbitrary key names. Account IDs are limited to 1–48 ASCII letters, digits, hyphens, and underscores.

Retrieved bytes are returned in `Zeroizing<Vec<u8>>` so the native caller's buffer is cleared when dropped. Secrets are never serialized, returned to a React webview, included in command output, or logged.

Payloads must be non-empty and no larger than 4096 bytes. This conservative cap is intended for keys and tokens, not files or attachments.

## Test policy

Unit tests cover deterministic namespaces, account separation, invalid account IDs, application-vs-account purpose rules, and pre-vault payload validation.

Tests do not access the user's live Windows Credential Manager or macOS/Linux keychain. The manual native smoke test must use a disposable test secret and verify that it can be stored, retrieved, deleted, and then no longer retrieved.

## Not implemented

- UI authorization flows and credential entry.
- Credential migration from any older store.
- Account deletion orchestration across vault, database, and provider sessions.
- Secret rotation and provider revocation workflows.

Do not add a Tauri command that returns an API hash, 2FA password, database key, token, or arbitrary secret bytes to the frontend.

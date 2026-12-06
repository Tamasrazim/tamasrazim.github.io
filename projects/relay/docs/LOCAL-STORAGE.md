# RELAY Local Storage Plan

Status: non-secret bubble preferences are implemented in the app config directory. A native OS credential-vault abstraction is implemented for Telegram secrets; account, conversation, message, cache, and TDLib database persistence remain future milestones.

## Storage categories

| Data | Planned location | Secret? | Notes |
| --- | --- | --- | --- |
| UI and bubble preferences | App config directory / `preferences.json` | No | Current schema version 1 |
| Account index and provider metadata | Local SQLite | No, but private | No provider tokens or full message bodies in the index |
| Conversation and message cache | SQLite + attachment files | Private user data | Account-scoped IDs and cursor state |
| Provider access / refresh tokens | OS credential vault | Yes | Never store in SQLite as plain text |
| Telegram API hash | OS credential vault | Yes | Application-scoped; API ID is non-secret configuration |
| Telegram 2FA password | OS credential vault | Yes | Account-scoped; only loaded by the native adapter when required |
| TDLib database key | OS credential vault | Yes | Separate key per RELAY Telegram account |
| TDLib local database | Account-specific app data directory | Encrypted by TDLib | Keep directories and keys isolated |
| Attachment downloads | App data directory | May be sensitive | Validate file names, MIME types, and file size |

## Proposed directory structure

```text
<app-data>/
├── relay.sqlite
├── profiles/
│   ├── telegram/<relay-account-id>/
│   │   └── tdlib/
│   ├── meta/<relay-account-id>/
│   └── slack/<relay-account-id>/
├── attachments/
│   └── <relay-account-id>/
└── logs/
```

The config directory and data directory are intentionally separate. Preferences should be easy to back up and migrate; provider databases and attachment caches can grow much larger.

## SQLite rules

When the first real adapter is ready to persist data:
- use migrations with explicit schema versions;
- use WAL only if the packaging and backup strategy accounts for its `-wal` and `-shm` files;
- index by RELAY account ID, provider ID, conversation ID, and provider cursors;
- avoid storing full raw provider payloads unless a feature requires them;
- store all timestamps in UTC and preserve provider sequence/cursor values;
- implement idempotent update application so reconnects do not duplicate messages;
- test interrupted writes, process restarts, migrations, and database recovery.

SQLite is not a credential vault. Encrypting a SQLite database does not replace OS-backed key storage.

## Credential lifecycle

1. Provider authorization completes in the native layer.
2. Native layer validates the transaction and authenticated provider identity.
3. Secret is stored through the OS credential vault API. The Telegram implementation uses the Windows Credential Manager, macOS Keychain, or Linux Secret Service through the `keyring` crate.
4. RELAY stores only a vault reference/key identifier in the local account record.
5. Provider adapter retrieves the secret only when needed into zeroizing native memory.
6. Disconnect revokes access where the provider supports revocation and removes local secrets after confirmation.

Never log credentials, authorization codes, HTTP authorization headers, TDLib keys, or raw webhook secrets.

## Data deletion

A future account removal flow must clearly distinguish:
- disconnect provider access;
- delete local cached messages;
- delete downloaded attachments;
- delete provider-specific database/session data;
- delete local identity and profile metadata.

The UI must tell the user what will be removed before confirming. Provider-side message deletion is separate and must not be implied by deleting RELAY's local cache.

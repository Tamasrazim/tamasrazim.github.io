# RELAY Platform Data Model

Status: shared TypeScript contract implemented; persistence and provider mapping are not implemented yet.

## Identity rules

RELAY IDs are generated locally and remain stable if the provider changes its external representation. Provider IDs are stored separately and always scoped to the owning RELAY account.

- Account: `account.id` is a RELAY ID; `account.externalId` is the provider account ID.
- Conversation: `conversation.id` is a RELAY ID; `conversation.externalId` is a provider conversation ID; every conversation belongs to one `accountId`.
- Message: `message.id` is a RELAY ID; `message.externalId` is a provider message ID; every message belongs to one account and one conversation.

Never merge two conversations because their provider-side external IDs happen to match across different accounts.

## Account profile

An account profile contains the user-visible account identity and connection state. It does not contain OAuth tokens, session cookies, TDLib keys, provider credentials, or raw authorization payloads.

Connection states:
- `disconnected` — no active provider session.
- `authorizing` — provider authorization started but not verified.
- `connected` — the adapter authenticated the identity and persisted secrets through the native security boundary.
- `needs-attention` — reauthorization or permission action is required.

## Conversation model

A conversation records the visible title, kind, account ownership, unread count, latest preview, and optional pinned/muted state. Provider-only metadata stays adapter-owned unless a real feature requires it.

Kinds:
- `direct`
- `group`
- `channel`

A conversation preview is plain text. Provider-provided HTML is never trusted or rendered as markup.

## Message model

A message uses a normalized direction and delivery state while preserving provider message identity. Attachments are descriptors; they do not imply the file is already downloaded.

Delivery states:
- `pending`
- `sent`
- `delivered`
- `read`
- `failed`

Attachment download states:
- `remote`
- `downloading`
- `local`
- `failed`

A provider URL may be temporary. Resolve it through the adapter/native layer and persist local files only after validating the content type, name, and size.

## Pagination and synchronization

Adapters return pages with `items`, an optional opaque `nextCursor`, and `hasMore`. RELAY must not infer a provider cursor from timestamps.

Inbound updates need idempotency by account + provider conversation ID + provider message ID. Synchronization should resume from provider cursor/sequence state where available and reconcile missed events after reconnect.

## Capability-aware UI

The adapter exposes capability declarations at platform level and account level. The account-level result can only narrow the platform-level result. The UI must:
- hide unsupported actions;
- distinguish missing permission from unsupported operation;
- avoid showing a send composer for an account without send capability;
- retain provider-specific state when a common model cannot represent it faithfully.

## Implementation map

- TypeScript interfaces: `desktop/src/platforms.ts`
- Platform catalogue: `desktop/src/platforms.ts`
- Registry contract tests: `desktop/src/platforms.test.ts`
- Native secret boundary: planned under `desktop/src-tauri`
- Local SQLite schema and migrations: planned after the first provider adapter proves the required query patterns.

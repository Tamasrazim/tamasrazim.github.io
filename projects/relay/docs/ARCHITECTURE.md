# RELAY Architecture

Status: living design document. The implementation is deliberately staged; sections marked **planned** are not shipped features.

## Product boundary

RELAY is a local desktop shell that brings supported messaging integrations into one user interface. It does not become a new messaging network and it does not proxy users' conversations through a RELAY cloud service.

The shell owns:
- native desktop windows and floating chat heads;
- shared interaction, unread, and notification presentation;
- account-profile indexing and local preferences;
- adapter discovery and capability negotiation.

Each provider adapter owns:
- authentication and refresh lifecycle;
- provider-specific IDs and payload conversion;
- pagination, rate limits, retries, and delivery state;
- provider capability declarations;
- provider-specific compliance and permission constraints.

A normalized model is a display contract, not an attempt to erase provider semantics. Provider-specific metadata must remain available to features that need it.

## Process layout

```text
┌──────────────────────────────────────────────────────────────┐
│ RELAY Desktop                                                │
│                                                              │
│  React UI ── typed domain models ── adapter registry         │
│      │                         │                             │
│      │ Tauri IPC               │ adapter boundary            │
│      ▼                         ▼                             │
│  Rust native core         Provider runtimes                   │
│      │                    ├─ Telegram / TDLib                 │
│      │                    ├─ Meta messaging APIs              │
│      │                    ├─ Slack Web API                    │
│      │                    └─ other supported providers        │
│      │                                                       │
│  Native window manager ── OS credential vault ── local DB     │
└──────────────────────────────────────────────────────────────┘
```

Provider runtimes may eventually be separate native modules or sidecar processes. Do not choose the final packaging model until TDLib and the other provider SDK requirements have been measured on Windows.

## Frontend domains

| Domain | Responsibility |
| --- | --- |
| Inbox | Search, filter, sort, group, and display normalized conversations |
| Conversation | Render messages, attachments, delivery state, and provider-specific actions |
| Platforms | Explain supported services, readiness, requested permissions, and setup |
| Accounts | Multiple accounts per service, connection health, and disconnect |
| Bubble surfaces | Small native windows linked to an account/conversation |
| Preferences | Bubble behavior, theme, notifications, startup, storage, and privacy |

The browser preview is a UI development aid. It must clearly identify sample data and must never simulate successful provider authentication.

## Shared domain contract

Every account is identified by both a RELAY account ID and a provider ID. Never use a provider's account ID as a globally unique RELAY ID.

Every conversation belongs to exactly one account. That is important for multi-account installations and for provider-specific message actions.

Messages should preserve:
- provider message ID and provider conversation ID;
- normalized sender and timestamp;
- direction and delivery state;
- attachment descriptors;
- edit/delete/reaction capability;
- raw provider metadata only where necessary, stored safely and never rendered as HTML.

The current TypeScript contract is in `desktop/src/platforms.ts`. Keep it small until real adapters demonstrate which fields are actually needed.

## Adapter lifecycle

1. Adapter is registered with a stable platform ID and capability descriptor.
2. User chooses Connect.
3. Native layer creates a short-lived authorization transaction and CSRF/state value.
4. Browser or provider SDK completes authorization.
5. Native layer validates state and exchanges the code where required.
6. Tokens or session keys are stored through an OS-backed secret vault.
7. Adapter verifies the account identity and emits an account-connected event.
8. Synchronization starts only after the account is verified.
9. Disconnect revokes provider access where supported and removes local secrets and caches according to the user's choice.

No adapter may claim `connected` before step 7.

## Native window model

The dashboard and each chat head are independent native windows. Bubble windows must:
- use stable, sanitized labels;
- have no OS title bar or taskbar entry where supported;
- be transparent, always-on-top, and fixed-size;
- start without stealing focus;
- expose only the minimum IPC and window permissions;
- have a tested fallback for platforms with different window-manager behavior.

Coordinates are physical pixels for geometry and monitor work areas. Convert to logical pixels only at window-builder boundaries that require logical values. Multi-monitor origins can be negative. Never assume the primary monitor begins at (0, 0).

Current implementation milestone:
- Rust calculates initial bubble snap geometry.
- Dynamic Tauri bubble-window creation and lifecycle are being implemented.
- Native edge-docking polish, collision handling, and auto-tuck remain future work.

## Event model

Events should be versioned and account-scoped:
- `relay://account/connected`
- `relay://account/disconnected`
- `relay://conversation/updated`
- `relay://message/received`
- `relay://message/delivery-updated`
- `relay://bubble/open-requested`
- `relay://bubble/closed`

Events should carry IDs and state transitions, not full credentials or unnecessary message bodies. Prefer querying state through typed commands after receiving a notification event.

## Storage boundaries

Planned local storage layout:

```text
app-data/
├── relay.sqlite
├── profiles/
│   ├── telegram/<relay-account-id>/
│   ├── meta/<relay-account-id>/
│   └── slack/<relay-account-id>/
└── logs/
```

The SQLite database holds non-secret metadata and indexes. Provider tokens, refresh tokens, TDLib encryption keys, and session secrets belong in the OS credential store or an encrypted provider-specific store whose key is held by the OS credential store.

Do not place credentials in Zustand persistence, browser localStorage, URLs, logs, crash reports, or the Git repository.

## Error handling

Errors crossing IPC must be structured and safe to display:
- stable error code;
- human-readable message;
- retryable flag;
- provider and account IDs when applicable;
- no tokens, authorization codes, private message contents, or raw headers.

Provider throttling, expired authorization, transient network failure, revoked consent, and unsupported capability are distinct states. Do not collapse them into a generic disconnected state.

## Testing strategy

- Pure Rust unit tests for geometry and layout.
- TypeScript unit tests for adapter registry, capability mapping, and normalized models.
- Adapter contract tests with local fake provider responses.
- Native Windows tests for transparency, z-order, dragging, focus, DPI, and monitor work areas.
- Manual provider test accounts for OAuth and messaging flows.
- Security tests for invalid IPC labels, redirect-state mismatch, secret redaction, and disconnect cleanup.

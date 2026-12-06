# Platform Adapter Contract

Status: design contract. The current TypeScript interface is a foundation and will evolve when the first real provider is implemented.

## Adapter responsibilities

An adapter owns one provider integration. It is not responsible for drawing bubbles, storing global UI preferences, or deciding the layout of the unified inbox.

Each adapter must own:
- provider authorization and account identity verification;
- provider client lifecycle and reconnection;
- provider rate limits and retry policy;
- translation between provider payloads and RELAY domain models;
- feature/capability declarations;
- provider-specific error mapping and disconnect behavior.

## Stable identity

Every installed account gets a RELAY-generated account ID. Provider account IDs are stored as external identifiers within the account record and are never used as global primary keys.

Every conversation is scoped to exactly one RELAY account. That prevents conversations from two accounts on the same service from colliding.

A normalized conversation key is:

```text
<relay-account-id>/<provider-conversation-id>
```

A normalized message key is:

```text
<relay-account-id>/<provider-conversation-id>/<provider-message-id>
```

## Capability model

Capabilities are per adapter and may be further narrowed per connected account. At minimum:

| Capability | Meaning |
| --- | --- |
| `listConversations` | List chats or channels visible to the authorized account |
| `receiveMessages` | Receive updates or fetch message history |
| `sendMessages` | Send supported message types |
| `attachments` | Download and/or send supported attachments |
| `reactions` | Read or send reactions |
| `editMessages` | Edit messages where provider and message type allow it |
| `voiceCalls` | Expose supported call controls |
| `personalAccounts` | Provider API genuinely supports personal-account authorization |

A broad provider-level capability does not override a more restrictive account-level grant.

## Authorization lifecycle

1. Adapter creates a short-lived transaction.
2. UI receives only the authorization URL and opaque transaction ID.
3. User completes provider authorization in a system browser or approved provider UI.
4. Native layer validates returned state and exchanges the temporary code.
5. Adapter verifies the authenticated identity.
6. Native credential storage persists the secret.
7. Adapter emits account-connected state.
8. Synchronization starts.

No token should be returned to React. The UI receives an account summary with provider ID, RELAY account ID, display name, and connection state.

## Error contract

Map provider errors to stable RELAY error classes:
- `authorization_required`
- `authorization_expired`
- `permission_missing`
- `rate_limited`
- `network_unavailable`
- `provider_unavailable`
- `unsupported_operation`
- `account_restricted`
- `invalid_payload`

Provider-specific error codes may be preserved as non-secret metadata. Never forward raw HTTP authorization headers or unredacted provider error bodies to the UI.

## Synchronization contract

- Prefer provider cursors and update sequence IDs over time-only pagination.
- Persist last successful synchronization cursors per account.
- Handle duplicate inbound messages idempotently.
- Do not assume delivery order across independent conversations.
- Reconcile gaps after reconnect.
- Treat read state, delivery state, and sender action support as provider-specific.
- Use exponential backoff with jitter for retryable errors and obey provider retry headers.

## Test contract

Every adapter needs:
- adapter registration and descriptor tests;
- OAuth/authorization state validation tests;
- fake-response mapping tests;
- duplicate update/idempotency tests;
- rate-limit and retry tests;
- disconnect and secret-clear tests;
- feature-capability tests that verify unsupported actions are hidden.

The first provider should establish the contract without forcing other providers to emulate unsupported behavior.

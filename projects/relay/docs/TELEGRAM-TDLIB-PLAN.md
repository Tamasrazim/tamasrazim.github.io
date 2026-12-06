# Telegram Adapter Plan — TDLib

Status: implementation foundation and packaging plan, checked 2026-12-06. No TDLib binary is bundled and no Telegram account is connected.

## Why TDLib

Telegram describes TDLib as its cross-platform library for building custom Telegram clients. It handles networking, local storage, encryption, data consistency, and ordered updates. The JSON interface exposes a C ABI and can be called from Rust through a small, isolated FFI layer.

The implementation uses TDLib's newer client-ID JSON interface:
- `td_create_client_id` creates an opaque client ID for each account.
- `td_send` sends a JSON request for a specific client ID.
- `td_receive` receives updates and responses for all clients in the process.

Do not build on the older `td_json_client_create/send/receive/destroy` family: the current TDLib interface documentation identifies it as the old JSON interface slated for removal in TDLib 2.0.0. The modern interface uses one process-wide receive loop; received objects identify their originating client through `@client_id`. Use `@extra` to correlate requests and responses. Only one thread may call `td_receive` at a time, and each returned C string must be copied before the next receive call. The runtime wrapper enforces a single mutable receiver and returns owned JSON values.

References:
- https://core.telegram.org/tdlib/
- https://core.telegram.org/tdlib/docs/
- https://core.telegram.org/tdlib/docs/td__json__client_8h.html
- https://core.telegram.org/tdlib/getting-started

## Telegram client requirements

RELAY must follow Telegram's third-party client terms before enabling a production connection:

- Register and use RELAY's own `api_id` and `api_hash`; never reuse another application's credentials.
- Clearly disclose in the app that the Telegram integration uses Telegram's API and belongs to the Telegram ecosystem.
- Keep the product name **RELAY**. Do not put the word “Telegram” in the application title and do not use Telegram's official logo as RELAY branding.
- Preserve expected basic client behavior. Do not mark messages read without the user's knowledge, falsify last-seen/online state, suppress typing status, or interfere with self-destructing content.
- If RELAY exposes Telegram channel content, implement support for official sponsored messages and do not interfere with their display.
- Do not use Telegram-derived data to train, fine-tune, or develop AI/ML models.
- Do not make provider calls or user actions without informed user consent.

The UI may use a simple generic “T” platform marker. It must not resemble or reuse Telegram's official brand mark.

Primary terms:
- https://core.telegram.org/api/terms
- https://core.telegram.org/api/obtaining_api_id

## Proposed integration boundary

Keep TDLib and its FFI outside the shared Tauri command module:

```text
src-tauri/src/
├── telegram/
│   ├── mod.rs                 # adapter module boundary
│   ├── authorization.rs       # typed authorization-state mapping
│   └── tdjson/
│       ├── mod.rs             # safe JSON client wrapper
│       └── ffi.rs             # the only module containing unsafe C ABI calls
├── commands/
│   └── telegram.rs            # validated Tauri command boundary
└── main.rs
```

The shared application core should depend on a safe Rust trait, not on TDLib JSON structures or C pointers. This keeps the unified inbox independent from provider implementation details and makes mock-adapter tests possible.

## Account isolation

Each RELAY Telegram account gets:
- a RELAY-generated account ID;
- its own TDLib client ID within the shared process runtime;
- a separate local database directory;
- a separate TDLib database encryption key;
- independent authorization, update sequence, retry, and shutdown state.

The TDLib encryption key must be obtained from the OS credential vault at runtime. It must never be stored in React state, browser storage, the repository, plain-text app preferences, command-line arguments, or logs.

The `database_directory` must be writable and unique per RELAY account. Enable TDLib's message database only after the local storage and encryption paths are configured correctly. Decide explicitly whether secret chats are enabled for the first release; do not imply that a disabled feature is supported.

## Native library build strategy

TDLib's documented build requirements include a C++17-compatible compiler, OpenSSL, zlib, CMake, and gperf for generation. On Windows, use the Visual Studio MSVC toolchain supported by the current TDLib build instructions.

Proposed Windows build pipeline:

1. Use the initial source pin recorded in `../desktop/src-tauri/tdlib-source.lock`. It is an exact upstream commit, not a release tag; review and update it deliberately rather than building a moving branch.
2. Verify the upstream source and its Boost Software License notice.
3. Build the JSON target through TDLib's CMake project.
4. Produce a controlled x64 build and record the source revision, compiler, CMake options, and artifact hashes.
5. Package the required runtime DLLs beside RELAY's native executable or in a versioned application resource directory.
6. Load the library from a deterministic application-controlled path. Do not search arbitrary user directories or the system PATH for a matching DLL.
7. Run a startup ABI/version check and fail closed with a clear error if TDLib cannot load.
8. Keep the TDLib build and license notices in the Windows release pipeline.

TDLib's docs show the `Td::TdJson` / `Td::TdJsonStatic` CMake targets and explain that the JSON interface is suited to other languages through its C ABI.

Do not commit compiled TDLib binaries to the main website repository. Build them in a reproducible desktop packaging workflow and attach release artifacts when the project has a release pipeline.

## Authorization state machine

TDLib drives authorization through `updateAuthorizationState`. RELAY should map those updates to a typed UI state without inventing its own parallel login process.

Expected stages include:

1. `authorizationStateWaitTdlibParameters` — provide the registered API parameters, isolated database directory, database encryption key, language, and client metadata.
2. Phone number or email address entry, depending on the state TDLib returns.
3. Code verification.
4. Optional registration details for a new account.
5. Two-step verification password when requested.
6. `authorizationStateReady` — identity is authorized; only now may the account become connected.
7. `authorizationStateClosed` — client shutdown completed.

The UI should render only the current required action. Passwords and verification codes are sent directly to the native TDLib adapter and cleared from the UI immediately after submission. They are never persisted or logged.

References:
- https://core.telegram.org/tdlib/getting-started
- https://core.telegram.org/api/auth

## Request and update processing

- Assign an opaque `@extra` correlation ID to requests that need a response.
- Serialize each TDLib client instance's update processing through one receive loop.
- Preserve the exact arrival order of updates before updating local caches or emitting RELAY events.
- Use one process-wide bounded actor queue between Tauri commands and the TDLib receiver thread to apply backpressure. The actor owns all client IDs and serializes the single `td_receive` loop.
- Keep C pointer ownership, buffer copying, and client destruction entirely inside the FFI wrapper.
- Treat transient connectivity, flood limits, expired authorization, missing permissions, and invalid requests as distinct typed errors.
- On shutdown, stop accepting new requests, drain or cancel queued work safely, send `close` to each active client ID, continue receiving until each emits `authorizationStateClosed`, then stop and join the single receiver thread before unloading the TDLib library.

## RELAY model mapping

The first adapter milestone should cover:
- account identity and profile photo;
- chat list and chat metadata;
- ordered inbound message updates;
- text-message history;
- outgoing text messages;
- unread/read state that mirrors Telegram behavior;
- delivery/failure state where TDLib exposes it;
- basic image and file attachment descriptors.

Later milestones can add replies, edits, reactions, media transfer progress, voice messages, pinned chats, folders, and channel-specific capabilities.

Provider-specific fields must remain accessible where the normalized model cannot represent them without loss. Do not create fake parity by silently dropping a message type.

## Test gates

Before connecting a real account:
- compile the pinned TDLib revision with the exact Windows toolchain;
- exercise the JSON ABI from Rust using a fake or local test client;
- test all authorization states and cancellation/restart behavior;
- verify that two account directories and encryption keys never collide;
- test ordered update processing and duplicate update handling;
- test corrupt/missing database key recovery without logging the key;
- test rate-limit, offline, and expired-session behavior;
- run a manual two-account test on Windows 11;
- verify read receipts, typing state, disappearing content, and channel sponsored-message behavior against the client terms.

The first real provider release should not proceed until the library packaging, credential vault, authorization, and local data isolation gates all pass.

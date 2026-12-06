# Telegram TDLib Runtime Foundation

Status: Rust dynamic loader, authorization mapper, and bounded process-wide actor implemented and passing Windows CI. The TDLib binary is not bundled, no API credentials are configured, and no Telegram account can be connected yet.

## Chosen native interface

RELAY targets TDLib's newer client-ID JSON interface:
- `td_create_client_id`
- `td_send`
- `td_receive`

The older `td_json_client_create/send/receive/destroy` interface is not the selected foundation. Current TDLib documentation marks it as the old JSON interface and says it will be removed in TDLib 2.0.0.

## Rust module boundary

```text
src-tauri/src/telegram/
├── mod.rs
├── authorization.rs
├── credentials.rs
├── runtime.rs
└── tdjson/
    ├── mod.rs
    └── ffi.rs
```

The unsafe C ABI calls and pointer ownership live in `tdjson/ffi.rs`. The safe wrapper accepts and returns owned `serde_json::Value` objects. It copies TDLib's receive buffer before another receive call can invalidate it.

## Multi-account receive model

TDLib's newer interface is process-wide:
- each RELAY account gets a separate opaque TDLib client ID;
- the receiver loop reads all client updates through one `td_receive` call;
- each response/update includes `@client_id`;
- requests use `@extra` to correlate responses;
- all returned updates must be applied in receive order;
- only one thread may call `td_receive` at a time.

The process-wide actor owns the library wrapper and client-ID map. The dashboard can load or stop the actor, but no webview command can send arbitrary TDLib JSON or create an authenticated account.

## Dynamic library location

The loader resolves one application-controlled location:
- Windows: `<resource-dir>/telegram/tdjson.dll`
- macOS: `<resource-dir>/telegram/libtdjson.dylib`
- Linux: `<resource-dir>/telegram/libtdjson.so`

It does not search the process PATH, current working directory, or arbitrary user folders. A missing binary returns a clear runtime-not-installed error. No binary is committed to the repository.

## Current implementation

- Process-wide bounded actor thread owns the TDLib library and all account client IDs.
- Exactly one thread calls `td_receive`; every response/update is routed by `@client_id` and placed into a bounded event queue in receive order.
- Actor shutdown sends `close` to each active client and waits for the corresponding `authorizationStateClosed` update before unloading the library.

- Dynamic library loader using `libloading`.
- Symbol checks for `td_create_client_id`, `td_send`, and `td_receive`.
- Safe request encoding and owned response parsing.
- Runtime resource path resolver.
- Bounded actor command queue and event queue with backpressure.
- Client-ID allocation, JSON request queueing, ordered event routing, and clean-close handshake.
- Typed mapping for TDLib authorization states, including phone, email, code, registration, password, ready, closing, and closed.
- Unit tests for request correlation data, runtime path construction, and authorization-state mapping.

## Not implemented yet

- TDLib source pin and reproducible Windows x64 build.
- Runtime DLL and OpenSSL/zlib dependency packaging.
- Account/session ownership and typed authorization commands.
- App-owned `api_id` / `api_hash` build configuration.
- Per-account database directories and TDLib database-key provisioning; the OS credential vault abstraction is implemented.
- Authorization UI and account persistence.
- Chat/message synchronization, message sending, attachments, and read state.

## Upstream source pin

The initial reproducible source pin is recorded in `../desktop/src-tauri/tdlib-source.lock`. It points to the upstream `master` commit observed on 2026-12-06, not a release tag. The Windows packaging spike must build that exact commit, capture the compiler/CMake inputs and binary hashes, and retain the upstream Boost Software License notice.

## References

- https://core.telegram.org/tdlib/docs/td__json__client_8h.html
- https://core.telegram.org/tdlib/getting-started
- https://core.telegram.org/tdlib/docs/
- https://core.telegram.org/api/terms

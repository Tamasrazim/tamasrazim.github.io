# RELAY TDLib Actor

Status: Rust process-wide actor, dashboard-only runtime controls, and the Telegram credential vault abstraction are implemented. The actual TDLib runtime binary is not bundled yet.

## Why one process-wide actor

The modern TDLib JSON interface exposes client IDs through `td_create_client_id` and routes requests with `td_send(client_id, request)`. All incoming responses and updates are received through one process-wide `td_receive(timeout)` function.

TDLib requires that `td_receive` is not called simultaneously from multiple threads and that every update/response is applied in the exact order received. RELAY therefore has one actor thread that owns the loaded library and all TDLib client IDs.

## Queues and backpressure

| Boundary | Capacity | Purpose |
| --- | ---: | --- |
| Tauri/application → actor command queue | 64 | Bounded request queue for client creation and JSON sends |
| Actor → application event queue | 128 | Bounded ordered stream of updates and actor errors |
| Actor → TDLib receive | 1 caller | A single dedicated thread invokes `td_receive` |

When the event queue is full, the actor retains the next event and stops receiving further TDLib objects until capacity becomes available. It does not drop an update and continue with later data. This preserves update order and bounds memory growth.

Commands can continue to be accepted while an event is waiting for queue capacity, but no new TDLib receive call is made until the pending event can be delivered.

## Client lifecycle

1. The application asks the actor to create a client.
2. The actor calls `td_create_client_id` and tracks the returned opaque ID.
3. Requests are queued with `send_json(client_id, value)`.
4. The actor serializes the JSON, passes it to `td_send`, and acknowledges that the request was queued to TDLib.
5. The single receiver calls `td_receive` and copies/parses the returned JSON before the next receive call.
6. An update is routed using its top-level `@client_id` and emitted in receive order.
7. Request/response correlation uses the caller-provided `@extra` value; the actor does not invent or rewrite request identifiers.

An event without a valid integer `@client_id` is still emitted as an `UnroutedUpdate` so the caller can inspect/log the boundary condition instead of silently losing it.

## Shutdown

Shutdown is explicit and also initiated when the last runtime handle is dropped:

1. The actor stops accepting new client creation and send commands.
2. It sends a TDLib `close` request to every active client ID.
3. It keeps the one receive loop alive.
4. On each `updateAuthorizationState` with `authorizationStateClosed`, it removes that client from the shutdown set.
5. Once all clients have closed and queued events have been flushed, the actor acknowledges shutdown and exits.
6. The runtime handle joins the worker thread. Only then is the dynamic library unloaded.

The shutdown caller drains the bounded event queue while waiting so it cannot deadlock when the UI is not actively reading events.

## Tauri runtime controls

The dashboard can check whether the expected TDLib library exists in the app resource directory, load the process-wide actor, and stop it. Only the main dashboard window can invoke these commands. Loading the runtime does not create a client ID, submit credentials, or connect an account. The webview is not given a raw JSON-send command.

## Rust API

Implementation: `desktop/src-tauri/src/telegram/runtime.rs`

- `TelegramRuntime::start(resource_dir)` loads the platform-specific application resource.
- `create_client()` returns a TDLib client ID.
- `send_json(client_id, request)` queues a JSON request and returns after the actor has passed it to TDLib.
- `try_recv_event()` drains the ordered update/event stream without blocking.
- `shutdown()` closes all tracked clients and waits for the close handshake.

## Test coverage

The Rust unit tests cover:
- routing a TDLib update to its client ID;
- retaining unroutable JSON payloads;
- detecting `authorizationStateClosed` without mistaking `authorizationStateReady` for closure;
- rejecting client IDs outside the native integer range;
- JSON encoding and `@extra` preservation;
- NUL-terminated C ABI symbol names.

The current test harness does not load a live TDLib DLL. That integration gate remains part of the Windows runtime packaging spike.

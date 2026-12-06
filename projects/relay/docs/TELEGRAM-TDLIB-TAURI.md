# Telegram TDLib Tauri Boundary

Status: dashboard-only runtime status, load, and stop commands are implemented. No authorization command is exposed yet.

## Commands

| Command | Caller | Function |
| --- | --- | --- |
| `telegram_runtime_status` | Main dashboard | Report whether the packaged TDLib file exists and whether the actor is loaded |
| `telegram_runtime_start` | Main dashboard | Load the application-bundled TDLib library and start the process-wide actor |
| `telegram_runtime_stop` | Main dashboard | Close active clients through the actor and stop it cleanly |

The runtime handle is stored in Tauri-managed Rust state as a mutex-protected optional actor.

## Resource resolution

The commands use Tauri's application resource directory and `runtime_library_path`. The filename is selected by target OS. No fallback to PATH, the working directory, or arbitrary user locations is permitted.

## Security boundary

- Only the `main` dashboard window can load or stop the runtime.
- Floating bubbles cannot manage provider runtimes.
- No command accepts raw arbitrary TDLib JSON from the webview.
- Loading the library does not create a client ID, submit credentials, contact Telegram, or claim an account is connected.
- Runtime availability and account connection are separate states.

## Missing binary behavior

When the packaged runtime is absent, status reports `runtimeAvailable = false`. The load action returns a clear error naming the expected file. Other RELAY providers and the local preview inbox continue to work.

## Follow-up

Implement the OS credential vault, local account records, per-account database paths, and typed authorization commands before accepting Telegram credentials.

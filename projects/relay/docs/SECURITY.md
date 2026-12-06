# RELAY Security Model

Status: initial security contract for the native prototype. Update this document whenever an authentication flow, provider adapter, storage backend, or IPC command is added.

## Trust boundaries

1. **Dashboard webview** — local UI. It may request supported application actions through typed Tauri commands.
2. **Bubble webviews** — small, separately permissioned surfaces. A bubble may control itself and return focus to the dashboard, but must not control another account's bubble.
3. **Rust native core** — validates all identifiers and performs OS operations. The frontend is never an authorization boundary.
4. **Provider adapters** — exchange data only with their provider's documented endpoints and only using approved scopes.
5. **OS credential vault** — native secret store for Telegram app/account secrets. The implementation uses the platform credential store and does not write secrets into RELAY preferences or SQLite.

## Window and IPC permissions

The main dashboard has the `default` capability. Bubble windows match the `bubble-*` capability, which adds only the native drag operation to the basic window defaults.

Tauri's capability system controls plugin and core IPC permissions by window label. Application commands registered with `invoke_handler` are reachable from all app windows by default, so every command that crosses a privilege boundary must validate the calling window in Rust.

Current command invariants:

| Command | Allowed caller | Validation |
| --- | --- | --- |
| `create_bubble` | `main` only | Reject non-dashboard callers; sanitize the account-derived label |
| `dock_bubble` | `main` or the matching bubble | A bubble may only dock itself |
| `close_bubble` | `main` or the matching bubble | A bubble may only close itself |
| `focus_dashboard` | `main` or any `bubble-*` window | Reject unrelated window labels |
| `runtime_info` | Any local app window | Read-only metadata |
| `telegram_runtime_status` | `main` only | Check resource file and native runtime state |
| `telegram_runtime_start` | `main` only | Load only the app-bundled TDLib library |
| `telegram_runtime_stop` | `main` only | Stop the managed TDLib actor cleanly |

Window labels are not user display names. Account IDs used in labels must be 1–48 ASCII letters, digits, hyphens, or underscores. Never accept a raw provider ID, URL, or path as a Tauri window label without validation.

## Credential handling

- Never collect session cookies, browser profiles, passwords, or provider tokens in React forms.
- Never place secrets in URLs, logs, notifications, localStorage, Zustand state, screenshots, or crash reports.
- Use an OS-backed credential store for tokens and encryption keys. RELAY now has a native Telegram vault abstraction backed by Windows Credential Manager, macOS Keychain, or Linux Secret Service. If a provider needs its own encrypted database, keep the wrapping key in the OS vault.
- Store non-secret indexes, account metadata, and preferences in local application data.
- A disconnect flow must revoke authorization where the provider supports revocation and delete local secrets after confirmation.
- Redact authorization codes, bearer tokens, webhook secrets, message bodies, and phone numbers from native error logs.

## Provider authentication

- Use OAuth state/PKCE or the provider's documented client authorization process.
- Validate the OAuth state exactly once and reject missing, mismatched, or expired values.
- Request the minimum provider permissions needed for the selected feature.
- Do not enable a feature just because a scope appears in a token response; verify the provider account and granted capabilities.
- Do not store client secrets in a distributed desktop binary. Use public-client OAuth patterns or a narrowly scoped provider-side service only where the provider requires a confidential client.

## Renderer safety

- Render provider message text as text, not trusted HTML.
- Do not pass provider-supplied URLs directly to privileged window navigation.
- Restrict external links to an explicit open-in-browser action.
- Validate file names, content types, and sizes before writing attachments.
- Do not evaluate provider payloads as JavaScript or inject them into CSS.
- Keep Content Security Policy restrictive; any new remote host must have a documented reason.

## Provider boundaries

- No Discord self-bot or user-token automation.
- No unofficial Messenger or WhatsApp personal-account scraping.
- Signal remains research-only until a supportable integration route is verified.
- A platform's presence in the catalogue is not a claim of connectivity or API approval.

## Security review checklist for new commands

1. What window can invoke this command?
2. Is the caller verified using native context, rather than a frontend-supplied label?
3. Are all account IDs, conversation IDs, and paths validated?
4. Does the command expose secrets or message contents unnecessarily?
5. Can a lower-privilege bubble operate on another account?
6. Does the command return sanitized, structured errors?
7. Are tests included for rejected callers and malformed input?


## Preference file

Bubble preferences are written to the Tauri-resolved app config directory in a schema-versioned `preferences.json` file. It contains only window size, edge tuck ratio, auto-tuck enabled state, and delay. The native layer bounds each value before persisting it or applying it to a window.

Only the main dashboard may write preferences. Bubble windows may read them to calculate their own UI timing and size. The frontend does not supply a filesystem path, and preferences never contain provider secrets.

Telegram credentials are stored only through `telegram::credentials`. No Tauri command returns a secret to a webview or accepts an arbitrary key name. The vault uses fixed secret-purpose identifiers, validates account IDs, rejects empty/oversized values, and zeroizes retrieved secret buffers when they are dropped.

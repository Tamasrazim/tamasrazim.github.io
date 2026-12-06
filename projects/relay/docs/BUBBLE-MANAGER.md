# RELAY Native Bubble Manager

Status: implemented for the native desktop shell. The dashboard inventory reports native window state; it does not represent authenticated messaging accounts.

## Native inventory contract

The Tauri command `list_bubbles` is dashboard-only. It returns one snapshot for each open window whose native label begins with `bubble-`.

Each snapshot exposes:
- `accountId` — RELAY account/profile key encoded in the native window label;
- `platformId` — provider prefix parsed from the RELAY account ID;
- `x`, `y` — current physical desktop coordinates;
- `width`, `height` — native outer window size in physical pixels;
- `visible` — whether the OS currently reports the window as visible;
- `tucked` — whether its horizontal position extends beyond the current monitor work-area bounds.

The command never returns messages, tokens, cookies, authorization payloads, or account secrets.

## Dashboard behavior

The Accounts page separates two concepts:

1. **Provider accounts** — future authenticated account sessions, after a provider adapter completes its authorization flow.
2. **Native preview windows** — live desktop bubble windows that can be inspected, docked, or closed while building the native interaction engine.

Current preview identifiers use a platform prefix and a `-preview` suffix. They must be labelled PREVIEW in the UI and must never be counted as connected provider accounts.

While the Accounts page is open, it refreshes the native inventory every two seconds. Leaving the page stops the polling timer. Manual refresh is available in the inventory header.

## Window controls

- **Dock** calls the native `dock_bubble` command for the selected account ID. The nearest edge and current monitor are resolved natively.
- **Close** calls `close_bubble` for that window only. It must not disconnect the provider account or delete local account data.
- A bubble can only control its own native window. The dashboard can manage all bubble windows.
- All account IDs are revalidated by the Rust layer before a window operation.

## Tests and limits

- Rust tests cover platform ID extraction from account keys.
- The CI workflow compiles the inventory command and executes the native geometry suite.
- Native OS visibility and z-order still require manual Windows verification.
- The dashboard inventory does not yet persist bubble positions, pin state, or collision order.
- Provider account status and authenticated account metadata are not implemented yet.

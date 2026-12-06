# Native Bubble Windows

Status: first native-window prototype implemented; Windows 11 smoke test still pending.

## Interaction goals

A bubble is a real native desktop window, not an HTML element positioned over the dashboard.

- round, transparent, borderless, always-on-top surface;
- draggable by the operating system's native window drag API;
- no taskbar button where the OS supports it;
- no initial focus stealing;
- one stable native window label per RELAY account or conversation bubble;
- predictable close and edge-snap actions;
- physical-pixel geometry with monitor-specific work-area boundaries.

## Initial defaults

| Setting | Initial value | Notes |
| --- | ---: | --- |
| Window size | 84 × 84 logical px | Configurable from 64–112 px in Preferences |
| Edge tuck ratio | 0.75 | Leaves approximately one quarter visible |
| Edge margin | 0 px | Edge alignment |
| Vertical work-area margin | 12 logical px | Avoid taskbar / panel overlap |
| Always on top | true | User can disable globally later |
| Skip taskbar | true | Not supported on every OS |
| Focusable | true | Needed to open the linked conversation |
| Initially focused | false | Bubble creation should not steal typing focus |

## Window lifecycle

1. Sanitize a stable account identifier into a native window label.
2. Reuse an existing window with that label instead of duplicating it.
3. Select the monitor and its work area.
4. Create the bubble window hidden or visible only after its configuration is complete.
5. Load a dedicated, local `bubble.html` entrypoint.
6. On a drag, let the OS move the native window.
7. On an explicit Dock action, calculate the nearest edge and clamp the vertical position.
8. Pointer entry reveals a bubble only when it is actually tucked; hovering a free-floating bubble does not snap it to an edge.
9. After pointer exit, wait 850 ms. Auto-tuck only runs when the bubble is within one bubble diameter of a work-area edge; a bubble dragged to the middle stays where the user left it.
10. The Dock control always forces a nearest-edge tuck.
11. On close, destroy only the bubble window; do not disconnect the platform account.

## Coordinate rules

- Native window positions and monitor work areas are represented in physical pixels.
- The Tauri builder's initial `position(x, y)` accepts logical pixels.
- Convert physical coordinates to logical values using the destination monitor's scale factor.
- A monitor can have negative desktop coordinates.
- Use the work area, not the full display size, so taskbars and desktop panels are respected.
- Never assume that all connected monitors share one DPI scale.

## Tauri API notes

The implementation uses Tauri 2's `WebviewWindowBuilder`. Clicking a collapsed marker resizes the same native window into a compact conversation preview; collapsing restores the saved bubble diameter and tuck behavior. It supports transparency, undecorated windows, always-on-top, taskbar skipping, focus control, logical position, and window size. Tauri documents a Windows-specific WebView2 deadlock warning: create WebviewWindows from an async command rather than a synchronous command.

References:
- https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html
- https://v2.tauri.app/reference/javascript/api/namespacewindow/

## Platform caveats

- Windows: transparent WebView2 windows may flash white before content is ready; Tauri exposes `no_redirection_bitmap` as a possible workaround. Test on the supported Windows 11 build.
- macOS: skip-taskbar is not supported by the Tauri API. Use native behavior appropriate to macOS rather than assuming Windows parity.
- Linux: window managers and compositors vary; transparency and always-on-top must be tested on supported X11 and Wayland sessions. Tauri documents shadow as unsupported on Linux.

The default 850 ms delay is a persisted preference; the front-end reads the latest value on pointer leave and invokes native positioning. The native command checks proximity to the work-area edge before moving the bubble; a free-floating bubble in the middle is left alone. A native background idle timer and a user-configurable delay are not implemented.

## What is not done by this milestone

- native background idle timer with user-configurable auto-tuck delay;
- spring animation and inertia;
- collision resolution between many bubbles;
- monitor hot-plug restoration;
- full-screen game / presentation overlay exceptions;
- unread badge rendering and native notifications;
- per-bubble conversation panels.

These require native manual tests. Do not advertise them as completed until they exist and have been checked.

# RELAY Preferences

Status: bubble preferences are persisted by the native Rust layer. Other general settings remain interface-only until their native implementation is connected.

## Bubble controls

| Preference | Default | Supported range | Behavior |
| --- | ---: | ---: | --- |
| Bubble diameter | 84 logical px | 64–112 px | Resizes native bubble windows |
| Edge tuck amount | 75% | 50–90% | Portion of the bubble window moved outside the screen edge |
| Automatic edge tuck | Enabled | On / off | Delayed tuck runs only when a bubble is within one bubble diameter of a screen edge |
| Auto-tuck delay | 850 ms | 300–3000 ms | Delay after pointer leave before the native edge check |
| Default spawn side | Right | Left / right | Initial placement preference; the opposite edge is fallback |

The manual Dock command always tucks a bubble even when automatic tuck is disabled. Pointer entry reveals a bubble only if it is actually tucked. A free-floating bubble in the middle of the screen is not repositioned when the user hovers it or leaves it.

## Persistence

- Preferences are stored at the Tauri-resolved application config directory in `preferences.json`.
- The file contains only non-secret display and behavior settings.
- Writes use a temporary file and backup/replace flow so an interrupted update can recover the previous settings.
- The file is schema-versioned. A newer schema version is rejected rather than silently overwritten by an older app.
- The native layer normalizes and bounds every preference before persisting it or applying it to windows.
- Open bubble windows receive updated size values when settings are saved. Each bubble reloads the auto-tuck delay and enabled state when the pointer leaves it.

## Trust boundary

The dashboard is allowed to read and save preferences only through typed Tauri commands. A bubble may read preferences, but only the dashboard may save them. The frontend cannot choose a filesystem path.

The application config directory is obtained from Tauri's `app_config_dir` path resolver, so platform-specific locations follow the app identifier and OS conventions.

Preferences are not credentials. Provider access tokens, refresh tokens, TDLib encryption keys, or session cookies must never be stored in this file.

## Current limits

- Quiet mode and launch-at-startup controls are still UI-only.
- Per-platform and per-account bubble overrides are not implemented.
- Existing bubble positions are not persisted yet.
- The `preferredEdge` field uses a struct default, so existing schema-version-1 files load with the original right-edge preference.
- Settings migrations beyond schema version 1 are not implemented.

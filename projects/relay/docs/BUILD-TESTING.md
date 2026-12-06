# RELAY Build & Test Procedure

Status: Windows desktop verification procedure. This document distinguishes automated checks from manual OS checks.

## Automated checks

The repository workflow `.github/workflows/relay-check.yml` runs on Windows when RELAY source or its workflow changes. It performs:

1. Node dependency installation.
2. TypeScript type-check and Vite multi-page production build.
3. Rust unit tests for bubble geometry and safe native-window labels.

The workflow does not certify visual quality, OS z-order behavior, or provider connectivity.

## Local Windows build

From the repository root:

```powershell
cd projects/relay/desktop
npm install
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri dev
```

The application icon is stored at `src-tauri/icons/icon.ico` and is required by the Windows resource build. The first Tauri native build may download and compile a significant dependency tree. Required Windows prerequisites are a current Rust stable toolchain, Microsoft C++ Build Tools with the Desktop development with C++ workload, and WebView2 Runtime.

## Native bubble smoke test

1. Open RELAY and select Inbox.
2. Click **Launch bubble**.
3. Verify a transparent round bubble appears above normal windows without stealing keyboard focus.
4. Verify it is absent from the taskbar.
5. Drag it across the desktop and between monitors if available.
6. Move the pointer over a tucked bubble. Verify it reveals fully on the same edge.
7. Move the pointer away and wait about 850 ms. Verify a near-edge bubble tucks and remains partly visible.
8. Drag the bubble to the middle of the screen, move the pointer away, and verify auto-tuck leaves it in the middle.
9. Hover and click the edge-dock control to force an immediate tuck.
10. Hover and click close. Verify only the bubble window closes; RELAY remains open.
11. Launch the same bubble again. Verify it creates one window, not duplicates.
12. Click the bubble face. Verify its native window expands into a conversation preview, then use the minus control to collapse it.
13. Test with different display scaling, a secondary monitor to the left of the primary, and the taskbar on a non-default edge.

Record the Windows build, screen resolutions, scale factors, and observed results before setting `native_bubbles_ready` to true.

## Known limits in this prototype

- The bubble is a visual native-window proof, not a connected chat head.
- Clicking the bubble returns to the dashboard preview rather than opening a platform conversation.
- Pointer-leave tuck/reveal is implemented with an 850 ms UI timer, and auto-tuck only applies near an edge. A native background idle timer and spring animation are not implemented.
- Native drag and transparent composition still require manual Windows testing.
- macOS and Linux behavior is not yet validated.


## Preference persistence checks

1. Open Preferences in the native app.
2. Change bubble diameter, edge tuck amount, auto-tuck enabled state, and delay.
3. Save, close RELAY completely, and start it again.
4. Verify the displayed values reload from the app config directory.
5. Launch a bubble and verify its native window size matches the saved diameter.
6. Change diameter while the bubble is open and verify the open window resizes.
7. Change auto-tuck delay and verify the next pointer-leave cycle uses the new delay.
8. Disable auto-tuck and verify pointer leave no longer schedules an automatic tuck; the manual Dock control should still work.
9. Inspect the generated `preferences.json`: it must contain only the versioned, non-secret bubble settings. No account credentials or message data should be present.


## Multi-platform bubble layout

1. From Inbox, launch a preview bubble for Telegram.
2. Open Platforms and launch preview bubbles for Slack, Messenger, and WhatsApp.
3. Verify each platform opens a distinct native window with its own platform marker.
4. Verify new bubbles use open vertical slots and do not overlap existing bubble rectangles when enough screen space is available.
5. Drag a bubble to another monitor and launch another preview. Verify layout checks only bubbles on the selected monitor.
6. Change the bubble diameter in Preferences, save, and verify all open bubbles resize.


## Native bubble inventory and controls

1. Open RELAY as a Tauri desktop app and navigate to Accounts.
2. Launch Telegram, Slack, Messenger, and WhatsApp preview bubbles from the Preview Directory.
3. Verify each native window appears exactly once in the inventory with the correct platform marker and account label.
4. Move one bubble to an edge and verify its state changes to TUCKED after the inventory refresh.
5. Use Dock in the inventory to snap a selected bubble to its nearest edge.
6. Use Close in the inventory and verify only that bubble disappears.
7. Leave Accounts and return to it. Verify the list refreshes and still reflects the current native windows.
8. Confirm the cards identify these windows as PREVIEW, not connected accounts.


## Expanded conversation preview

1. Launch a platform preview bubble from Accounts.
2. Click its circular platform marker. Verify the native window expands into a compact conversation surface.
3. Verify the card stays within the current monitor work area, whether the bubble was docked on the left or right edge.
4. Drag the expanded card by its header without triggering the collapse or close controls.
5. Type a message and submit it. Verify the message appears in the local preview thread.
6. Verify the preview notice says messages are not sent and no provider connection is required.
7. Click the minus control. Verify the panel collapses to the saved bubble diameter and returns to its docked edge.
8. Reopen it and verify local preview messages remain for the lifetime of that bubble window.
9. Close the bubble and reopen it. Verify it starts as a compact bubble again; persistence of preview history is not implemented.


## Telegram TDLib foundation checks

The Rust suite includes TDLib wrapper/actor tests that do not require a real TDLib binary or Telegram credentials:

- JSON request encoding preserves the caller's `@extra` correlation value.
- Runtime resource paths resolve to the platform-specific `telegram/tdjson` file.
- Authorization updates map to the typed state enum.
- Process-wide actor updates route by `@client_id`.
- Payloads without a usable client ID are retained as unroutable events instead of silently discarded.
- The actor recognizes `authorizationStateClosed` for its shutdown handshake.
- The C ABI export symbol names are verified to be NUL-terminated.

These tests validate the Rust boundary only. They do not exercise the actual TDLib binary, network access, Telegram login, or provider messaging. Those require the pinned Windows build and an explicitly configured test account.


## Telegram runtime controls

1. Open the Platforms view in the native desktop app.
2. Verify the TDLib runtime card reports whether the expected library file is present.
3. With the library absent, verify **Load runtime** is disabled and the message identifies the expected platform filename.
4. With a correctly packaged library present, load the runtime and verify the state changes to **RUNTIME LOADED**.
5. Stop the runtime and verify it returns to the available state.
6. Verify loading the library alone does not create an account, request login credentials, or display Telegram as connected.
7. Verify a floating bubble cannot invoke the dashboard-only runtime commands.

The current repository does not include the TDLib binary, so the unavailable-runtime path is the expected current behavior. This test does not cover a real Telegram login.

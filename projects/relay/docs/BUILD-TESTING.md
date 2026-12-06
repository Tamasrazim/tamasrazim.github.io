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
6. Hover the bubble and click the edge-dock control. Verify it tucks to the nearest edge and remains partly visible.
7. Hover and click close. Verify only the bubble window closes; RELAY remains open.
8. Launch the same bubble again. Verify it creates one window, not duplicates.
9. Click the bubble face. Verify the dashboard receives focus.
10. Test with different display scaling, a secondary monitor to the left of the primary, and the taskbar on a non-default edge.

Record the Windows build, screen resolutions, scale factors, and observed results before setting `native_bubbles_ready` to true.

## Known limits in this prototype

- The bubble is a visual native-window proof, not a connected chat head.
- Clicking the bubble returns to the dashboard preview rather than opening a platform conversation.
- Docking is explicit; automatic tuck timers and spring animation are not implemented.
- Native drag and transparent composition still require manual Windows testing.
- macOS and Linux behavior is not yet validated.

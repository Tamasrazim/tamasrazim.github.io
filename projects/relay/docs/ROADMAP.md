# RELAY Roadmap

This roadmap separates code that exists from features that still need implementation and testing.

## M0 — Foundation (created)

- [x] Project folder under `projects/relay`
- [x] Tauri 2 + React + TypeScript desktop scaffold
- [x] Local-only dashboard with explicit sample data
- [x] Typed platform catalogue for seven candidate services
- [x] Platform adapter interface and registry
- [x] Rust bubble snap geometry function and unit tests
- [x] Architecture, compatibility, native-window, and roadmap documentation

## M1 — Native bubble proof (in progress)

- [x] Dedicated bubble HTML/React entrypoint
- [x] Rust command creates one transparent native bubble window
- [x] Bubble is draggable through the native OS window API
- [x] Explicit Dock action snaps to the nearest monitor edge
- [x] Hover reveals only an actually tucked bubble; pointer exit auto-tucks near-edge bubbles without snapping free-floating bubbles
- [x] Bubble can focus the dashboard and close independently
- [x] Duplicate account requests reuse the existing native window
- [x] Dashboard inventory can inspect, dock, and close open native bubble windows
- [ ] Windows 11 manual smoke test: transparency, z-order, dragging, expand/collapse, auto-tuck, taskbar, focus (not yet verified)
- [x] Bubble click expands its own local conversation preview; collapse returns to the native head size

## M2 — Bubble engine

- [ ] Native background idle timer with user-configurable delay (current pointer-leave delay is configured and persisted)
- [ ] Spring animation and velocity constraints
- [x] Initial multi-bubble spawn layout avoids occupied slots in right and left edge columns
- [ ] Continuous collision resolution while dragging and column reflow after monitor changes
- [ ] Monitor selection and hot-plug recovery
- [x] Global bubble size, tuck amount, auto-tuck toggle, and delay persisted in the application config directory
- [ ] Per-platform and per-account bubble overrides
- [ ] Fullscreen app behavior and focus restoration

## M3 — Local account/session foundation

- [ ] Account persistence and migrations
- [x] OS-backed credential vault abstraction for Telegram secrets (native module; no webview secret access)
- [ ] Per-account encrypted data directories
- [ ] Disconnect/revoke and cache-clear flows
- [ ] Typed IPC error contract and structured native logging

## M4 — First real adapter: Telegram

- [x] Rust loader for TDLib's modern client-ID JSON API and typed authorization-state mapper
- [x] Bounded process-wide TDLib actor with ordered receive loop, client-ID routing, and close handshake
- [x] Dashboard-only Tauri controls to check, load, and stop the packaged TDLib runtime
- [ ] TDLib source build and runtime packaging spike on Windows (plan: [TELEGRAM-TDLIB-PLAN.md](TELEGRAM-TDLIB-PLAN.md))
- [ ] API ID/hash setup guidance, Telegram client terms review, and build provenance
- [ ] TDLib-driven authorization state machine with code / email / 2FA states (state mapping exists; UI and parameter flow remain)
- [x] Store/retrieve/delete account-scoped Telegram database keys through the OS credential vault
- [ ] Encrypted local database key protection and database directory provisioning
- [ ] Chats, messages, read state, attachments, send, retry, and reconnect
- [ ] Two-account test and independent logout test

## M5 — API-based integrations

- [ ] Meta Messenger Page messaging
- [ ] WhatsApp Business Cloud API
- [ ] Instagram API with Instagram Login
- [ ] Slack OAuth v2
- [ ] Discord bot/application scope only
- [ ] Keep Signal as research until the integration route is supportable

## M6 — Product hardening

- [ ] Notification controls and quiet hours
- [ ] Provider rate-limit and backoff behavior
- [ ] Keyboard accessibility
- [ ] Import/export of non-secret preferences
- [ ] Crash recovery and diagnostics with secret redaction
- [ ] Threat model review and dependency/license audit
- [ ] Signed release pipeline and clean Windows installer

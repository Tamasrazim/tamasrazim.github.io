# RELAY

RELAY is a native, local-first desktop messaging workspace. Conversations from different services share one calm interface, while every service keeps its own adapter, authentication flow, permissions, and data boundary.

**Current milestone:** native bubble prototype. The dashboard, multi-platform adapter contract, provider compatibility catalogue, draggable native bubbles, hover reveal, configurable edge tuck, live native-window inventory, persisted bubble preferences, and expandable conversation previews are in place. The inbox and all launched platform bubbles use preview/sample context; no messaging provider is connected yet.

## Project layout

- `desktop/` — Tauri 2 + Rust + React + TypeScript application.
- `docs/ARCHITECTURE.md` — architecture and domain boundaries.
- `docs/PLATFORM-COMPATIBILITY.md` — provider API, account and policy research.
- `docs/NATIVE-BUBBLES.md` — native window behavior and platform caveats.
- `docs/ROADMAP.md` — implementation status.
- `docs/BUILD-TESTING.md` — build and manual test procedure.
- `docs/ADAPTER-CONTRACT.md` — provider adapter and account contract.
- `docs/PLATFORM-DATA-MODEL.md` — normalized account, conversation, and message contracts.
- `docs/TELEGRAM-TDLIB-PLAN.md` — Telegram API policy, account isolation, and packaging plan.
- `docs/TELEGRAM-TDLIB-IMPLEMENTATION.md` — Rust runtime loader, actor, and authorization-state foundation.
- `docs/TELEGRAM-TDLIB-ACTOR.md` — bounded process-wide TDLib actor, dashboard controls, update ordering, routing, and shutdown.
- `docs/TELEGRAM-TDLIB-TAURI.md` — native runtime loading boundary and dashboard-only commands.
- `docs/CREDENTIAL-VAULT.md` — OS credential store, secret namespaces, and zeroization rules.
- `docs/PREFERENCES.md` — persisted bubble settings and ranges.
- `docs/BUBBLE-LAYOUT.md` — multi-window spawn layout, monitor isolation, and overlap rules.
- `docs/BUBBLE-MANAGER.md` — native window inventory, dock/close controls, and preview-account separation.
- `docs/CONVERSATION-SURFACE.md` — expanded local conversation UI, window sizing, and preview-only send behavior.
- `docs/WINDOW-LIFECYCLE.md` — transactional bubble creation, reuse, failure cleanup, and capacity checks.
- `docs/LOCAL-STORAGE.md` — account, cache, and credential storage boundaries.
- `docs/SECURITY.md` — native IPC and credential security rules.

## Platform map

| Service | Integration direction | Boundary to respect |
| --- | --- | --- |
| Telegram | Telegram API / TDLib | Official custom-client library; API credentials and per-account authorization are required. |
| Messenger | Meta Messenger Platform | Supported messaging endpoints are Page-centric, not unrestricted personal inbox access. |
| WhatsApp | WhatsApp Business Platform | Cloud API is for business messaging, not a general personal WhatsApp client. |
| Instagram | Instagram API with Instagram Login | Professional-account messaging with business permissions; linked Page is not required for this route. |
| Slack | Slack OAuth v2 + Web API | Workspace installation and explicit scopes are required. |
| Discord | OAuth2 + bot/application APIs | Automating normal user accounts (self-bots) is prohibited. No user-token login. |
| Signal | Feasibility research | No integration commitment until a supported, maintainable route is verified. |

The catalogue records these boundaries. It does not claim that any provider is implemented or connected. The Telegram platform page can inspect and load the local TDLib runtime when a packaged binary is present; this does not connect an account.

## Run on Windows

Requirements: Node.js 20+, Rust stable, Microsoft C++ Build Tools, and WebView2.

```powershell
cd projects/relay/desktop
npm install
npm run tauri dev
```

The Inbox view can launch a preview bubble for the selected platform, each platform card can launch its own independent preview bubble, and the Accounts view can inspect, dock, and close live native windows. In the desktop runtime it opens a real transparent native preview window. Drag the bubble by its face; move the pointer over a tucked bubble to reveal it, then move away for the configured delay before a near-edge bubble tucks. A free-floating bubble in the middle stays put. A free-floating bubble in the middle stays put. Hover also reveals the edge-dock and close actions. Click the platform marker to expand its local conversation preview. Click a platform bubble to expand its own compact local conversation preview; messages typed there remain in that window and are never sent to a provider. No provider is connected or contacted.

Browser preview is UI-only. The native bubble command is not available there.

Build the frontend:

```powershell
npm run build
```

Native Rust tests:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml
```

## Current architecture

```text
RELAY
├── React desktop interface
│   ├── Unified inbox
│   ├── Platform directory
│   ├── Account manager
│   └── Preferences
├── Shared application core
│   ├── Platform adapter contract
│   ├── Adapter registry
│   ├── Account / conversation / message models
│   └── Notification and unread model
└── Tauri + Rust native layer
    ├── Dynamic bubble-window lifecycle
    ├── Physical-pixel edge snap calculation
    ├── Secure credential boundary (planned)
    ├── Local persistence (planned)
    └── Provider-specific services (planned)
```

Adapters declare capabilities explicitly. A provider that cannot safely support message editing, reactions, calls, or personal-account access must not pretend otherwise.

## Security rules

- Never ask users to paste session cookies or access tokens into the dashboard.
- Never send message contents or credentials to a RELAY-operated cloud service.
- Never automate Discord normal user accounts.
- Never label a service “connected” until a real authentication handshake succeeds.
- Request the narrowest provider scopes and explain what each integration can access.
- Keep adapter permissions and account storage isolated by platform and account.
- Keep bubble windows on their own minimal Tauri capability; validate every account-derived native window label.

## License

The project license has not been selected yet. Finalize the license and third-party notices before distributing release binaries.

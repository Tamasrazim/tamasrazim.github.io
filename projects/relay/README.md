# RELAY

RELAY is a native, local-first desktop messaging workspace. Conversations from different services share one calm interface, while every service keeps its own adapter, authentication flow, permissions, and data boundary.

**Current milestone:** application foundation. This commit creates the Tauri shell, React dashboard, platform adapter contract/catalogue, and tested native bubble-snap geometry. The inbox contains local sample data only. No messaging provider is connected yet.

## Direction

- One desktop workspace for multiple messaging services.
- Floating chat heads that can be dragged, tucked to screen edges, and opened independently.
- Multiple accounts per service, with isolated sessions and unread state.
- A unified inbox that preserves each provider's own capabilities.
- Local-first storage. Credentials belong in the native layer and, when implemented, the OS credential vault — never browser localStorage.
- Platform adapters behind a stable contract, so adding a service does not rewrite the bubble engine.

## Platform map

| Service | Integration direction | Boundary to respect |
| --- | --- | --- |
| Telegram | Telegram API / TDLib | Official API supports custom clients; API credentials and per-account authorization are required. |
| Messenger | Meta Messenger Platform | Supported messaging endpoints are Page-centric, not unrestricted personal inbox access. |
| WhatsApp | WhatsApp Business Platform | Cloud API is for business messaging, not a general personal WhatsApp client. |
| Instagram | Instagram Messaging API | Professional-account, linked-Page, permissions, and review requirements apply. |
| Slack | Slack OAuth v2 + Web API | Workspace installation and explicit scopes are required. |
| Discord | OAuth2 + bot/application APIs | Automating normal user accounts (self-bots) is prohibited. No user-token login. |
| Signal | Feasibility research | No integration commitment until a supported, maintainable route is verified. |

The catalogue records these boundaries. It does not claim that any provider is implemented or connected.

## Architecture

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
    ├── Window and bubble lifecycle
    ├── Screen geometry and edge snapping
    ├── Secure credential boundary
    ├── Local persistence
    └── Platform-specific native services
```

Adapters declare capabilities explicitly. A provider that cannot safely support message editing, reactions, calls, or personal-account access must not pretend otherwise.

## Run on Windows

Requirements: Node.js 20+, Rust stable, Microsoft C++ Build Tools, and WebView2.

```powershell
cd projects/relay/desktop
npm install
npm run tauri dev
```

Build the frontend:

```powershell
npm run build
```

## Roadmap

1. **Foundation** — Tauri shell, typed domain models, adapter registry, provider policy map, tested bubble geometry.
2. **Native bubbles** — transparent always-on-top windows, drag handling, edge tuck/untuck animation, multi-monitor positioning.
3. **Session boundary** — multiple account profiles, OS-backed secrets, isolated service sessions.
4. **First real adapter** — Telegram through the official client API and explicit authorization flow.
5. **Provider integrations** — implement only where supported APIs and account models allow it.
6. **Unified notifications** — normalized display without discarding service-specific message metadata.

## Security rules

- Never ask users to paste session cookies or access tokens into the dashboard.
- Never send message contents or credentials to a RELAY-operated cloud service.
- Never automate Discord normal user accounts.
- Never label a service “connected” until a real authentication handshake succeeds.
- Request the narrowest provider scopes and explain what each integration can access.
- Keep adapter permissions and account storage isolated by platform and account.

## Provider references

- Telegram API: https://core.telegram.org/api
- Meta Page Conversations: https://developers.facebook.com/docs/graph-api/reference/page/conversations
- WhatsApp Business Platform: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Discord automated accounts policy: https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots
- Slack OAuth: https://docs.slack.dev/authentication/installing-with-oauth/

## License

The project license has not been selected yet. Finalize the license and third-party notices before distributing release binaries.

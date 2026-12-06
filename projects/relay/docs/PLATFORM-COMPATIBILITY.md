# Platform Compatibility & Integration Research

Status: research baseline, checked 2026-12-06. This is a capability and policy map, not a claim that these services are implemented.

## Summary matrix

| Service | Preferred integration | Account coverage | Readiness | Main limitation |
| --- | --- | --- | --- | --- |
| Telegram | TDLib | Personal and bot accounts according to Telegram's supported authorization flows | Best first adapter candidate | Native dependency, API credentials, authorization states, and local encrypted database |
| Messenger | Meta Messenger Platform | Facebook Pages | Supported API route | Does not provide unrestricted personal Messenger inbox access |
| WhatsApp | WhatsApp Business Platform Cloud API | Business phone numbers | Supported API route | Business onboarding, templates, policy rules, webhooks, and pricing |
| Instagram | Instagram API with Instagram Login | Eligible professional accounts | Supported API route | Professional-account messaging permissions and feature limits; a linked Facebook Page is not required for this login route |
| Slack | Slack OAuth v2 + Web API | Workspace installations and appropriately scoped user access | Supported API route | Workspace approval, scopes, token rotation, and granular access |
| Discord | OAuth2 and bot/application APIs | Bots and supported app integrations | Restricted | Do not automate normal user accounts or use user tokens |
| Signal | No adapter selected | Not promised | Research only | No supported, documented general-purpose consumer-client API has been selected |

## Telegram

**Recommendation:** first real integration candidate.

Telegram describes TDLib as a cross-platform library for building custom Telegram clients. It handles networking, local storage, data consistency, and ordered updates. Its authorization flow is state-driven and can request phone number, verification code, password, or other steps. The local database is encrypted with a user-provided key.

Implementation questions before coding:
- package TDLib for Windows without shipping an untrusted binary;
- decide whether Rust FFI or the JSON interface is the better maintenance boundary;
- store the database encryption key via Windows Credential Manager / OS keychain;
- surface authorization states without putting secrets in React state;
- account for Telegram's API terms, app credentials, flood limits, and supported client behavior.

References:
- https://core.telegram.org/tdlib/
- https://core.telegram.org/tdlib/getting-started
- https://core.telegram.org/api/auth

## Messenger

Use Meta's Messenger Platform and Page messaging endpoints. Reading Page conversations requires a Page access token from a person with the Page's messaging task and the required permissions. This is appropriate for business Page inboxes, not a generic personal Messenger client.

Do not build a consumer-login workaround or copy cookies from Messenger.com into the app.

References:
- https://developers.facebook.com/docs/graph-api/reference/page/conversations
- https://developers.facebook.com/docs/messenger-platform/

## WhatsApp

Use the WhatsApp Business Platform Cloud API. It supports sending and receiving messages for a business phone number and uses webhooks for inbound events. The integration must include business onboarding, permission management, template handling, delivery statuses, pricing visibility, and the current customer-service-window rules.

Do not promise access to an ordinary personal WhatsApp account through this API.

References:
- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- https://developers.facebook.com/docs/whatsapp/cloud-api/

## Instagram

Preferred integration path: Instagram API with Instagram Login. Meta's changelog says this API route removed the requirement for a linked Facebook Page and introduced Instagram-specific business permissions, including `instagram_business_manage_messages`. This differs from the older Facebook Login / Messenger API route, which uses a linked Page and Page access token.

The integration must target eligible professional accounts and the supported messaging features. It must not claim full parity with the Instagram mobile inbox.

References:
- https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/
- https://developers.facebook.com/documentation/business-messaging/instagram-messaging/
- https://developers.facebook.com/docs/graph-api/reference/page/conversations

## Slack

Use Slack's OAuth v2 installation flow. The app requests the narrowest scopes needed, receives user approval, validates the returned state, and exchanges the short-lived code for a token. Optional scopes should remain optional in the UI, and the app must cope with missing permissions.

Token storage and rotation belong in the native security layer. Slack OAuth scopes can be additive across repeat installations, so a later connection should not be treated as a simple replacement of the old consent.

References:
- https://docs.slack.dev/authentication/installing-with-oauth/
- https://docs.slack.dev/reference/methods/conversations.list/
- https://docs.slack.dev/reference/methods/conversations.history/

## Discord

Use only supported OAuth2, bot, and application interfaces. Discord explicitly prohibits automating normal user accounts (self-bots), and such automation can result in account termination. RELAY will not ask for a Discord user token, session cookie, or password.

This means Discord integration may be limited to servers and interactions where the user has installed or authorized a bot/application. It is not a replacement for the normal Discord personal inbox.

Reference:
- https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots

## Signal

Keep Signal marked as research only. Do not build against unofficial reverse-engineered account flows or promise a consumer inbox integration until there is a provider-supported route with an acceptable maintenance and security model.

Reference:
- https://signal.org/docs/

## Capability policy

Each adapter must declare its supported features. The UI must hide or disable unsupported actions instead of making the user discover the limitation after composing a message.

At minimum, capability flags cover:
- conversation listing;
- inbound message updates;
- outbound text messages;
- attachments;
- reactions;
- editing and deleting;
- read receipts;
- typing indicators;
- voice or video calls;
- personal-account versus business/workspace access.

The current catalogue is intentionally conservative. It should be updated only after a provider's latest API docs and review requirements are checked.

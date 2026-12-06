# RELAY Floating Conversation Surface

Status: expanded native preview surface implemented. Provider messaging, account-backed history, and delivery status are not implemented.

## Interaction

Each platform bubble is one native Tauri window with two presentation states:

- **Collapsed:** transparent circular platform marker using the configured bubble diameter.
- **Expanded:** a compact 380 × 540 logical-pixel conversation panel, clamped to the current monitor work area.

Clicking the collapsed marker expands the same native window. The panel is aligned to the side where the bubble was located. A bubble on the left opens inward from the left edge; a bubble on the right opens inward from the right edge. The panel's vertical position is clamped so it remains within the monitor work area.

The header provides a drag area, a collapse control, and a close control. Dragging the panel uses the native window drag API. Collapse restores the configured bubble size and the saved tuck ratio on the same nearest edge. Close destroys only the bubble presentation window.

## Local preview behavior

The panel includes a small sample thread and a composer. Submitting a message appends it to React state inside that bubble window only.

Preview messages:
- are not sent to Telegram, Messenger, WhatsApp, Instagram, Slack, Discord, or Signal;
- are not stored in the local account database;
- do not update inbox unread counts;
- are lost when the bubble window is closed;
- exist to test sizing, interaction, local composition, and scrolling.

The UI must retain a visible **LOCAL ONLY · NOT CONNECTED** label and an explanatory notice above the message history. Do not style the local composer as a successful network send.

## Native command boundary

The `set_bubble_expanded` Tauri command:
- validates the account-derived window label;
- allows the dashboard or the target bubble to operate the window;
- derives the edge from the native window's current position, not from a frontend-supplied direction;
- resolves the current monitor and its work area;
- clamps the expanded rectangle to that work area;
- uses logical window size with physical-pixel positioning;
- restores the configured collapsed size and tuck ratio on close/collapse.

A bubble cannot resize or control a sibling bubble.

## Next integration step

When a real provider adapter is ready, the UI should replace local preview messages with account-scoped conversation state queried through typed native commands. The presentation layer should remain provider-agnostic; it must not call a provider API directly from the webview.

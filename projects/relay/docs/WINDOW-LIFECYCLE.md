# RELAY Native Window Lifecycle

Status: creation preflight and cleanup paths are implemented. OS-specific behavior still requires manual desktop testing.

## Bubble creation is a staged operation

A bubble request has four stages:

1. **Validate identity** — the caller must be the main dashboard, and the RELAY account ID is validated before it is used in a native window label.
2. **Check for an existing window** — a window with the same stable label is shown and reused.
3. **Preflight placement** — resolve the primary/available monitor, read its work area and scale factor, collect occupied bubble rectangles on that monitor, and find a free slot.
4. **Allocate and present** — only after placement succeeds, build the transparent native window, position it while hidden, then show it.

This order matters. A full monitor must reject a new bubble before allocating a WebView. Otherwise, a failed placement can leave a hidden native window registered under the account label. A later request might then find and show that incorrectly initialized window.

## Failure cleanup

After a native window has been allocated:
- if setting the initial position fails, the new window is closed before returning the error;
- if centering fails because no monitor is available, the new window is closed before returning the error;
- if showing the new window fails, the new window is closed before returning the error.

The close is best-effort because the original OS error is the useful diagnostic. The application must not hide cleanup errors behind a false success result.

## Existing-window reuse

An existing bubble is not a second account session. It is the one native presentation surface associated with the validated RELAY account label. Reopening it calls `show()` and returns the existing label.

Closing a bubble destroys the presentation window only. It does not disconnect the messaging adapter, revoke provider authorization, or delete the account's data.

## Placement and capacity

The current allocator tests the right-edge column first, then the left-edge column. It uses the actual outer window rectangle and a scaled gap. If both columns have no available slot, creation returns a clear error without allocating the window.

This is an initial placement strategy, not a continuous physics/collision engine. Dragging does not yet trigger reflow of neighboring bubbles.

## Security and identity

Window labels use the form `bubble-<relay-account-id>`. Provider IDs, display names, URLs, paths, and arbitrary user text must never be used directly as native labels.

Only the dashboard can create or enumerate all bubbles. A bubble may dock or close itself, but cannot operate on a sibling bubble belonging to another account.

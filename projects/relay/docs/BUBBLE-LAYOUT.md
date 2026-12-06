# RELAY Bubble Layout

Status: initial multi-window spawn placement is implemented. Continuous collision resolution during dragging is not implemented.

## One native window per preview/account bubble

Every bubble has a stable RELAY window label:
`bubble-<relay-account-id>`

The main dashboard can create or reuse the bubble associated with an account. A second create request for the same account reuses the existing native window rather than making a duplicate.

The current preview controls use synthetic, clearly labelled account IDs such as:
- `telegram-preview`
- `messenger-preview`
- `whatsapp-preview`
- `instagram-preview`
- `slack-preview`
- `discord-preview`
- `signal-preview`

These are visual previews only. They are not real accounts and do not imply an integration is connected.

## Spawn placement

On creation:
1. Choose the primary monitor (or first available monitor).
2. Read that monitor's work area and scale factor.
3. Collect the rectangles of other RELAY bubble windows that are already on that monitor.
4. Try the configured preferred edge column at the default vertical spawn position.
5. Search vertically for the nearest available slot, respecting the configured bubble size and a 12 logical-pixel gap.
6. If the preferred column has no available position, try the opposite edge column.
7. If both columns are full, reject the new bubble request with a clear error instead of overlapping an existing window.

Existing bubbles on other monitors do not affect the current monitor's slot search. This is important for negative desktop origins and mixed-DPI monitor layouts.

## Geometry

All occupancy rectangles and work-area bounds use physical pixels. Logical settings such as bubble diameter, gap, and margins are multiplied by the monitor's scale factor before layout.

The candidate rectangle overlaps an occupied rectangle when their horizontal and vertical intervals intersect after adding the configured gap on all sides. Slots are tested using the actual native window rectangle dimensions, not the visible circular avatar dimensions.

## Current behavior and limits

- Initial placement avoids occupied bubble rectangles when an available slot exists.
- New bubbles use the configured left or right edge as their preferred column; the opposite side is the fallback.
- Manual docking and auto-tuck still use nearest-edge snap calculations.
- Dragging is native and free-floating; a bubble dragged into the middle of the screen is not automatically snapped back.
- No live collision avoidance runs while a user drags a bubble over another bubble.
- Removing a bubble does not currently reflow other bubbles.
- If both columns are full, RELAY refuses to create the new window rather than overlap an existing bubble. The current UI displays the native error; monitor choice and continuous reflow remain future work.

## Test gates

The Rust unit suite tests:
- empty slot selection around an occupied window;
- gap-aware rectangle overlap;
- negative monitor origins;
- vertical work-area clamping;
- stable account-derived window labels and caller ownership.

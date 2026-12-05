/** Observe the container (not the window) so the scene can live inside any page layout. */
export function observeResize(container, onResize) {
  if (typeof ResizeObserver === 'undefined') return () => {};
  const ro = new ResizeObserver((entries) => {
    const r = entries[0].contentRect;
    if (r.width > 0 && r.height > 0) onResize(Math.round(r.width), Math.round(r.height));
  });
  ro.observe(container);
  return () => ro.disconnect();
}

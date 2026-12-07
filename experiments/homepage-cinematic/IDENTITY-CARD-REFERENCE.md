# Identity Card — Source Audit and Prototype Notes

## Scope

This note records a technical audit of the existing public identity card and the isolated homepage implementation. The production homepage, CSS, and media are not modified.

## Existing public implementation

The production card is built in `index.html` and styled primarily in `assets/css/site.css`. Its layout uses a monochrome panel with a 1.586:1 aspect ratio, a fine grid, a scan sweep, a constellation layer, top and bottom metadata, and a large name/handle block.

The existing constellation markup contains **425 positioned star nodes**: **39 brighter points** and **386 lower-intensity points**. The point sizes, positions, pulse offsets, and timing values are retained in the prototype's local SVG. The source card also uses an external raster image; that image is deliberately not included in the prototype.

## Prototype implementation

`assets/media/identity-constellation.svg` is a self-contained vector asset. It preserves the 425 source point positions and their relative brightness. It adds **47 very low-contrast connections** between nearby bright points to make the artwork read as a constellation rather than a photographic overlay.

The card itself is HTML and CSS, not a flattened image. Its title and handle remain selectable and available to assistive technology. All artwork is served locally from the repository; no third-party image host is requested.

On fine-pointer desktop devices, the card receives a restrained pointer tilt through the shared card interaction. Touch and coarse-pointer devices stay still. Reduced-motion visitors receive a static constellation and card treatment. The vector asset contains its own reduced-motion rule as well as its normal star-pulse animation.

## Review checklist

- Confirm the constellation reads as abstract stars and links, without exposing photographic facial detail.
- Check the name and handle remain clear against the art at phone widths.
- Compare the card's visual weight with the surrounding About copy.
- Keep the prototype isolated until visual review is complete.

/* The print the public site's display type goes through.
 *
 * Mounted once, in the (site) layout. Every filter here is referenced from
 * CSS (`.ink-l`, `.ink-m`, `.ink-s`, `.boil` and every `h1` in
 * app/globals.css), which swaps between the three seeds of a size a few times
 * a second with `step-end`, so a heading looks hand-printed and alive rather
 * than smoothly wobbling.
 *
 * - **ink**: the glyph is bitten by a fine noise, sampled onto a dot grid,
 *   each dot grown back into a square and the result re-thresholded — the
 *   dotted edge of the orbit cards and the What the tech! letter. Three
 *   sizes, because the dot has to scale with the type: `l` for a hero, `m`
 *   for a page title, `s` for a section heading. The three seeds move the
 *   grid's phase as well as the noise, which is what makes it read as a
 *   reprint rather than a shimmer.
 * - **boil**: a two-pixel displacement for hairlines and drawings, the
 *   orbit's line and a room's picture.
 *
 * A server component: no state, no effect, just markup.
 */

type Size = { key: string; cell: number; grow: number; blur: number; grain: number; bite: number };

const SIZES: Size[] = [
  { key: "l", cell: 4, grow: 2, blur: 1.2, grain: 0.06, bite: 0.6 },
  { key: "m", cell: 3, grow: 1.5, blur: 0.9, grain: 0.08, bite: 0.4 },
  { key: "s", cell: 2, grow: 1, blur: 0.6, grain: 0.1, bite: 0.25 },
];

/* Where the dot sits inside its cell, per seed: the grid shifts between
   frames, so the edge reprints instead of only the noise changing. */
const PHASES = [
  [0, 0, 2, 5],
  [0.5, 0.34, 15, 16],
  [0.34, 0.67, 28, 27],
];

function InkFilter({ size, frame }: { size: Size; frame: number }) {
  const [px, py, grainSeed, slowSeed] = PHASES[frame];
  const x = Math.round(px * size.cell);
  const y = Math.round(py * size.cell);
  return (
    <filter
      id={`ink-${size.key}${frame}`}
      x="-6%"
      y="-10%"
      width="112%"
      height="120%"
      colorInterpolationFilters="sRGB"
    >
      <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves={1} seed={slowSeed} result="slow" />
      <feDisplacementMap in="SourceGraphic" in2="slow" scale={0} xChannelSelector="R" yChannelSelector="G" result="bent" />
      <feTurbulence type="fractalNoise" baseFrequency={size.grain} numOctaves={2} seed={grainSeed} result="grain" />
      <feDisplacementMap in="bent" in2="grain" scale={size.bite} xChannelSelector="R" yChannelSelector="G" result="bitten" />
      <feFlood x={x} y={y} width="1" height="1" floodColor="#000" result="dot" />
      <feOffset in="dot" dx="0" dy="0" x={x} y={y} width={size.cell} height={size.cell} result="cell" />
      <feTile in="cell" result="grid" />
      <feComposite in="bitten" in2="grid" operator="in" result="dots" />
      <feMorphology in="dots" operator="dilate" radius={size.grow} result="blocks" />
      <feGaussianBlur in="blocks" stdDeviation={size.blur} result="soft" />
      <feComponentTransfer in="soft">
        <feFuncA type="linear" slope="8" intercept="-2.8" />
      </feComponentTransfer>
    </filter>
  );
}

export default function InkDefs() {
  return (
    <svg
      aria-hidden
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
    >
      <defs>
        {SIZES.map((size) =>
          [0, 1, 2].map((frame) => <InkFilter key={`${size.key}${frame}`} size={size} frame={frame} />),
        )}
        {[3, 10, 17].map((seed, i) => (
          <filter
            key={seed}
            id={`boil${i}`}
            x="-4%"
            y="-4%"
            width="108%"
            height="108%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves={2} seed={seed} result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

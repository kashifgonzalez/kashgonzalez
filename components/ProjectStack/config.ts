/**
 * Carousel settings. Values marked (template) match the reference template.
 * Phones: a horizontal strip. Tablet and desktop (810px+): a vertical strip, as in the template.
 */
export const stackConfig = {
  /** Card shape, width ÷ height (template). */
  aspect: 1.34,
  /** Below this width the phone layout is used (template). */
  mobileBreakpoint: 810,

  /** Phone: one card in focus, neighbours bending away at the edges (template). */
  mobile: {
    width: 0.8, // share of screen width
    maxHeight: 0.5, // share of screen height
    flatSlides: 1, // how many cards sit in the undistorted centre zone
    gap: 0, // px between cards
  },

  /** Tablet/desktop: vertical strip, cards stacked top to bottom (template). */
  desktop: {
    vertical: true,
    // Same card size as the template: 53% of screen height, never wider than 62% of the width.
    width: 0.62, // max card width as a share of screen width (template)
    maxHeight: 0.53, // card height as a share of screen height (template)
    flatSlides: 1, // flat zone = the centre card (template); neighbours are squeezed and curl into the edges
    gap: 0, // px between cards (template slides butt together)
  },

  /** The edge distortion. 1 = the template component's default; these are the values the
   *  live template site uses (less squeeze, more blur and colour split). 0 turns a part off. */
  lens: { strength: 1.1, squeeze: 0.24, stretch: 0.94, blur: 3, dispersion: 1.96 },

  /** Dimmed copy of the current image behind the strip. Off, as on the live template site
   *  (plain black behind the cards); set enabled: true to bring it back. */
  background: { enabled: false, dim: 0.42, zoom: 1.12 },

  /** Loading bars and intro. Times in seconds. Matched to the template's live site (its
   *  published settings, which are faster than the component defaults). */
  loader: {
    duration: 1,
    intro: 1.5,
    cycle: 0.2, // background image swap speed while loading
    wipe: {
      whiteDelay: 0,
      photoDelay: 0.1,
      duration: 1,
      stagger: 0.04,
      drift: 0.22,
      ease: [0.76, 0, 0, 1] as [number, number, number, number], // cubic-bezier
    },
  },

  /** Project name / category lists: under the strip on phones; on tablet/desktop down the
   *  left and right edges, curving inwards towards the centre row by `indent` px a step (template). */
  lists: { gap: 26, inset: 27, marker: 14, indent: 7 },

  /** Click when a new card reaches the centre. Volume, reverb and sound come from the
   *  Work page's settings (components/work/config.ts), so both pages sound identical. */
  sound: { enabled: true },

  /** Whoosh-and-boom as the carousel opens (built in code, see tick.ts). Browsers only play
   *  it once the visitor has clicked or tapped, e.g. when coming back to the homepage. */
  introSound: { enabled: false, volume: 0.3 }, // off until the real recording arrives

  /** Scroll and drag speed multipliers (template). */
  scroll: { wheel: 1, drag: 1 },
};

export type StackConfig = typeof stackConfig;

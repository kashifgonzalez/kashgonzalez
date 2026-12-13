import type { Category } from "@/content/portfolio";

/**
 * Selected Work index settings. Values marked (template) are the reference template's own.
 * Fractions are shares of the screen width (W) or height (H).
 */
export const workConfig = {
  pad: 20, // page margin (template)
  breakpoint: 900, // below this the list stacks under the preview (template)
  phoneTop: 204, // below 810px wide: start under the stacked page header
  tabletTop: 152, // 810–899px wide: start under the menu card
  titleX: 385, // x of the page title, used for filters on smaller desktops
  tabsX: 574, // filters x (template)
  tabsY: 20, // filters y, on the header line
  descY: 130, // description y (template)
  rightColumn: 0.25, // description column, share of the inner width (template)
  columns: { name: 0.16, meta: 0.304, category: 0.424 }, // row columns, share of W (template)
  list: {
    rowHeight: 0, // 0 = 3.8% of H, between 24 and 44px (template)
    top: 0.24, // (template)
    bottom: 0.07, // (template)
    focus: 0.603, // the bright line (template)
    fade: 24, // % faded at top and bottom (template)
  },
  image: { width: 0.393, aspect: 1.34, bottom: 0.111 }, // preview (template)
  filters: {
    /** Filters show only when at least two categories have work and there are this many projects. */
    minProjects: 6,
    /** Shorter labels for the filter buttons; rows show the category itself. */
    labels: {
      "Cinematic Reel": "Reels",
      "Destination Story": "Destinations",
      Hospitality: "Hospitality",
      Photography: "Photography",
      Experience: "Experiences",
    } as Record<Category, string>,
  },
  /** Matched to the template: reverb mix = echo level, decay = seconds it rings,
   *  tone = 0 dark … 1 bright. */
  sound: { enabled: true, volume: 0.8, reverb: { mix: 0.4, decay: 1.6, tone: 0.5 }, menuVolume: 0.45 }, // menuVolume: the quieter knock when the menu opens (0 = off)
  scroll: { wheel: 1, drag: 1 },
};

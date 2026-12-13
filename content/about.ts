/**
 * ABOUT PAGE CONTENT — words and photos for /about.
 *
 * Layout mirrors the template's About page:
 *   header row     → `speciality` list (the template's "My services")
 *   left block     → `heading` + `intro` paragraphs (the template's "About me")
 *   right block    → `availableFor` list + call to action (the template's "Awards")
 *   centre         → `closing` line (where the template has its signature mark)
 *   full screen    → `portrait`, the backdrop photo
 *
 * Photos: put files in /public/media/about/ and fill in `src`, e.g.
 *   portrait: { ...media("about/portrait", "Kash filming on a cliff path at sunrise"), focus: "50% 40%" }
 * (names come from npm run media, see MEDIA.md)
 * A landscape (roughly 16:9) photo suits the full-screen backdrop best; `focus` keeps the
 * important part (usually the face) in view when the screen crops it.
 *
 * Only write what is true: no years of experience, country counts, clients or awards.
 */
import { media } from "./media";
import type { MediaAsset } from "./portfolio";
import { cta as menuCta } from "./site";

type Backdrop = MediaAsset & {
  /** CSS object-position, e.g. "50% 30%" keeps the upper middle in view. */
  focus?: string;
};

export const about = {
  heading: "Behind the lens.",
  intro: [
    "Hey, I’m Kash. I’m a travel content creator and visual storyteller based in the UK, drawn to the beauty of new places, different cultures and the moments that make an experience memorable.",
    "Through cinematic videography and photography, I aim to capture not just what a place looks like, but what it feels like to be there.",
  ],

  speciality: {
    label: "Speciality",
    items: ["Cinematic travel video", "Travel photography", "Visual storytelling"],
  },

  availableFor: {
    label: "Available for",
    items: ["Travel", "Hospitality", "Destinations", "Experiences", "Lifestyle"],
  },

  closing: ["Always curious.", "Always exploring.", "Always creating."],

  /** Quiet invitation under "Available for". Set to null to hide it. */
  cta: {
    lead: "Let’s create something worth remembering.",
    label: "Get in touch",
    // The Contact page (same destination as the menu card's "Start a project").
    href: menuCta.href,
  } as { lead: string; label: string; href: string } | null,

  /** Full-screen backdrop: the main portrait of Kash. Empty src = labelled placeholder. */
  portrait: {
    ...media("about/portrait", "Kash Gonzalez smiling at a railing in front of a large waterfall"),
    focus: "62% 40%", // keeps Kash in view when the screen is narrower than the photo
  } as Backdrop,

  /**
   * Optional extra photos: candid travel shots and behind-the-scenes of Kash filming.
   * When any of these have a real `src`, the backdrop slowly crossfades between the
   * portrait and them (every `cycleSeconds`). Leave empty to show the portrait only.
   *   media("about/bts-01", "Kash launching a drone above a lake")
   */
  candid: [] as Backdrop[],
  behindTheScenes: [] as Backdrop[],
  cycleSeconds: 7,

  /** Darkens the backdrop so the text stays readable over bright photos (0 = none). */
  shade: 0.45, // daylight portrait: a little more dimming keeps the text readable
};

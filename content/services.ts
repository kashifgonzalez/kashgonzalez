/**
 * SERVICES PAGE CONTENT — edit the words, order and backdrop media here.
 *
 * Numbers (01, 02…) come from the order of `items`, so reordering renumbers automatically.
 * `media` is the full-screen backdrop shown while a service is hovered or tapped. Leave `src`
 * empty for a labelled placeholder; later swap in real footage or photos, e.g.
 *   media: media("services/cinematic-ugc-video", "Short reel being filmed on a beach")
 *   media: media("projects/lisbon/photo-03", "Hotel terrace at sunset")   (reusing a project file)
 * (names come from npm run media, see MEDIA.md)
 *
 * These are creative offerings, not claims of past client work: keep it that way until
 * there are real collaborations to show.
 */
import type { MediaAsset } from "./portfolio";
import { cta as menuCta } from "./site";

export type Service = {
  title: string;
  description: string;
  /** Optional backdrop for this service. */
  media?: MediaAsset;
};

const placeholder = (name: string): MediaAsset => ({
  type: "image",
  src: "",
  width: 1920,
  height: 1080,
  alt: "",
  label: `Placeholder · ${name}`,
});

export const services = {
  heading: "Let’s bring your story to life.",
  intro:
    "I create cinematic, visually engaging content that captures the essence of a place, an experience or a brand, helping audiences imagine themselves there.",

  items: [
    {
      title: "Cinematic UGC & Short Form Video",
      description:
        "Immersive, visually engaging videos designed for social media, brand storytelling and digital marketing.",
      media: placeholder("Short form video"),
    },
    {
      title: "Travel & Lifestyle Photography",
      description:
        "Thoughtfully captured imagery that brings destinations, spaces, products and experiences to life.",
      media: placeholder("Photography"),
    },
    {
      title: "Hospitality & Property Showcases",
      description:
        "Visual content that captures the atmosphere, details and unique character of hotels, resorts and holiday rentals.",
      media: placeholder("Hospitality"),
    },
    {
      title: "Destination & Experience Storytelling",
      description: "Cinematic content that inspires audiences to discover new places, cultures and experiences.",
      media: placeholder("Destinations"),
    },
  ] satisfies Service[],

  /** Quiet call to action under the introduction. Set `cta` to null to hide it. */
  cta: {
    lead: "Have something in mind? Let’s create together.",
    label: "Get in touch",
    // The Contact page (same destination as the menu card's "Start a project").
    href: menuCta.href,
  } as { lead: string; label: string; href: string } | null,
};

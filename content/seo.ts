/**
 * SEARCH & SHARING TEXT: page titles, descriptions and the social sharing image.
 *
 * None of this text appears on the pages themselves. It's what Google shows in results and
 * what WhatsApp, LinkedIn, Facebook, iMessage etc. show in link previews. Keep titles under
 * about 60 characters and descriptions under about 160, and only describe real work.
 *
 * The site address and the "allow search engines" switch are environment settings, not
 * edited here: see lib/seo.ts and README → "Domain & search engines".
 */

export const seo = {
  /** Full name for search engines and structured data. The site itself shows "Kash Gonzalez". */
  fullName: "Kashif Gonzalez",
  /** The short name the site uses. Search engines are told both names belong to the same person. */
  alternateName: "Kash Gonzalez",

  /** Link-preview image, 1200 × 630 px. Replace the file in /public/social/ with the final
   *  image (same name), or change the path here. */
  shareImage: {
    src: "/social/share-1200x630.jpg",
    width: 1200,
    height: 630,
    alt: "Kashif Gonzalez: Travel Content Creator & Visual Storyteller, United Kingdom",
  },

  pages: {
    home: {
      title: "Kashif Gonzalez | Travel Content Creator & Visual Storyteller",
      description:
        "UK based travel content creator specialising in cinematic videography, photography and visual storytelling for travel, hospitality and lifestyle brands.",
    },
    work: {
      title: "Selected Work: Travel Video & Photography",
      description:
        "Cinematic travel videography and travel photography by Kashif Gonzalez: destinations, hospitality and experiences, captured to show what a place feels like.",
    },
    services: {
      title: "Services: Travel UGC & Hospitality Content",
      description:
        "Cinematic travel UGC and short form video, hotel and hospitality content, travel and lifestyle photography, and destination storytelling for brands.",
    },
    about: {
      title: "About: UK Travel Content Creator",
      description:
        "Kashif (Kash) Gonzalez is a UK based travel content creator and visual storyteller, capturing places through cinematic videography and photography.",
    },
    contact: {
      title: "Contact: Collaborations & Enquiries",
      description:
        "Get in touch with Kashif Gonzalez about travel, hospitality, destination and lifestyle content collaborations. Enquire online or by email.",
    },
  },
};

/**
 * Creator details used across the site.
 * Edit these values to change the name, role, contact links and navigation everywhere.
 */
import { media } from "./media";

export const site = {
  name: "Kash Gonzalez",
  role: "Travel Content Creator & Visual Storyteller",
  location: "United Kingdom",
  websiteCreditUrl: "https://sairahgonzalez.links.oplex.ai/websites.html",
  email: "kashifgonzalez@gmail.com",
  instagram: "https://www.instagram.com/kashprod_/",
  /** Shown in the small square in the top-left card. Leave src empty to show a placeholder.
   *  With real media: portrait: media("about/portrait-square", "Portrait of Kash Gonzalez") */
  portrait: media("about/portrait-square", "Portrait of Kash Gonzalez") as { src: string; alt: string; srcSet?: string },
  description:
    "Kash Gonzalez is a UK-based travel content creator and visual storyteller, making cinematic travel footage and photography for hotels, resorts, destinations and travel brands.",
};

export type NavItem = { label: string; href: string };

export const nav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Work", href: "/work" },
  { label: "Services", href: "/services" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

/** The quiet call to action in the menu card (same slot as the template's "Start a project"). */
export const cta: NavItem = {
  label: "Start a project",
  href: "/contact",
};

export const socials: NavItem[] = [
  { label: "Instagram", href: site.instagram },
  { label: "Email", href: `mailto:${site.email}` },
];

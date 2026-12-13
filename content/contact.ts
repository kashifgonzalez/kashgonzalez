/**
 * CONTACT PAGE CONTENT — words for /contact and the enquiry form.
 *
 * Layout mirrors the template's Contact page:
 *   left column  → `details` (the template's Direct / Social / Response / Status)
 *   panel        → `heading`, `intro`, then the numbered enquiry form
 *
 * Email delivery is set up with environment variables, not here: see README → "Contact form".
 */
import { site } from "./site";

export const projectTypes = [
  "Cinematic UGC & Video",
  "Travel & Lifestyle Photography",
  "Hospitality & Property Content",
  "Destination & Experience Content",
  "Other",
] as const;

export type ProjectType = (typeof projectTypes)[number];

export const contact = {
  heading: "Let’s create something together.",
  intro: "Have a destination, experience or story you’d love to bring to life? I’d love to hear from you.",
  /** Small muted label at the panel's top right (the template's "No. 001"). */
  panelMeta: "No. 001",

  details: {
    email: { label: "Direct", value: site.email, href: `mailto:${site.email}` },
    social: { label: "Social", value: "Instagram", href: site.instagram },
    based: { label: "Based", value: "In the UK" },
    status: { label: "Status", value: "Open to collaborations worldwide" },
  },

  form: {
    name: { label: "Full name", placeholder: "Your name" },
    company: { label: "Company", placeholder: "Brand or company name (optional)" },
    email: { label: "Email", placeholder: "you@brand.com" },
    projectType: { label: "Project type", placeholder: "Choose one (optional)" },
    message: { label: "Message", placeholder: "Tell me about your project" },
    submit: "Send enquiry",
    hintIncomplete: "Fill in 01, 03 and 05",
    hintReady: "Ready to send",
    sending: "Sending…",
    success: "Thank you. Your enquiry has been sent, I’ll be in touch soon.",
    error: "Something went wrong and your enquiry wasn’t sent. Please try again or email me directly.",
    notConfigured: "The form isn’t connected to email yet. Please email me directly instead.",
  },
};

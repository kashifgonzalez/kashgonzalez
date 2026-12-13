import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { coverOf, getProject, projects, stillAt } from "@/content/portfolio";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ProjectView } from "@/components/work/ProjectView";
import styles from "./page.module.css";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  // Only the project's own details: title, category, destination and description if given.
  const where = p.destination ? `, ${p.destination}` : "";
  const cover = coverOf(p);
  const still = p.placeholder ? "" : stillAt(cover, 1200);
  return pageMetadata({
    title: `${p.title}${where}: ${p.category}`,
    description:
      p.description ?? `${p.category}${where} by ${seo.fullName}, UK based travel content creator and visual storyteller.`,
    path: `/work/${p.slug}`,
    image: still ? { src: still, alt: cover.alt || p.title } : undefined,
    // Placeholder entries are stand-ins, not finished work: never shown in search results.
    noindex: !!p.placeholder,
  });
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  return (
    <main className={styles.page}>
      <SiteHeader title={project.title} crumb={{ label: "Selected Work", href: "/work" }} />
      <span id="content" className="skip-target" tabIndex={-1} />
      <ProjectView project={project} />
      <SiteFooter />
    </main>
  );
}

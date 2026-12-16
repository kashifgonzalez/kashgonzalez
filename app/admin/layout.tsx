import type { Metadata } from "next";
import styles from "./admin.module.css";

// Never in search results, never cached by browsers or CDNs.
export const metadata: Metadata = {
  title: { absolute: "Admin | Kashif Gonzalez" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.root}>{children}</div>;
}

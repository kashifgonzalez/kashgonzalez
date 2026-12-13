import type { CSSProperties } from "react";
import { contact } from "@/content/contact";
import { LetterSwap } from "@/components/LetterSwap";
import { Rail, railHost } from "@/components/Rail";
import { ContactForm } from "./ContactForm";
import { GrainField } from "./GrainField";
import styles from "./Contact.module.css";

const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/**
 * The template's Contact page: drifting grain backdrop, contact details in the menu-card
 * column, and the numbered enquiry "brief" panel beside it.
 */
export function ContactView() {
  const { details } = contact;
  return (
    <div className={styles.page}>
      <GrainField className={styles.grain} />

      <div className={styles.scroll}>
        <div className={styles.layout}>
          <section className={`${styles.panel} ${styles.enter}`} style={delay(0.2)} aria-labelledby="contact-heading">
            <header className={styles.panelHead}>
              <div>
                <h2 id="contact-heading">{contact.heading}</h2>
                <p className={styles.muted}>{contact.intro}</p>
              </div>
              <p className={`${styles.muted} ${styles.meta}`} aria-hidden="true">
                {contact.panelMeta}
              </p>
            </header>
            <ContactForm />
          </section>

          <dl className={styles.details}>
            <div className={styles.enter} style={delay(0.35)}>
              <dt className={styles.muted}>{details.email.label}</dt>
              <dd>
                <a href={details.email.href} className={railHost}>
                  <LetterSwap text={details.email.value} />
                  <Rail />
                </a>
              </dd>
            </div>
            <div className={styles.enter} style={delay(0.42)}>
              <dt className={styles.muted}>{details.social.label}</dt>
              <dd>
                <a href={details.social.href} target="_blank" rel="noopener noreferrer" className={railHost}>
                  <LetterSwap text={details.social.value} />
                  <Rail />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </dd>
            </div>
            <div className={styles.enter} style={delay(0.49)}>
              <dt className={styles.muted}>{details.based.label}</dt>
              <dd>{details.based.value}</dd>
            </div>
            <div className={styles.enter} style={delay(0.56)}>
              <dt className={styles.muted}>{details.status.label}</dt>
              <dd className={styles.status}>
                <span className={styles.dot} aria-hidden="true" />
                {details.status.value}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

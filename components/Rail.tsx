import styles from "./Rail.module.css";

/**
 * The template's hover underline: a 1px line that wipes in, out and in again under a link
 * when it is hovered or keyboard-focused. Place it as the last child of a link or button.
 */
export function Rail() {
  return (
    <span className={styles.line} aria-hidden="true">
      <span className={styles.rail}>
        <span />
        <span />
        <span />
        <span />
      </span>
    </span>
  );
}

export const railHost = styles.host;

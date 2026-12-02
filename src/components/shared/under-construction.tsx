import Link from "next/link";
import { Icon, type IconName } from "./icon";
import { PageHeader } from "./page-header";
import styles from "./under-construction.module.css";

export function UnderConstruction({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: IconName;
}) {
  return (
    <div className={styles.workspace}>
      <PageHeader title={title} />
      <section className={styles.panel} aria-labelledby="construction-title">
        <div className={styles.illustration} aria-hidden="true">
          <div className={styles.glyph}>
            <Icon name={icon} size={56} />
          </div>
        </div>
        <div className={styles.content}>
          <h2 id="construction-title">Under construction</h2>
          <p>{description}</p>
          <Link href="/" prefetch={false} className={styles.dashboard}>
            <Icon name="dashboard" size={18} />
            Back to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}

import Link from 'next/link';
import type { TemplateCard } from '@/lib/db/queries';
import { isAiPicture } from '@/lib/db/pictures';
import { MEDIUMS } from '@/lib/plan';
import styles from './site.module.css';

const mediumLabel = (id: string) => MEDIUMS.find((medium) => medium.id === id)?.label ?? id;

export function TemplateGrid({ templates, showPrivacy = false }: { templates: TemplateCard[]; showPrivacy?: boolean }) {
  return (
    <div className={styles.grid}>
      {templates.map((template) => (
        <Link key={template.id} href={`/t/${template.id}`} className={styles.card}>
          {template.conceptUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.cardImage} src={template.conceptUrl} alt={template.title} loading="lazy" />
          ) : (
            <div className={styles.cardPlaceholder}>image unavailable</div>
          )}
          <div className={styles.cardTitle}>{template.title}</div>
          <div className={styles.cardMeta}>
            <span>{[template.makerUsername && `@${template.makerUsername}`, mediumLabel(template.medium), template.difficulty, isAiPicture(template.concept_path) && 'AI-generated'].filter(Boolean).join(' · ')}</span>
            {showPrivacy && !template.is_public && <span className={styles.privateTag}>private</span>}
          </div>
        </Link>
      ))}
    </div>
  );
}

import { CopyButton, HandNote, PaintTin } from '@/components/studio';
import type { NumberedColor } from '@/lib/paintByNumber';
import { MIX_NOTE } from '@/lib/paintByNumber/mixes';
import { shoppingListText, type ShoppingItem } from '@/lib/shopping';
import styles from './Workspace.module.css';

/** A color in the key, named by the mix to start from. */
export type KeyColor = NumberedColor & { name: string };

/** "1 area", "2 areas". */
export const plural = (amount: number, word: string) => `${amount} ${word}${amount === 1 ? '' : 's'}`;

export const shareLabel = (share: number) => (share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`);

/** The numbered tin, the key, and the tubes to buy. */
export function NumberedPaints({ title, colors, tubes }: { title: string; colors: KeyColor[]; tubes: ShoppingItem[] }) {
  if (!colors.length) return <HandNote>mixing the paints…</HandNote>;
  return (
    <>
      <PaintTin colors={colors} label={`${plural(colors.length, 'color')} · ${plural(tubes.length, 'tube')}`} numbered />
      <ol className={`${styles.shares} ${styles.key}`} aria-label="Paint key">
        {colors.map(({ number, hex, name, share }) => (
          <li key={number}>
            <b>{number}</b>
            <span className={styles.dot} style={{ background: hex }} aria-hidden="true" />
            <span className={styles.shareName}>{name}</span>
            <i>{shareLabel(share)}</i>
          </li>
        ))}
      </ol>
      <p className={styles.printNote}>{MIX_NOTE}</p>
      <h2 className={`${styles.lbl} ${styles.tubesTitle}`}>Tubes to buy</h2>
      <ul className={styles.shares}>
        {tubes.map(({ name, code, shopUrl }) => (
          <li key={name}>
            <span className={styles.shareName}>
              <a className={styles.shop} href={shopUrl} target="_blank" rel="noopener noreferrer" title={`Find ${name} at Michaels`}>{name}</a>
              {code && <small className={styles.code} title="Pigment code printed on the tube">{code}</small>}
            </span>
          </li>
        ))}
      </ul>
      <CopyButton className={styles.copyList} text={shoppingListText(title, tubes)} label="Copy shopping list">copy shopping list</CopyButton>
    </>
  );
}

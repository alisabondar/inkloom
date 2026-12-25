import { memo } from 'react';
import type { NumberedPicture } from '@/lib/paintByNumber';
import { placeNumbers } from '@/lib/paintByNumber/numbers';
import { BASELINE, OUTLINE } from './numberedArt';
import styles from './Workspace.module.css';

/** In picture pixels, so about 12 on a full-size sheet. True scale would be too small to read on a screen. */
const SCREEN_FONT = 17;

/** The outlines and numbers, drawn as shapes so they stay sharp when you zoom in. */
export const NumberedSheet = memo(function NumberedSheet({ picture, overPicture }: { picture: NumberedPicture; overPicture: boolean }) {
  return (
    <svg className={`${styles.layerImg} ${styles.numbers} ${overPicture ? styles.numbersOverPicture : ''}`} viewBox={`0 0 ${picture.width} ${picture.height}`} aria-hidden="true">
      <path d={picture.borders.map((border) => border.d).join('')} strokeWidth={OUTLINE} />
      {placeNumbers(picture, SCREEN_FONT).map(({ number, x, y, fontSize }, i) => (
        <text key={i} x={x} y={(y + fontSize * BASELINE).toFixed(1)} style={{ fontSize: `${fontSize.toFixed(1)}px`, strokeWidth: fontSize / 4 }}>{number}</text>
      ))}
    </svg>
  );
});

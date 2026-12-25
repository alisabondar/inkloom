import { memo } from 'react';
import type { NumberedPicture } from '@/lib/paintByNumber';
import { placeNumbers, type PlacedNumber } from '@/lib/paintByNumber/numbers';
import { BASELINE, OUTLINE } from './numberedArt';
import styles from './Workspace.module.css';

/** In picture pixels, so about 12 on a full-size sheet. True scale would be too small to read on a screen. */
const SCREEN_FONT = 17;

const round = (value: number) => Number(value.toFixed(1));

/** The numbers as SVG text. `strokeWidth` only shows where the styles give the text an edge. */
export const NumberLabels = ({ numbers }: { numbers: PlacedNumber[] }) => numbers.map(({ number, x, y, fontSize }, i) => {
  const size = round(fontSize);
  return <text key={i} x={x} y={round(y + size * BASELINE)} fontSize={size} strokeWidth={round(size / 4)}>{number}</text>;
});

/** The outlines and numbers, drawn as shapes so they stay sharp when you zoom in. */
export const NumberedSheet = memo(function NumberedSheet({ picture, overPicture }: { picture: NumberedPicture; overPicture: boolean }) {
  return (
    <svg className={`${styles.layerImg} ${styles.numbers} ${overPicture ? styles.numbersOverPicture : ''}`} viewBox={`0 0 ${picture.width} ${picture.height}`} aria-hidden="true">
      <path d={picture.borders.map((border) => border.d).join('')} strokeWidth={OUTLINE} />
      <NumberLabels numbers={placeNumbers(picture, SCREEN_FONT)} />
    </svg>
  );
});

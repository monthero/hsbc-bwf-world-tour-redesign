import { clsx } from 'clsx';
import type { CSSProperties, FC, Ref } from 'react';

import { IconTrophy } from '~/components/ui';

import type { Bracket, DimTest } from './bracket';
import { DrawBox } from './DrawBox';

import classes from './Draw.module.css';

const FINALS_AVATAR = 52;
const FINALS_AVATAR_COMPACT = 36;

export const BracketView: FC<{
  bracket: Bracket;
  onOpen: (id: string) => void;
  snap?: boolean;
  dim?: DimTest;
  ref?: Ref<HTMLDivElement>;
}> = ({ bracket, onOpen, snap, dim, ref }) => {
  const { event, grand, gap, columns, height, boxHeight } = bracket;
  const compactAvatar = snap ? FINALS_AVATAR_COMPACT : FINALS_AVATAR;
  const avatar = grand ? compactAvatar : 0;
  return (
    <div ref={ref} className={clsx(classes.scroller, snap && classes.snap, grand && classes.grand)}>
      <div className={classes.grid} style={{ '--cols': columns.length, '--gap': `${gap}px` } as CSSProperties}>
        {columns.map((col) => (
          <div key={col.id} className={classes.column}>
            <div className={classes.head} data-active={col.active || undefined}>
              <span className={classes.headDay}>{col.day}</span>
              <span className={classes.headLabel}>
                {grand && col.id === 'F' && <IconTrophy className={classes.trophy} aria-hidden />}
                {col.label}
              </span>
            </div>
            <div className={classes.body} style={{ height }}>
              {col.paths.length > 0 && (
                <svg className={classes.svg} width={gap} height={height} viewBox={`0 0 ${gap} ${height}`}>
                  {col.paths.map((p) => (
                    <path key={p.key} d={p.d} data-win={p.win || undefined} />
                  ))}
                </svg>
              )}
              {col.boxes.map((b, j) => (
                <div
                  key={b.key}
                  className={classes.slot}
                  style={{ top: (col.ys[j] ?? 0) - boxHeight / 2, height: boxHeight }}
                >
                  <DrawBox box={b} event={event} dimmed={!!dim?.(b.teams)} avatar={avatar} onOpen={onOpen} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

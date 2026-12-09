import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Pagination } from '@mantine/core';
import { memo, useCallback, type CSSProperties, type FC } from 'react';

import { IconBack, IconNext } from '~/components/ui';
import { formatNumber } from '~/utils/format';

import classes from './Pager.module.css';

const PAIRS_RANGE = msg({
  message: '{from}–{to} of {total, plural, one {# pair} other {# pairs}}',
  comment: 'Ranking list pages: the pairs shown on this page, e.g. “51–100 of 355 pairs”',
});

const PLAYERS_RANGE = msg({
  message: '{from}–{to} of {total, plural, one {# player} other {# players}}',
  comment: 'Ranking list pages: the players shown on this page, e.g. “51–100 of 293 players”',
});

const CLASS_NAMES = { root: classes.pages, control: classes.control, dots: classes.dots };

const PreviousIcon: FC<{ style?: CSSProperties }> = ({ style }) => <IconBack style={style} />;
const NextIcon: FC<{ style?: CSSProperties }> = ({ style }) => <IconNext style={style} />;

export const Pager = memo<{
  page: number;
  size: number;
  total: number;
  doubles: boolean;
  compact: boolean;
  onChange: (page: number) => void;
}>(({ page, size, total, doubles, compact, onChange }) => {
  const { t, i18n } = useLingui();
  const pages = Math.ceil(total / size);
  const getItemProps = useCallback(
    (n: number) => ({
      'aria-label': t({
        message: `Page ${n}`,
        comment: 'Accessible label of a page number button in the ranking list',
      }),
      'aria-current': n === page ? ('page' as const) : undefined,
    }),
    [t, page],
  );
  const getControlProps = useCallback(
    (control: 'first' | 'previous' | 'last' | 'next') => ({
      'aria-label':
        control === 'next' || control === 'last'
          ? t({ message: 'Next page', comment: 'Accessible label of the next page button in the ranking list' })
          : t({
              message: 'Previous page',
              comment: 'Accessible label of the previous page button in the ranking list',
            }),
    }),
    [t],
  );
  if (pages <= 1) return null;
  const values = {
    from: formatNumber((page - 1) * size + 1),
    to: formatNumber(Math.min(page * size, total)),
    total,
  };
  return (
    <nav
      className={classes.pager}
      aria-label={t({
        message: 'Ranking pages',
        comment: 'Accessible label of the page controls below the ranking list',
      })}
    >
      <span className={classes.range}>{i18n._({ ...(doubles ? PAIRS_RANGE : PLAYERS_RANGE), values })}</span>
      <Pagination
        total={pages}
        value={page}
        onChange={onChange}
        siblings={compact ? 0 : 1}
        gap={4}
        radius="xl"
        classNames={CLASS_NAMES}
        previousIcon={PreviousIcon}
        nextIcon={NextIcon}
        getItemProps={getItemProps}
        getControlProps={getControlProps}
      />
    </nav>
  );
});

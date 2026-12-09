import { Trans, useLingui } from '@lingui/react/macro';
import { VisuallyHidden } from '@mantine/core';
import { clsx } from 'clsx';
import { memo, useMemo, type FC } from 'react';

import { AvatarGroup, QualifyLine, QualifyMark, RankedNames, RankValue } from '~/components/player';
import { Tip } from '~/components/ui';
import { QUALIFY_PER_COUNTRY, QUALIFY_SPOTS } from '~/constants';
import { useFinalsCity } from '~/hooks/useTournaments';
import type { RankRow } from '~/types';
import { formatNumber } from '~/utils/format';

import { Movement } from './Movement';

import classes from './RankingList.module.css';
import utils from '~/styles/utils.module.css';

const CutoffRow: FC<{ columns: number; capped: boolean }> = ({ columns, capped }) => {
  const city = useFinalsCity();
  const { t } = useLingui();
  const spots = QUALIFY_SPOTS;
  const quota = QUALIFY_PER_COUNTRY;
  let label = t({
    message: `Qualification line · top ${spots} to the Finals`,
    comment: 'Divider in the Race to Finals list: players above it qualify for the World Tour Finals',
  });
  if (capped) {
    label = t({
      message: `Qualification line · ${spots} qualify, max. ${quota} per country`,
      comment:
        'Divider in the Race to Finals list: the players above it qualify for the World Tour Finals. It sits below 8th place because some players in the top 8 are left out by the limit per country',
    });
  } else if (city) {
    label = t({
      message: `Qualification line · top ${spots} to the Finals in ${city}`,
      comment: 'Divider in the Race to Finals list: players above it qualify for the World Tour Finals in this city',
    });
  }
  return (
    <tr className={classes.cutoff}>
      <td colSpan={columns}>
        <QualifyLine label={label} />
      </td>
    </tr>
  );
};

const CHANGE_HEADER = (
  <Trans comment="Rankings table column: places gained or lost since last week">Change since last week</Trans>
);

const columnsOf = (played: boolean) => (played ? 5 : 4);

const isBlocked = (r: RankRow) => r.qualify === 'blocked';

const Row = memo<{
  row: RankRow;
  wide: boolean;
  played: boolean;
  cutoff: boolean;
  capped: boolean;
}>(({ row, wide, played, cutoff, capped }) => {
  return (
    <>
      <tr className={classes.row} data-qualify={row.qualify ?? undefined}>
        <td className={clsx(utils.num, classes.rank)}>
          <RankValue value={row.rank} />
        </td>
        <td className={classes.move}>
          <Movement change={row.change} isNew={row.isNew} />
        </td>
        <td className={classes.who}>
          <span className={classes.whoInner}>
            {wide && <AvatarGroup players={row.players} size={32} crop={96} className={classes.avatars} />}
            <RankedNames players={row.players} truncate className={classes.names} />
            <QualifyMark
              qualified={row.qualify === 'qualified'}
              blocked={row.qualify === 'blocked'}
              rank={row.rank}
              long={wide}
            />
          </span>
        </td>
        {played && <td className={clsx(utils.num, classes.played)}>{row.tournaments ?? '—'}</td>}
        <td className={clsx(utils.num, classes.points)}>{formatNumber(row.points)}</td>
      </tr>
      {cutoff && <CutoffRow columns={columnsOf(played)} capped={capped} />}
    </>
  );
});

export const RankingList = memo<{
  rows: readonly RankRow[];
  caption: string;
  doubles: boolean;
  wide: boolean;
  played: boolean;
  showCutoff: boolean;
}>(({ rows, caption, doubles, wide, played, showCutoff }) => {
  const capped = useMemo(() => showCutoff && rows.some(isBlocked), [rows, showCutoff]);
  return (
    <table className={classes.table}>
      <VisuallyHidden component="caption">{caption}</VisuallyHidden>
      <thead className={classes.head}>
        <tr>
          <th scope="col" className={classes.rank}>
            <Trans comment="Rankings table column: ranking position">Rank</Trans>
          </th>
          <th scope="col" className={classes.move}>
            <VisuallyHidden>{CHANGE_HEADER}</VisuallyHidden>
          </th>
          <th scope="col" className={classes.who}>
            {doubles ? (
              <Trans comment="Rankings table column: the doubles pair">Pair</Trans>
            ) : (
              <Trans comment="Rankings table column: the player">Player</Trans>
            )}
          </th>
          {played && (
            <Tip
              label={
                <Trans comment="Tooltip of the Tournaments column in the rankings table">Tournaments played</Trans>
              }
            >
              <th scope="col" className={classes.played}>
                <Trans comment="Rankings table column: number of tournaments played">Tournaments</Trans>
              </th>
            </Tip>
          )}
          <th scope="col" className={classes.points}>
            <Trans context="ranking" comment="Rankings table column: ranking points">
              Points
            </Trans>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <Row key={r.key} row={r} wide={wide} played={played} cutoff={showCutoff && r.cutoff} capped={capped} />
        ))}
      </tbody>
    </table>
  );
});

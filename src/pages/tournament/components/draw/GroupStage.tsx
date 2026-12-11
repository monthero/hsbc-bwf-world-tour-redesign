import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { Collapse, VisuallyHidden } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { clsx } from 'clsx';
import { memo, useMemo, type CSSProperties, type FC, type ReactNode } from 'react';

import type { MediaItem } from '~/api/schemas';
import { followMark } from '~/components/follow';
import { TeamPlayers } from '~/components/match';
import { IconCheck, IconClose, IconExpand, LiveDot, SectionTitle, Tip } from '~/components/ui';
import type { EventCode } from '~/types';
import { formatDiff, formatNumber, formatRecord } from '~/utils/format';
import { isDoubles } from '~/utils/matches';

import { MatchCard } from '../matches/MatchCard';
import type { DimTest } from './bracket';
import { ADVANCE, explainGroup, type Group, type GroupReason, type GroupRow, type GroupStatus } from './groups';

import draw from './Draw.module.css';
import classes from './Groups.module.css';
import utils from '~/styles/utils.module.css';

const STATUS_LABELS = {
  through: msg({
    message: 'Through to the semi-finals',
    comment: 'World Tour Finals group table: this player or pair is sure to finish in the top 2 of the group',
  }),
  out: msg({
    message: 'Out · can no longer reach the semi-finals',
    comment: 'World Tour Finals group table: this player or pair can no longer finish in the top 2 of the group',
  }),
  withdrawn: msg({
    message: 'Withdrew · their group results don’t count',
    comment:
      'World Tour Finals group table: this player or pair retired or gave a walkover, so all their group matches are left out of the table',
  }),
} as const;

const GROUP_TITLE = msg({
  message: 'Group {id}',
  comment: 'Heading of a World Tour Finals group of four, e.g. Group A',
});

const NONE = '—';

const ColLabel: FC<{ full: ReactNode; short: ReactNode }> = ({ full, short }) => (
  <>
    <span className={classes.full}>{full}</span>
    <span className={classes.short} aria-hidden>
      {short}
    </span>
  </>
);

interface GroupProps {
  event: EventCode;
  replays?: ReadonlyMap<string, MediaItem>;
  onOpen: (id: string) => void;
  dim?: DimTest;
}

const RankCell: FC<{ rank: number; status: GroupStatus }> = ({ rank, status }) => {
  const { i18n } = useLingui();
  const place = status === 'withdrawn' ? NONE : formatNumber(rank);
  if (!status) return <span className={classes.rankMark}>{place}</span>;
  const label = i18n._(STATUS_LABELS[status]);
  return (
    <Tip label={label} tap>
      <span className={classes.rankMark}>
        {place}
        <VisuallyHidden>{label}</VisuallyHidden>
      </span>
    </Tip>
  );
};

const StandingRow = memo<{ row: GroupRow; rank: number; event: EventCode; below: boolean }>(
  ({ row, rank, event, below }) => {
    const { t } = useLingui();
    const counted = row.status !== 'withdrawn';
    const diff = formatDiff(row.pointsWon - row.pointsLost);
    return (
      <tr className={classes.row} data-status={row.status ?? undefined} data-below={below || undefined}>
        <td className={clsx(utils.num, classes.rank)}>
          <RankCell rank={rank} status={row.status} />
        </td>
        <td className={classes.team}>
          <TeamPlayers
            players={row.team.players}
            seed={row.team.seed}
            event={event}
            flag="xs"
            truncate
            mark={followMark}
            end={
              row.live && (
                <Tip label={t({ message: 'Playing now', comment: 'Group table: this player or pair is on court now' })}>
                  <span className={classes.live}>
                    <LiveDot pulse />
                  </span>
                </Tip>
              )
            }
          />
        </td>
        <td className={clsx(utils.num, classes.stat)}>{counted ? formatRecord(row.won, row.lost) : NONE}</td>
        <td className={clsx(utils.num, classes.stat)}>{counted ? formatRecord(row.gamesWon, row.gamesLost) : NONE}</td>
        {counted ? (
          <>
            <Tip
              label={t({
                message: `Point difference: ${diff}`,
                comment: 'Group table tooltip on the points won–lost, e.g. "Point difference: +21"',
              })}
            >
              <td className={clsx(utils.num, classes.stat, classes.points)}>
                {formatRecord(row.pointsWon, row.pointsLost)}
              </td>
            </Tip>
            <td className={clsx(utils.num, classes.stat, classes.diff)}>{diff}</td>
          </>
        ) : (
          <>
            <td className={clsx(utils.num, classes.stat, classes.points)}>{NONE}</td>
            <td className={clsx(utils.num, classes.stat, classes.diff)}>{NONE}</td>
          </>
        )}
      </tr>
    );
  },
);

const ReasonLine: FC<{ reason: GroupReason }> = ({ reason: { row, name, parts } }) => {
  const { i18n } = useLingui();
  return (
    <li className={classes.reason} data-status={row.status ?? undefined}>
      <span className={classes.reasonMark}>
        {row.status === 'through' && <IconCheck size={14} />}
        {(row.status === 'out' || row.status === 'withdrawn') && <IconClose size={14} />}
        {row.status && <VisuallyHidden>{i18n._(STATUS_LABELS[row.status])}</VisuallyHidden>}
      </span>
      <span className={classes.reasonName}>{name}</span>
      <span className={classes.reasonParts}>
        {parts.map((p) => (
          <span key={p}>{p}</span>
        ))}
      </span>
    </li>
  );
};

const colStyle = (col: number) => ({ '--col': col }) as CSSProperties;

const GroupTable = memo<{ group: Group; event: EventCode; col: number }>(({ group, event, col }) => {
  const { t, i18n } = useLingui();
  const reasons = useMemo(() => (group.complete ? explainGroup(group, i18n) : []), [group, i18n]);
  return (
    <section className={clsx(utils.card, classes.card)} style={colStyle(col)}>
      <h3 className={classes.title}>{i18n._({ ...GROUP_TITLE, values: { id: group.id } })}</h3>
      <table className={classes.table} data-complete={group.complete || undefined}>
        <thead>
          <tr>
            <th
              scope="col"
              className={classes.rank}
              aria-label={t({
                message: 'Place',
                context: 'group-table',
                comment: 'Group table column: place in the group',
              })}
            />
            <th scope="col" className={classes.team}>
              {isDoubles(event) ? (
                <Trans context="group-table" comment="Group table column heading for doubles pairs">
                  Pair
                </Trans>
              ) : (
                <Trans context="group-table" comment="Group table column heading for singles players">
                  Player
                </Trans>
              )}
            </th>
            <Tip label={t({ message: 'Matches won–lost', comment: 'Tooltip on the Matches column of a group table' })}>
              <th scope="col" className={classes.stat}>
                <ColLabel
                  full={
                    <Trans context="group-table" comment="Group table column, short: matches won–lost">
                      Matches
                    </Trans>
                  }
                  short={
                    <Trans
                      context="group-table"
                      comment="Group table column on phones: abbreviation of “Matches” (matches won–lost). One to three characters, as used in sports standings tables"
                    >
                      M
                    </Trans>
                  }
                />
              </th>
            </Tip>
            <Tip label={t({ message: 'Games won–lost', comment: 'Tooltip on the Games column of a group table' })}>
              <th scope="col" className={classes.stat}>
                <ColLabel
                  full={
                    <Trans context="group-table" comment="Group table column, short: games won–lost">
                      Games
                    </Trans>
                  }
                  short={
                    <Trans
                      context="group-table"
                      comment="Group table column on phones: abbreviation of “Games” (games won–lost). One to three characters, as used in sports standings tables"
                    >
                      G
                    </Trans>
                  }
                />
              </th>
            </Tip>
            <Tip label={t({ message: 'Points won–lost', comment: 'Tooltip on the Points column of a group table' })}>
              <th scope="col" className={clsx(classes.stat, classes.points)}>
                <ColLabel
                  full={
                    <Trans context="group-table" comment="Group table column, short: points won–lost">
                      Points
                    </Trans>
                  }
                  short={
                    <Trans
                      context="group-table"
                      comment="Group table column on phones: abbreviation of “Points” (points won–lost). One to three characters, as used in sports standings tables"
                    >
                      P
                    </Trans>
                  }
                />
              </th>
            </Tip>
            <Tip
              label={t({
                message: 'Point difference: points won minus points lost',
                comment: 'Tooltip on the +/− column of a group table',
              })}
            >
              <th scope="col" className={clsx(classes.stat, classes.diff)}>
                <Trans context="group-table" comment="Group table column, very short: point difference (plus/minus)">
                  +/−
                </Trans>
              </th>
            </Tip>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((row, i) => (
            <StandingRow
              key={row.team.key}
              row={row}
              rank={i + 1}
              event={event}
              below={group.started && i >= ADVANCE}
            />
          ))}
        </tbody>
      </table>
      {reasons.length > 0 && (
        <div className={classes.reasons}>
          <h4 className={classes.reasonsTitle}>
            <Trans comment="World Tour Finals group, heading above the list that says why each player or pair finished in their place, shown once all group matches are played">
              How the places were decided
            </Trans>
          </h4>
          <ul className={classes.reasonsList}>
            {reasons.map((r) => (
              <ReasonLine key={r.row.team.key} reason={r} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
});

const GroupMatches = memo<GroupProps & { group: Group; col: number }>(({ group, col, replays, onOpen, dim }) => {
  const { i18n } = useLingui();
  return (
    <section className={classes.matches} style={colStyle(col)}>
      <h3 className={classes.matchesTitle}>{i18n._({ ...GROUP_TITLE, values: { id: group.id } })}</h3>
      {group.rounds.map((r) => (
        <div key={r.id} className={classes.round}>
          <div className={clsx(draw.head, classes.roundHead)} data-active={r.active || undefined}>
            <span className={draw.headLabel}>{r.label}</span>
            <span className={draw.headDay}>{r.day}</span>
          </div>
          <div className={classes.fixtures}>
            {r.matches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                replay={replays?.get(m.id)}
                tags={false}
                dimmed={!!dim?.(m.teams)}
                onOpen={onOpen}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
});

export const GroupStage: FC<GroupProps & { groups: readonly Group[] }> = ({ groups, ...props }) => (
  <div className={clsx(classes.groups, utils.noScrollbar)}>
    {groups.map((g, i) => (
      <GroupTable key={g.id} group={g} event={props.event} col={i + 1} />
    ))}
    {groups.map((g, i) => (
      <GroupMatches key={g.id} group={g} col={i + 1} {...props} />
    ))}
  </div>
);

export const StageSection: FC<{ title: ReactNode; children: ReactNode }> = ({ title, children }) => {
  const [open, { toggle }] = useDisclosure(true);
  return (
    <section className={classes.stage}>
      <SectionTitle>
        <button type="button" className={classes.stageToggle} aria-expanded={open} onClick={toggle}>
          {title}
          <IconExpand size={16} className={utils.chevron} data-open={open || undefined} />
        </button>
      </SectionTitle>
      <Collapse expanded={open}>
        <div className={classes.stageBody}>{children}</div>
      </Collapse>
    </section>
  );
};

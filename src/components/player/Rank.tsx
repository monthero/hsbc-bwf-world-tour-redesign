import { Trans, useLingui } from '@lingui/react/macro';
import { clsx } from 'clsx';
import { memo, type FC } from 'react';

import { EventTag } from '~/components/match';
import { IconBlocked, IconCheck, IconCheckCircle, Tip } from '~/components/ui';
import { EVENT_NAMES, MOVED_IN_TIP, NOT_QUALIFY_TIP, QUALIFY_SPOTS } from '~/constants';
import { useFinalsCity } from '~/hooks/useTournaments';
import type { OtherPair, RankView } from '~/types';
import { changeDir, formatChange, formatRank } from '~/utils/format';
import { qualifyTip } from '~/utils/tournaments';

import { Partner } from './Partner';

import classes from './Rank.module.css';

export const RankChange: FC<{ value: number; variant?: 'text' | 'pill'; className?: string }> = ({
  value,
  variant = 'text',
  className,
}) => {
  if (!value) return null;
  return (
    <span className={clsx(classes.change, className)} data-dir={changeDir(value)} data-variant={variant}>
      {formatChange(value)}
    </span>
  );
};

export const RankValue: FC<{ value: number | null | undefined; className?: string }> = ({ value, className }) => (
  <span className={className}>{value || '—'}</span>
);

const QUALIFIER = (
  <Trans
    context="Race to Finals"
    comment="One-letter mark for “qualifier”: a player in a qualifying spot for the World Tour Finals"
  >
    Q
  </Trans>
);

const QualifiedBadge: FC<{ long?: boolean; movedIn: boolean }> = ({ long, movedIn }) => {
  const city = useFinalsCity();
  const { i18n } = useLingui();
  return (
    <Tip label={movedIn ? i18n._(MOVED_IN_TIP) : qualifyTip(city)}>
      <span className={classes.q}>
        {long ? (
          <>
            <Trans comment="Badge: the player is in a qualifying spot for the World Tour Finals">Qualifies</Trans>
            <IconCheckCircle size={13} />
          </>
        ) : (
          <>
            <IconCheck size={12} />
            {QUALIFIER}
          </>
        )}
      </span>
    </Tip>
  );
};

const BlockedBadge: FC<{ long?: boolean }> = ({ long }) => {
  const { i18n } = useLingui();
  return (
    <Tip label={i18n._(NOT_QUALIFY_TIP)}>
      <span className={classes.qOut}>
        {long ? (
          <>
            <Trans comment="Badge in the Race to Finals: in the top 8, but not qualifying for the World Tour Finals because of the limit of 2 players or pairs per country">
              Country limit
            </Trans>
            <IconBlocked size={13} />
          </>
        ) : (
          <>
            <IconBlocked size={12} />
            {QUALIFIER}
          </>
        )}
      </span>
    </Tip>
  );
};

export const QualifyMark: FC<{ qualified?: boolean; blocked?: boolean; rank?: number; long?: boolean }> = ({
  qualified,
  blocked,
  rank = 0,
  long,
}) => {
  if (qualified) return <QualifiedBadge long={long} movedIn={rank > QUALIFY_SPOTS} />;
  if (blocked) return <BlockedBadge long={long} />;
  return null;
};

export const RaceQualifier: FC<{ rank: RankView; long?: boolean }> = ({ rank: k, long }) => (
  <QualifyMark qualified={k.race?.qualified} blocked={k.race?.blocked} rank={k.race?.rank} long={long} />
);

export const OtherPairs = memo<{ pairs: readonly OtherPair[]; className?: string }>(({ pairs, className }) =>
  pairs.length > 0 ? (
    <ul className={clsx(classes.others, className)}>
      {pairs.map(({ rank, partner }) => (
        <li key={partner.id || partner.name} className={classes.other}>
          <Trans comment="The player’s other current world ranking in the same discipline, with a different partner, e.g. “Also #150 with Kudsk”. {rank} is the ranking number; the partner’s name follows">
            Also <b className={classes.otherRank}>#{rank}</b> with <Partner player={partner} short />
          </Trans>
        </li>
      ))}
    </ul>
  ) : null,
);

export const RankCard = memo<{ rank: RankView }>(({ rank: k }) => (
  <div className={classes.card}>
    <span className={classes.head}>
      <EventTag event={k.ev} />
      <span className={classes.evName}>{EVENT_NAMES[k.ev]}</span>
    </span>
    <div className={classes.split}>
      <div className={classes.cCol}>
        <span className={classes.cKey}>
          <Trans comment="Player’s world ranking this week, beside their career-high ranking">Current</Trans>
        </span>
        <span className={classes.cLine}>
          <span className={classes.cNum}>{formatRank(k.rank)}</span>
          <RankChange value={k.change} />
        </span>
        {!k.rank && (
          <span className={classes.cWith}>
            <Trans>Not ranked this week</Trans>
          </span>
        )}
        {k.partner && <Partner player={k.partner} className={classes.cWith} />}
      </div>
      <div className={classes.cCol}>
        <span className={classes.cKey}>
          <Trans comment="Player’s best ever world ranking">Career high</Trans>
        </span>
        <span className={clsx(classes.cNum, classes.gold)}>{formatRank(k.highest)}</span>
        {k.highestPartner && <Partner player={k.highestPartner} className={classes.cWith} />}
      </div>
    </div>
    <OtherPairs pairs={k.others} />
  </div>
));

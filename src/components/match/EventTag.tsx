import { useLingui } from '@lingui/react/macro';
import { VisuallyHidden } from '@mantine/core';
import { clsx } from 'clsx';
import { memo, type ReactNode } from 'react';

import { IconCourt, Tip } from '~/components/ui';
import { EVENT_CODES, EVENT_NAMES } from '~/constants';
import type { EventCode, Match, Side } from '~/types';
import { formatNumber } from '~/utils/format';
import { matchRoundName, noteLabel, noteTip, opposite, roundCode, winnerSide } from '~/utils/matches';

import classes from './EventTag.module.css';
import discipline from '~/styles/discipline.module.css';

const Tag = memo<{ label: ReactNode; tip: string; note?: string; event?: EventCode; className?: string }>(
  ({ label, tip, note, event, className }) => (
    <Tip label={tip}>
      <span className={clsx(classes.tag, className)} data-note={note} data-event={event}>
        {label}
      </span>
    </Tip>
  ),
);

export const EventTag = memo<{ event: EventCode; tip?: boolean; className?: string }>(
  ({ event, tip = true, className }) => (
    <Tag
      label={EVENT_CODES[event]}
      tip={tip ? EVENT_NAMES[event] : ''}
      event={event}
      className={clsx(discipline.tone, classes.eventTag, className)}
    />
  ),
);

export const RoundTag = memo<{ match: Pick<Match, 'round' | 'group'>; className?: string }>(({ match, className }) => (
  <Tag label={roundCode(match)} tip={matchRoundName(match)} className={clsx(classes.round, className)} />
));

export const CourtTag = memo<{ court: number; className?: string }>(({ court, className }) => {
  const { t } = useLingui();
  const tip = t({ message: `Court ${court}`, comment: 'The court a match is played on, e.g. “Court 2”' });
  const label = (
    <>
      <IconCourt size={15} aria-hidden />
      <span aria-hidden>{formatNumber(court)}</span>
      <VisuallyHidden>{tip}</VisuallyHidden>
    </>
  );
  return <Tag label={label} tip={tip} className={clsx(classes.court, className)} />;
});

export const NoteTag = memo<{ label: string; tip: string; note?: string; className?: string }>(
  ({ label, tip, note, className }) => (
    <Tag label={label} tip={tip} note={note} className={clsx(classes.note, className)} />
  ),
);

export const MatchNote = memo<{ match: Match; form?: 'short' | 'long' }>(({ match, form = 'short' }) => {
  const label = match.status === 'F' ? noteLabel(match.note, form) : '';
  return label ? <NoteTag label={label} tip={noteTip(match)} note={match.note ?? undefined} /> : null;
});

export const SideNote = memo<{ match: Match; side: Side; className?: string }>(({ match, side, className }) => {
  const winner = winnerSide(match);
  const label = noteLabel(match.note, 'short');
  if (winner === null || !label) return null;
  const tagged = match.note === 'Walkover' ? winner : opposite(winner);
  return tagged === side ? (
    <NoteTag label={label} tip={noteTip(match)} note={match.note ?? undefined} className={className} />
  ) : null;
});

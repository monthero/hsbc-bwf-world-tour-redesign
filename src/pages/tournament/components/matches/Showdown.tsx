import { clsx } from 'clsx';
import { memo, useCallback, useMemo, type Ref } from 'react';

import type { MediaItem } from '~/api/schemas';
import { CourtTag, ShowdownCard, StakePill, toShowdownView, type ShowdownView } from '~/components/match';
import { ReplayButtons, WatchButton } from '~/components/media';
import { CardHit, Duration, StatusChip } from '~/components/ui';
import { useMatchStream } from '~/hooks/useTournamentMedia';
import type { Match, Tournament } from '~/types';
import { joinDots } from '~/utils/format';
import { detailsLabel, matchTitle } from '~/utils/matches';

import { LiveHeadToHead } from './LiveHeadToHead';
import { useLiveView } from './useLiveView';

import classes from './Showdown.module.css';
import utils from '~/styles/utils.module.css';

export const Showdown = memo<{
  view: ShowdownView;
  stream?: MediaItem;
  replays?: readonly MediaItem[];
  onOpen: (id: string) => void;
  className?: string;
  ref?: Ref<HTMLElement>;
}>(({ view: v, stream, replays, onOpen, className, ref }) => {
  const m = v.match;
  const open = useCallback(() => onOpen(m.id), [onOpen, m.id]);
  return (
    <ShowdownCard
      ref={ref}
      view={v}
      label={joinDots([v.live.event, v.live.round])}
      className={clsx(classes.card, className)}
      footer={replays && <ReplayButtons items={replays} className={classes.replays} />}
    >
      <CardHit label={detailsLabel(matchTitle(m))} onClick={open} className={classes.hit} />
      <div className={classes.head}>
        <span className={classes.where}>
          {m.court > 0 && <CourtTag court={m.court} />}
          <span className={utils.ellipsis}>{v.live.event}</span>
          <span aria-hidden>·</span>
          <span className={classes.round}>{v.live.round}</span>
        </span>
        <span className={classes.headEnd}>
          <Duration min={v.live.durationMin} className={utils.raise} />
          {!replays && stream && <WatchButton item={stream} />}
        </span>
      </div>
      {(v.status || v.stake) && (
        <div className={classes.lead}>
          {v.status && <StatusChip tone={v.status.tone}>{v.status.label}</StatusChip>}
          {v.stake && <StakePill stake={v.stake} />}
        </div>
      )}
    </ShowdownCard>
  );
});

export const MatchShowdown = memo<{
  match: Match;
  tournament: Tournament;
  replays?: readonly MediaItem[];
  h2h?: boolean;
  onOpen: (id: string) => void;
}>(({ match: m, tournament, replays, h2h, onOpen }) => {
  const [ref, live] = useLiveView<HTMLElement>(tournament, m, true);
  const view = useMemo(() => toShowdownView(m, live), [m, live]);
  const stream = useMatchStream(tournament, m);
  return (
    <>
      <Showdown ref={ref} view={view} stream={stream} replays={replays} onOpen={onOpen} />
      {h2h && (
        <div className={utils.container}>
          <LiveHeadToHead match={m} tournament={tournament} />
        </div>
      )}
    </>
  );
});

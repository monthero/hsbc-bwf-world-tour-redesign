import { useLingui } from '@lingui/react/macro';
import { memo, type FC } from 'react';

import { SideMedal, SideScores, TeamPlayers } from '~/components/match';
import { AvatarGroup } from '~/components/player';
import { CardHit } from '~/components/ui';
import type { EventCode, Player, Side } from '~/types';
import { detailsLabel, isScheduled, matchTitle, sideResult } from '~/utils/matches';

import type { BracketBox } from './bracket';

import classes from './Draw.module.css';

const NO_PLAYERS: Player[] = [];

const stateOf = (box: BracketBox, k: Side) => {
  if (!box.teams[k]) return box.hints?.[k] ? 'hint' : 'tbd';
  if (box.match) return sideResult(box.match, k);
  return box.win === k ? 'won' : undefined;
};

const BoxSide: FC<{ box: BracketBox; k: Side; event: EventCode; avatar: number }> = ({ box, k, event, avatar }) => {
  const { t } = useLingui();
  const team = box.teams[k];
  return (
    <span className={classes.side} data-state={stateOf(box, k)}>
      {avatar > 0 &&
        (team ? (
          <AvatarGroup players={team.players} size={avatar} crop={avatar * 3} className={classes.avatars} />
        ) : (
          <span className={classes.avatarSlot} style={{ width: avatar, height: avatar }} />
        ))}
      <TeamPlayers
        players={team?.players ?? NO_PLAYERS}
        seed={team?.seed}
        event={event}
        flag={avatar ? 'sm' : 'xs'}
        truncate
        empty={
          box.bye
            ? '—'
            : (box.hints?.[k] ??
              t({ message: 'TBD', comment: 'Draw slot whose player or pair is not known yet (to be decided)' }))
        }
        className={classes.sidePlayers}
      />
      {box.match && (
        <SideScores match={box.match} side={k} withCurrent variant="compact" className={classes.sideScore} />
      )}
      {box.match && <SideMedal match={box.match} side={k} size={avatar ? 16 : 12} className={classes.medal} />}
    </span>
  );
};

export const DrawBox = memo<{
  box: BracketBox;
  event: EventCode;
  dimmed: boolean;
  avatar?: number;
  onOpen: (id: string) => void;
}>(({ box, event, dimmed, avatar = 0, onOpen }) => {
  const m = box.match;
  const open = !!m && isScheduled(m);
  return (
    <div
      className={classes.box}
      data-live={m?.status === 'P' || undefined}
      data-tbd={(!m && !box.teams[0] && !box.teams[1]) || undefined}
      data-idle={!open || undefined}
      data-dim={dimmed || undefined}
    >
      {open && <CardHit label={detailsLabel(matchTitle(m))} onClick={() => onOpen(m.id)} />}
      <BoxSide box={box} k={0} event={event} avatar={avatar} />
      <BoxSide box={box} k={1} event={event} avatar={avatar} />
    </div>
  );
});

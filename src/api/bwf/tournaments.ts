import { dominantOffset, utcOffsetOf, wallClock } from '~/utils/utc-offset';

import { EventCode } from '../schemas';
import { bwfGet } from './http';
import {
  toDrawMatches,
  toEntryDto,
  toGroupMatches,
  toLiveServers,
  toMatchDto,
  toMatchStats,
  type DrawDto,
  type NameOf,
} from './normalize';
import {
  BwfDayMatches,
  BwfDrawData,
  BwfDraws,
  BwfEntries,
  BwfGroupData,
  BwfLiveMatches,
  BwfLiveSingle,
  BwfMatchStat,
  BwfOptions,
} from './schemas';

const MAIN_DRAW = 0;
const GROUP_DRAW = 1;

export const fetchDayMatches = async (code: string, day: string, names: NameOf, signal?: AbortSignal) => {
  const raw = await bwfGet(
    'tournaments/day-matches',
    { tournamentCode: code, date: day, order: 2, court: 0 },
    BwfDayMatches,
    signal,
  );
  return {
    matches: raw.flatMap((m) => toMatchDto(m, names) ?? []),
    utcOffset: dominantOffset(raw.map((m) => utcOffsetOf(day, wallClock(m.matchTime), m.matchTimeUtc))),
  };
};

export const fetchMatchStats = async (tmtId: number, matchCode: string, signal?: AbortSignal) =>
  toMatchStats(await bwfGet('match-center/vue-match-stat', { tmtId, matchId: matchCode }, BwfMatchStat, signal));

export const fetchGameStats = async (tmtId: number, matchCode: string, game: number, signal?: AbortSignal) =>
  toMatchStats(
    await bwfGet('match-center/vue-game-stat', { tmtId, matchId: matchCode, gameId: game }, BwfMatchStat, signal),
  );

export const fetchReceiver = async (tmtId: number, matchCode: string, signal?: AbortSignal) => {
  const { results } = await bwfGet(
    'match-center/vue-live-single',
    { tmtId, matchId: matchCode },
    BwfLiveSingle,
    signal,
  );
  const n = results?.receiver_player ?? 0;
  if (!results || n < 1) return null;
  const ids = [results.team1_player1_id, results.team1_player2_id, results.team2_player1_id, results.team2_player2_id];
  return ids[n - 1] ?? null;
};

export const fetchLiveServers = async (tmtId: number, signal?: AbortSignal) =>
  toLiveServers(await bwfGet('match-center/vue-live-matches', { tmtId }, BwfLiveMatches, signal));

export const fetchDraw = async (tmtId: number, names: NameOf, signal?: AbortSignal): Promise<DrawDto> => {
  const { results } = await bwfGet('vue-tournament-draws', { tmtTab: 'draw', tmtId }, BwfDraws, signal);
  const draws = results ?? [];
  const params = (drawId: string) => ({ tmtTab: 'draw', tmtId, drawId, isPara: 'false' });
  const [main, groups] = await Promise.all([
    Promise.all(
      draws
        .filter((d) => d.type === MAIN_DRAW)
        .map((d) => bwfGet('vue-tournament-draw-data', params(d.value), BwfDrawData, signal)),
    ),
    Promise.all(
      draws
        .filter((d) => d.type === GROUP_DRAW)
        .map((d) => bwfGet('vue-tournament-draw-data-round-robin', params(d.value), BwfGroupData, signal)),
    ),
  ]);
  return {
    slots: main.flatMap((d) => toDrawMatches(d, names)),
    groups: groups.flatMap((d) => toGroupMatches(d, names)),
  };
};

const fetchEventEntries = async (
  tmtId: number,
  value: string,
  event: EventCode,
  names: NameOf,
  signal?: AbortSignal,
) => {
  const { results } = await bwfGet(
    'entries/vue-tournament-players',
    { searchKey: '', tmtId, tmtType: 0, eventName: value, isPara: 0 },
    BwfEntries,
    signal,
  );
  return (results ?? []).flatMap((e) => toEntryDto(event, e, names) ?? []);
};

export const fetchEntries = async (tmtId: number, names: NameOf, signal?: AbortSignal) => {
  const { results } = await bwfGet('entries/vue-tournament-events', { tmtId }, BwfOptions, signal);
  const lists = await Promise.all(
    (results ?? []).map((o) => {
      const event = EventCode.safeParse(o.text);
      return event.success ? fetchEventEntries(tmtId, o.value, event.data, names, signal) : Promise.resolve([]);
    }),
  );
  return lists.flat();
};

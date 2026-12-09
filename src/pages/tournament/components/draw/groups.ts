import { i18n } from '@lingui/core';
import { msg } from '@lingui/core/macro';

import { GROUP_ROUND_NAMES } from '~/constants';
import type { EventCode, Match, Side, Team, TournamentSchedule } from '~/types';
import { gameDone, matchScoring } from '~/utils/live';
import { opposite, winnerSide } from '~/utils/matches';

import { roundDay, type Bracket, type BracketBox } from './bracket';

export const ADVANCE = 2;

const GROUP_ROUNDS = ['R1', 'R2', 'R3'];

export type GroupStatus = 'through' | 'out' | 'withdrawn' | null;

export interface GroupRow {
  team: Team;
  won: number;
  lost: number;
  gamesWon: number;
  gamesLost: number;
  pointsWon: number;
  pointsLost: number;
  live: boolean;
  status: GroupStatus;
}

export interface GroupRound {
  id: string;
  label: string;
  day: string;
  active: boolean;
  matches: Match[];
}

export interface Group {
  id: string;
  started: boolean;
  complete: boolean;
  rows: GroupRow[];
  rounds: GroupRound[];
}

type Score = (row: GroupRow) => number;

const SIDES: readonly Side[] = [0, 1];

const gameDiff: Score = (r) => r.gamesWon - r.gamesLost;
const pointDiff: Score = (r) => r.pointsWon - r.pointsLost;
const TIE_BREAKS: readonly Score[] = [gameDiff, pointDiff];
const STOPPED_NOTES = new Set(['Retired', 'Walkover']);

const decided = (m: Match) => winnerSide(m) !== null;

const plays = (m: Match, key: string) => m.teams.some((t) => t.key === key);

const blankRow = (team: Team): GroupRow => ({
  team,
  won: 0,
  lost: 0,
  gamesWon: 0,
  gamesLost: 0,
  pointsWon: 0,
  pointsLost: 0,
  live: false,
  status: null,
});

const bySeed = (a: GroupRow, b: GroupRow) => (a.team.seed ?? Infinity) - (b.team.seed ?? Infinity);

const collectRows = (matches: readonly Match[]) => {
  const rows = new Map<string, GroupRow>();
  for (const m of matches) {
    for (const team of m.teams) {
      if (!team.key) continue;
      const row = rows.get(team.key);
      if (!row) rows.set(team.key, blankRow(team));
      else if (!row.team.seed && team.seed) row.team = team;
    }
  }
  return rows;
};

const addResult = (rows: Map<string, GroupRow>, m: Match) => {
  const win = winnerSide(m);
  const scoring = matchScoring(m);
  for (const k of SIDES) {
    const row = rows.get(m.teams[k].key);
    if (!row) continue;
    if (m.status === 'P') row.live = true;
    if (win === null) continue;
    if (win === k) row.won++;
    else row.lost++;
    for (const g of m.games) {
      const mine = g[k];
      const theirs = g[k === 0 ? 1 : 0];
      row.pointsWon += mine;
      row.pointsLost += theirs;
      if (!gameDone(g, scoring)) continue;
      if (mine > theirs) row.gamesWon++;
      else row.gamesLost++;
    }
  }
};

const splitBy = (rows: readonly GroupRow[], score: Score) => {
  const sorted = [...rows].sort((a, b) => score(b) - score(a));
  const out: GroupRow[][] = [];
  for (const row of sorted) {
    const last = out.at(-1);
    const head = last?.at(0);
    if (last && head && score(head) === score(row)) last.push(row);
    else out.push([row]);
  }
  return out;
};

const headToHead = (a: GroupRow, b: GroupRow, matches: readonly Match[]) => {
  const m = matches.find((x) => decided(x) && plays(x, a.team.key) && plays(x, b.team.key));
  const side = m ? winnerSide(m) : null;
  if (!m || side === null) return null;
  return m.teams[side].key === b.team.key ? [b, a] : [a, b];
};

const breakTie = (rows: GroupRow[], matches: readonly Match[], scores: readonly Score[]): GroupRow[] => {
  const [a, b] = rows;
  const settled = rows.length === 2 && a && b ? headToHead(a, b, matches) : null;
  if (settled) return settled;
  const [score, ...rest] = scores;
  if (rows.length < 2 || !score) return rows;
  return splitBy(rows, score).flatMap((tied) => breakTie(tied, matches, rest));
};

const rankRows = (rows: GroupRow[], matches: readonly Match[]) =>
  splitBy([...rows].sort(bySeed), (r) => r.won).flatMap((tied) => breakTie(tied, matches, TIE_BREAKS));

const markStatus = (ranked: GroupRow[], matches: readonly Match[]) => {
  const left = matches.filter((m) => !decided(m) && m.teams.every((t) => t.key));
  if (left.length === matches.length) return;
  if (!left.length) {
    for (const [i, row] of ranked.entries()) row.status = i < ADVANCE ? 'through' : 'out';
    return;
  }
  const canMiss = new Set<string>();
  const canMake = new Set<string>();
  for (let mask = 0; mask < 1 << left.length; mask++) {
    const wins = new Map(ranked.map((r) => [r.team.key, r.won]));
    for (const [i, m] of left.entries()) {
      const key = m.teams.at((mask >> i) & 1)?.key;
      if (key) wins.set(key, (wins.get(key) ?? 0) + 1);
    }
    const all = Array.from(wins.values());
    for (const [key, mine] of wins) {
      const atLeast = all.filter((w) => w >= mine).length - 1;
      const above = all.filter((w) => w > mine).length;
      if (atLeast >= ADVANCE) canMiss.add(key);
      if (above < ADVANCE) canMake.add(key);
    }
  }
  for (const row of ranked) {
    if (!canMiss.has(row.team.key)) row.status = 'through';
    else if (!canMake.has(row.team.key)) row.status = 'out';
  }
};

const withdrawals = (matches: readonly Match[]) =>
  new Set(
    matches.flatMap((m) => {
      const win = winnerSide(m);
      return win !== null && m.note && STOPPED_NOTES.has(m.note) ? [m.teams[opposite(win)].key] : [];
    }),
  );

const byStart = (a: Match, b: Match) =>
  Number(!a.date) - Number(!b.date) || `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

const buildRounds = (schedule: TournamentSchedule, ev: EventCode, matches: readonly Match[]) =>
  GROUP_ROUNDS.flatMap((id): GroupRound[] => {
    const inRound = matches.filter((m) => m.round === id).sort(byStart);
    if (!inRound.length) return [];
    return [
      {
        id,
        label: GROUP_ROUND_NAMES[id] ?? id,
        day: roundDay(schedule, ev, id),
        active: inRound.some((m) => m.status === 'P'),
        matches: inRound,
      },
    ];
  });

export const buildGroups = (schedule: TournamentSchedule, groups: readonly Match[], ev: EventCode): Group[] => {
  const byGroup = Map.groupBy(
    groups.filter((m) => m.event === ev && m.group),
    (m) => m.group ?? '',
  );
  return Array.from(byGroup.keys())
    .sort((a, b) => a.localeCompare(b))
    .map((id) => {
      const matches = byGroup.get(id) ?? [];
      const rows = Array.from(collectRows(matches).values());
      const gone = withdrawals(matches);
      const counted = matches.filter((m) => !m.teams.some((t) => gone.has(t.key)));
      const playing = rows.filter((r) => !gone.has(r.team.key));
      const withdrawn = rows.filter((r) => gone.has(r.team.key));
      const byKey = new Map(playing.map((r) => [r.team.key, r]));
      for (const m of counted) addResult(byKey, m);
      const ranked = rankRows(playing, counted);
      markStatus(ranked, counted);
      for (const r of withdrawn) r.status = 'withdrawn';
      return {
        id,
        started: counted.some(decided),
        complete: counted.length > 0 && counted.every(decided),
        rows: [...ranked, ...withdrawn],
        rounds: buildRounds(schedule, ev, matches),
      };
    });
};

const RUNNER_UP_HINT = msg({
  message: 'Group runner-up',
  comment:
    'Empty World Tour Finals semi-final slot: one of the two group runners-up goes here, decided by a draw after the group stage',
});

const WINNER_HINT = msg({
  message: 'Group {id} winner',
  comment: 'Empty World Tour Finals semi-final slot: the winner of this group goes here, e.g. "Group A winner"',
});

export const seedKnockout = (bracket: Bracket, groups: readonly Group[]): Bracket => {
  const [first, ...rest] = bracket.columns;
  if (!first) return bracket;
  const boxes = first.boxes.map((box, j): BracketBox => {
    const group = groups.at(j);
    if (!group || box.teams.some(Boolean)) return box;
    const winner = group.complete ? (group.rows.at(0)?.team ?? null) : null;
    return {
      ...box,
      teams: [winner, null],
      hints: [i18n._({ ...WINNER_HINT, values: { id: group.id } }), i18n._(RUNNER_UP_HINT)],
    };
  });
  return { ...bracket, columns: [{ ...first, boxes }, ...rest] };
};

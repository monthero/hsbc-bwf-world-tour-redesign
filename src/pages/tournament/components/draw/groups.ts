import { i18n, type I18n } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { z } from 'zod';

import { GROUP_ROUND_NAMES } from '~/constants';
import type { EventCode, Match, Side, Team, TournamentSchedule } from '~/types';
import { formatDiff, formatList, isolate } from '~/utils/format';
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

export const TieBreak = z.enum(['headToHead', 'games', 'points', 'lots']);
export type TieBreak = z.infer<typeof TieBreak>;

export interface TieStep {
  by: TieBreak;
  rows: GroupRow[];
  depth: number;
}

export interface Group {
  id: string;
  started: boolean;
  complete: boolean;
  rows: GroupRow[];
  steps: TieStep[];
  rounds: GroupRound[];
}

type Score = (row: GroupRow) => number;

const SIDES: readonly Side[] = [0, 1];

const gameDiff: Score = (r) => r.gamesWon - r.gamesLost;
const pointDiff: Score = (r) => r.pointsWon - r.pointsLost;
const TIE_BREAKS = [
  { by: TieBreak.enum.games, score: gameDiff },
  { by: TieBreak.enum.points, score: pointDiff },
] as const;

type Break = (typeof TIE_BREAKS)[number];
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

const breakTie = (
  rows: GroupRow[],
  matches: readonly Match[],
  breaks: readonly Break[],
  steps: TieStep[],
): GroupRow[] => {
  if (rows.length < 2) return rows;
  const depth = TIE_BREAKS.length - breaks.length;
  const [a, b] = rows;
  const settled = rows.length === 2 && a && b ? headToHead(a, b, matches) : null;
  if (settled) {
    steps.push({ by: TieBreak.enum.headToHead, rows: settled, depth });
    return settled;
  }
  const [next, ...rest] = breaks;
  if (!next) {
    steps.push({ by: TieBreak.enum.lots, rows, depth });
    return rows;
  }
  const parts = splitBy(rows, next.score);
  if (parts.length > 1) steps.push({ by: next.by, rows: parts.flat(), depth });
  return parts.flatMap((tied) => breakTie(tied, matches, rest, steps));
};

const rankRows = (rows: GroupRow[], matches: readonly Match[], steps: TieStep[]) =>
  splitBy([...rows].sort(bySeed), (r) => r.won).flatMap((tied) => breakTie(tied, matches, TIE_BREAKS, steps));

const spansCut = (ranked: readonly GroupRow[], rows: readonly GroupRow[]) => {
  const places = rows.map((r) => ranked.indexOf(r));
  return Math.min(...places) < ADVANCE && Math.max(...places) >= ADVANCE;
};

const markStatus = (ranked: GroupRow[], matches: readonly Match[], steps: readonly TieStep[]) => {
  const left = matches.filter((m) => !decided(m) && m.teams.every((t) => t.key));
  if (left.length === matches.length) return;
  if (!left.length) {
    const unsure = new Set(
      steps.flatMap((s) => (s.by === TieBreak.enum.lots && spansCut(ranked, s.rows) ? s.rows : [])),
    );
    for (const [i, row] of ranked.entries()) {
      if (unsure.has(row)) continue;
      row.status = i < ADVANCE ? 'through' : 'out';
    }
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
      const steps: TieStep[] = [];
      const ranked = rankRows(playing, counted, steps);
      markStatus(ranked, counted, steps);
      for (const r of withdrawn) r.status = 'withdrawn';
      return {
        id,
        started: counted.some(decided),
        complete: counted.length > 0 && counted.every(decided),
        rows: [...ranked, ...withdrawn],
        steps,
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

const groupWinner = ({ complete, rows, steps }: Group) => {
  const top = rows.at(0);
  if (!complete || !top || steps.some((s) => s.by === TieBreak.enum.lots && s.rows.includes(top))) return null;
  return top.team;
};

const WINS_EACH = msg({
  message: '{count, plural, one {# win each} other {# wins each}}',
  comment:
    'World Tour Finals group tie-break line: the players or pairs below won the same number of group matches, e.g. "2 wins each · Farhan beat Chou"',
});

const LEVEL_AFTER = [
  null,
  msg({
    message: 'same game difference',
    comment:
      'World Tour Finals group tie-break line: they were also equal on games won minus games lost, e.g. "2 wins each · same game difference · Axelsen beat Ginting". Lowercase where the language allows',
  }),
  msg({
    message: 'same game and point difference',
    comment:
      'World Tour Finals group tie-break line: they were also equal on games won minus lost and on points won minus lost. Lowercase where the language allows',
  }),
] as const;

const BEAT = msg({
  message: '{winner} beat {loser}',
  comment: 'World Tour Finals group tie-break line: the match between the two decided who ranks higher',
});

const GAME_DIFFERENCE = msg({
  message: 'game difference: {ranking}',
  comment:
    'World Tour Finals group tie-break line: games won minus games lost decided. {ranking} is a list like "Shi +2, Axelsen +1 and Ginting +1". Lowercase where the language allows',
});

const POINT_DIFFERENCE = msg({
  message: 'point difference: {ranking}',
  comment:
    'World Tour Finals group tie-break line: points won minus points lost decided. {ranking} is a list like "Antonsen +19, Christie +13 and Li +4". Lowercase where the language allows',
});

const DRAWING_LOTS = msg({
  message: 'drawing lots between {names}',
  comment:
    'World Tour Finals group tie-break line, last step: still equal after every other rule, so BWF draws lots. Lowercase where the language allows',
});

const WITHDREW = msg({
  message: '{count, plural, one {{names} withdrew} other {{names} withdrew}}',
  comment: 'World Tour Finals group: {names} (one or more players or pairs) retired or gave a walkover',
});

const RESULTS_DELETED = msg({
  message: 'all their group results deleted',
  comment:
    'World Tour Finals group, after "Lee withdrew ·": under BWF rules all their group matches are removed from the table. Lowercase where the language allows',
});

const DIFF_ITEM = msg({
  message: '{name} {diff}',
  comment: 'One entry in a tie-break list: a player or pair and their game or point difference, e.g. "Shi +2"',
});

const shortName = (team: Team) => isolate(team.players.map((p) => p.surname).join(' / '));

const names = (rows: readonly GroupRow[]) => formatList(rows.map((r) => shortName(r.team)));

const ranking = (tr: I18n, rows: readonly GroupRow[], score: Score) =>
  formatList(rows.map((r) => tr._({ ...DIFF_ITEM, values: { name: shortName(r.team), diff: formatDiff(score(r)) } })));

const decision = (tr: I18n, { by, rows }: TieStep) => {
  switch (by) {
    case TieBreak.enum.headToHead: {
      const [winner, loser] = rows.map((r) => shortName(r.team));
      return tr._({ ...BEAT, values: { winner, loser } });
    }
    case TieBreak.enum.games:
      return tr._({ ...GAME_DIFFERENCE, values: { ranking: ranking(tr, rows, gameDiff) } });
    case TieBreak.enum.points:
      return tr._({ ...POINT_DIFFERENCE, values: { ranking: ranking(tr, rows, pointDiff) } });
    case TieBreak.enum.lots:
      return tr._({ ...DRAWING_LOTS, values: { names: names(rows) } });
  }
};

const stepLine = (tr: I18n, step: TieStep) => {
  const level = LEVEL_AFTER.at(step.depth);
  return [
    tr._({ ...WINS_EACH, values: { count: step.rows.at(0)?.won ?? 0 } }),
    ...(level ? [tr._(level)] : []),
    decision(tr, step),
  ];
};

export const explainGroup = ({ rows, steps }: Group, tr: I18n) => {
  const withdrawn = rows.filter((r) => r.status === 'withdrawn');
  const lines = steps.map((step) => stepLine(tr, step));
  if (!withdrawn.length) return lines;
  const gone = tr._({ ...WITHDREW, values: { count: withdrawn.length, names: names(withdrawn) } });
  return [[gone, tr._(RESULTS_DELETED)], ...lines];
};

export const seedKnockout = (bracket: Bracket, groups: readonly Group[]): Bracket => {
  const [first, ...rest] = bracket.columns;
  if (!first) return bracket;
  const boxes = first.boxes.map((box, j): BracketBox => {
    const group = groups.at(j);
    if (!group || box.teams.some(Boolean)) return box;
    const winner = groupWinner(group);
    return {
      ...box,
      teams: [winner, null],
      hints: [i18n._({ ...WINNER_HINT, values: { id: group.id } }), i18n._(RUNNER_UP_HINT)],
    };
  });
  return { ...bracket, columns: [{ ...first, boxes }, ...rest] };
};

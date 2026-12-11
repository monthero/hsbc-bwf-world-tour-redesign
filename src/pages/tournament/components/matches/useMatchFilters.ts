import { clamp } from '@mantine/hooks';
import { getRouteApi } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';

import type { EventCode } from '~/types';
import { toggleItem } from '~/utils/filter';

import { useUpdateSearch } from '../../hooks';
import type { MatchSort, TournamentSearch } from '../../types';
import { parseCourts, parseEvents, parseGroups } from './utils';

const route = getRouteApi('/world-tour/$year/$slug');

const selectDay = (s: TournamentSearch) => s.day;
const selectEvents = (s: TournamentSearch) => s.events?.join(',') ?? '';
const selectCourts = (s: TournamentSearch) => s.courts?.join(',') ?? '';
const selectGroups = (s: TournamentSearch) => s.groups?.join(',') ?? '';
const selectQ = (s: TournamentSearch) => s.q ?? '';
const selectFollowing = (s: TournamentSearch) => !!s.following;
const selectFlame = (s: TournamentSearch) => !!s.flame;
const selectSort = (s: TournamentSearch): MatchSort => s.sort ?? 'time';

export interface MatchFilters {
  day: number;
  events: EventCode[];
  courts: number[];
  groups: string[];
  q: string;
  following: boolean;
  flame: boolean;
  canFlame: boolean;
  sort: MatchSort;
  count: number;
  hasFilters: boolean;
  setDay: (day: number) => void;
  toggleEvent: (ev: EventCode) => void;
  toggleCourt: (court: number) => void;
  toggleGroup: (group: string) => void;
  clear: () => void;
  setQ: (q: string) => void;
  toggleFollowing: () => void;
  toggleFlame: () => void;
  setSort: (sort: MatchSort) => void;
}

export const useMatchFilters = (dayCount: number, focusIndex: number, canFlame: boolean): MatchFilters => {
  const rawDay = route.useSearch({ select: selectDay });
  const eventsKey = route.useSearch({ select: selectEvents });
  const courtsKey = route.useSearch({ select: selectCourts });
  const groupsKey = route.useSearch({ select: selectGroups });
  const urlQ = route.useSearch({ select: selectQ });
  const following = route.useSearch({ select: selectFollowing });
  const flame = route.useSearch({ select: selectFlame }) && canFlame;
  const sort = route.useSearch({ select: selectSort });
  const [q, setDraft] = useState(urlQ);

  const day = clamp(rawDay ?? focusIndex, 0, Math.max(0, dayCount - 1));
  const events = useMemo(() => parseEvents(eventsKey), [eventsKey]);
  const courts = useMemo(() => parseCourts(courtsKey), [courtsKey]);
  const groups = useMemo(() => parseGroups(groupsKey), [groupsKey]);

  const update = useUpdateSearch();

  const setDay = useCallback((d: number) => update({ day: d }), [update]);
  const toggleEvent = useCallback((ev: EventCode) => update((s) => ({ events: toggleItem(s.events, ev) })), [update]);
  const toggleCourt = useCallback((c: number) => update((s) => ({ courts: toggleItem(s.courts, c) })), [update]);
  const toggleGroup = useCallback((g: string) => update((s) => ({ groups: toggleItem(s.groups, g) })), [update]);
  const clear = useCallback(() => update({ events: undefined, courts: undefined, groups: undefined }), [update]);
  const setQ = useCallback(
    (v: string) => {
      setDraft(v);
      update({ q: v || undefined });
    },
    [update],
  );
  const toggleFollowing = useCallback(() => update((s) => ({ following: s.following ? undefined : true })), [update]);
  const toggleFlame = useCallback(() => update((s) => ({ flame: s.flame ? undefined : true })), [update]);
  const setSort = useCallback((v: MatchSort) => update({ sort: v === 'time' ? undefined : v }), [update]);

  const count = events.length + courts.length + groups.length + (q ? 1 : 0) + (following ? 1 : 0) + (flame ? 1 : 0);

  return useMemo(
    () => ({
      day,
      events,
      courts,
      groups,
      q,
      following,
      flame,
      canFlame,
      sort,
      count,
      hasFilters: events.length > 0 || courts.length > 0 || groups.length > 0,
      setDay,
      toggleEvent,
      toggleCourt,
      toggleGroup,
      clear,
      setQ,
      toggleFollowing,
      toggleFlame,
      setSort,
    }),
    [
      day,
      events,
      courts,
      groups,
      q,
      following,
      flame,
      canFlame,
      sort,
      count,
      setDay,
      toggleEvent,
      toggleCourt,
      toggleGroup,
      clear,
      setQ,
      toggleFollowing,
      toggleFlame,
      setSort,
    ],
  );
};

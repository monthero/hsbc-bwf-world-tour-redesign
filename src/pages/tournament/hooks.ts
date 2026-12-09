import { getRouteApi } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';

import { useTournamentNews } from '~/api/news';
import { SEASON_YEAR } from '~/constants';
import { useDraw, useEntries, useTournaments } from '~/hooks/useTournaments';
import type { Match, Tournament, TournamentSchedule } from '~/types';
import { STAY } from '~/utils/navigation';
import { finalsOf, roadTo } from '~/utils/tournaments';

import type { TournamentSearch } from './types';
import { mergeDraw, mergeGroups, tabAvailability } from './utils';

const route = getRouteApi('/world-tour/$year/$slug');

const NO_MATCHES: Match[] = [];

type SearchPatch = Partial<TournamentSearch> | ((s: TournamentSearch) => Partial<TournamentSearch>);

export const useUpdateSearch = () => {
  const navigate = route.useNavigate();
  return useCallback(
    (patch: SearchPatch) =>
      void navigate({
        search: (s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }),
        ...STAY,
      }),
    [navigate],
  );
};

export const useOpenMatch = () => {
  const navigate = route.useNavigate();
  return useCallback(
    (match: string) => void navigate({ search: (s) => ({ ...s, match }), resetScroll: false }),
    [navigate],
  );
};

export const useMatchOpen = () => route.useSearch({ select: (s) => !!s.match });

export const useCloseMatch = () => {
  const update = useUpdateSearch();
  return useCallback(() => update({ match: undefined }), [update]);
};

export const useCalendarBack = (year: number) => {
  const { data } = useTournaments(year);
  const finals = finalsOf(data);
  return useMemo(
    () => ({
      link: { to: '/calendar', search: { year: year === SEASON_YEAR ? undefined : year } } as const,
      label: roadTo(finals),
    }),
    [year, finals],
  );
};

export const useTabData = (t: Tournament, schedule: TournamentSchedule | undefined) => {
  const { data: drawn } = useDraw(t);
  const { data: entries } = useEntries(t);
  const { data: news } = useTournamentNews(t);
  const draw = useMemo(() => (drawn && schedule ? mergeDraw(drawn.slots, schedule.matches) : null), [drawn, schedule]);
  const groups = useMemo(
    () => (schedule ? mergeGroups(drawn?.groups ?? NO_MATCHES, schedule.matches) : NO_MATCHES),
    [drawn, schedule],
  );
  const available = useMemo(
    () => (schedule ? tabAvailability(schedule, draw, groups, entries, news) : null),
    [schedule, draw, groups, entries, news],
  );
  return { draw, groups, entries, available };
};

import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { Loader } from '@mantine/core';
import { getRouteApi } from '@tanstack/react-router';
import { clsx } from 'clsx';
import { useCallback, useLayoutEffect, useMemo, useRef, type FC, type RefObject } from 'react';

import { NotFound } from '~/components/layout';
import { MatchDetailModal } from '~/components/match';
import { TournamentRanks } from '~/components/player';
import { EmptyState } from '~/components/ui';
import { TournamentContext } from '~/contexts';
import { useDocumentMeta } from '~/hooks/useDocumentMeta';
import { useSlideIn } from '~/hooks/useSlideIn';
import { useSwipeTabs } from '~/hooks/useSwipeTabs';
import { useLiveStreamSync } from '~/hooks/useTournamentMedia';
import { useSchedule, useTournament } from '~/hooks/useTournaments';
import type { Tournament } from '~/types';
import { headerOffset, TABBAR_VAR } from '~/utils/layout';
import { NOT_FOUND_META, tournamentMeta } from '~/utils/meta';

import { DrawTab } from './components/DrawTab';
import { MatchesTab } from './components/MatchesTab';
import { MediaTab } from './components/MediaTab';
import { NewsTab } from './components/NewsTab';
import { OverviewTab } from './components/OverviewTab';
import { PlayersTab } from './components/PlayersTab';
import { PodiumTab } from './components/PodiumTab';
import { TabNav } from './components/TabNav';
import { TournamentHeader } from './components/TournamentHeader';
import { CANCELLED_NOTE } from './constants';
import { useCalendarBack, useCloseMatch, useTabData, useUpdateSearch } from './hooks';
import { TournamentTab } from './types';
import { resolveTab } from './utils';

import classes from './TournamentPage.module.css';
import utils from '~/styles/utils.module.css';

const route = getRouteApi('/world-tour/$year/$slug');

const MISSING_TITLE = msg({
  message: 'We couldn’t find that tournament',
  comment: 'Heading of the not-found page for a tournament link that matches nothing',
});

const MISSING_DESCRIPTION = msg({
  message: 'There’s no “{slug}” on the {year} World Tour calendar.',
  comment: 'Not-found page for a tournament. {slug} is the unknown name from the link, {year} the season',
});

const BACK_TO_CALENDAR = msg({
  message: 'Back to the {year} calendar',
  comment: 'Link on the tournament not-found page back to the season calendar. {year} is the season',
});

const TABS = {
  overview: OverviewTab,
  matches: MatchesTab,
  draw: DrawTab,
  players: PlayersTab,
  podium: PodiumTab,
  videos: MediaTab,
  news: NewsTab,
};

const useScrollToAnchor = (anchorRef: RefObject<HTMLElement | null>, key: number | null) => {
  const prevRef = useRef(key);
  useLayoutEffect(() => {
    const prev = prevRef.current;
    prevRef.current = key;
    if (key === null || prev === null || prev === key) return;
    const anchor = anchorRef.current;
    if (!anchor) return;
    const top = anchor.getBoundingClientRect().bottom + window.scrollY - headerOffset();
    if (window.scrollY > top) window.scrollTo({ top });
  }, [anchorRef, key]);
};

const usePublishHeight = (rootRef: RefObject<HTMLElement | null>, barRef: RefObject<HTMLElement | null>) => {
  useLayoutEffect(() => {
    const root = rootRef.current;
    const bar = barRef.current;
    if (!root || !bar) return;
    const ro = new ResizeObserver(() => root.style.setProperty(TABBAR_VAR, `${bar.offsetHeight}px`));
    ro.observe(bar);
    return () => ro.disconnect();
  }, [rootRef, barRef]);
};

const TournamentView: FC<{
  tournament: Tournament;
  prev: Tournament | undefined;
  next: Tournament | undefined;
}> = ({ tournament, prev, next }) => {
  const search = route.useSearch();
  const { data: schedule } = useSchedule(tournament);
  useLiveStreamSync(tournament);
  const { _ } = useLingui();
  const closeMatch = useCloseMatch();
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);

  const { draw, groups, entries, available } = useTabData(tournament, schedule);
  const hasLive = useMemo(() => !!schedule?.matches.some((m) => m.status === 'P'), [schedule]);
  const tab = resolveTab(search.tab, available, tournament.status);
  const match = useMemo(
    () => (search.match && schedule?.matches.find((m) => m.id === search.match)) || null,
    [schedule, search.match],
  );
  const tabIndex = schedule ? TournamentTab.options.indexOf(tab) : null;
  const tabs = useMemo(() => TournamentTab.options.filter((id) => !available || available[id]), [available]);
  const update = useUpdateSearch();
  const openTab = useCallback((id: TournamentTab) => update({ tab: id }), [update]);

  useScrollToAnchor(anchorRef, tabIndex);
  useSlideIn(paneRef, tabIndex);
  useSwipeTabs(paneRef, tabs, tab, openTab, !!schedule && !tournament.cancelled);
  usePublishHeight(rootRef, barRef);

  const Tab = TABS[tab];

  return (
    <TournamentContext value={tournament}>
      <TournamentRanks tournament={tournament}>
        <div ref={rootRef}>
          <TournamentHeader tournament={tournament} prev={prev} next={next} schedule={schedule} />
          {tournament.cancelled ? (
            <section className={clsx(utils.container, classes.tabSection)}>
              <EmptyState>{_(CANCELLED_NOTE)}</EmptyState>
            </section>
          ) : (
            <TabNav
              ref={barRef}
              anchorRef={anchorRef}
              tournament={tournament}
              tab={tab}
              available={available}
              hasLive={hasLive}
            />
          )}
          {schedule ? (
            <>
              <div ref={paneRef}>
                <Tab tournament={tournament} schedule={schedule} draw={draw} groups={groups} entries={entries} />
              </div>
              <MatchDetailModal match={match} tournament={tournament} onClose={closeMatch} />
            </>
          ) : (
            !tournament.cancelled && (
              <div className={classes.loading}>
                <Loader color="red" size="sm" />
              </div>
            )
          )}
        </div>
      </TournamentRanks>
    </TournamentContext>
  );
};

export const TournamentPage: FC = () => {
  const { year, slug } = route.useParams();
  const { tournament, prev, next, isPending } = useTournament(year, slug);
  const back = useCalendarBack(Number(year));
  const missing = !tournament && !isPending;
  const { _ } = useLingui();
  const meta = useMemo(() => tournament && tournamentMeta(_, tournament), [_, tournament]);
  useDocumentMeta(missing ? NOT_FOUND_META : meta);
  const action = useMemo(
    () => ({ label: _({ ...BACK_TO_CALENDAR, values: { year } }), link: back.link }),
    [_, year, back.link],
  );
  if (tournament) return <TournamentView key={tournament.code} tournament={tournament} prev={prev} next={next} />;
  if (missing)
    return (
      <NotFound
        title={_(MISSING_TITLE)}
        description={_({ ...MISSING_DESCRIPTION, values: { slug, year } })}
        action={action}
      />
    );
  return (
    <div className={classes.status}>
      <Loader color="red" size="sm" />
    </div>
  );
};

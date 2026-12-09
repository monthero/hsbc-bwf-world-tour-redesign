import { Trans } from '@lingui/react/macro';
import { useDebouncedCallback } from '@mantine/hooks';
import { getRouteApi } from '@tanstack/react-router';
import { clsx } from 'clsx';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type FC } from 'react';

import { EmptyState } from '~/components/ui';
import { EVENT_NAMES } from '~/constants';
import { useDocumentMeta } from '~/hooks/useDocumentMeta';
import { useIsMobile } from '~/hooks/useIsMobile';
import { useRankingTable } from '~/hooks/useRankings';
import type { EventCode, RankingKind, RankingTable, RankRow } from '~/types';
import { countryOptions, searchTokens } from '~/utils/filter';
import { headerOffset } from '~/utils/layout';
import { isDoubles } from '~/utils/matches';
import { RANKINGS_PAGE_META } from '~/utils/meta';
import { STAY } from '~/utils/navigation';
import { buildRankRows } from '~/utils/rankings';

import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { Pager } from './components/Pager';
import { RankingList } from './components/RankingList';
import { DEFAULT_KIND, PAGE_SIZE, SEARCH_DEBOUNCE_MS } from './constants';
import { filterRows } from './utils';

import classes from './RankingsPage.module.css';
import utils from '~/styles/utils.module.css';

const route = getRouteApi('/rankings');

const DEFAULT_EV: EventCode = 'MS';

const DEBOUNCE = { delay: SEARCH_DEBOUNCE_MS, flushOnUnmount: true };

const countriesOf = (r: RankRow) => r.countries;

const PAGE_NAV = { resetScroll: false } as const;

const scrollToList = (list: HTMLElement | null, bar: HTMLElement | null) => {
  if (!list) return;
  const offset = headerOffset() + (bar?.offsetHeight ?? 0);
  const top = list.getBoundingClientRect().top;
  if (top >= offset && top < window.innerHeight) return;
  window.scrollTo({ top: Math.max(0, top + window.scrollY - offset) });
};

export const RankingsPage: FC = () => {
  const { kind = DEFAULT_KIND, ev = DEFAULT_EV } = route.useSearch();
  const navigate = route.useNavigate();
  const { data: table } = useRankingTable(kind);
  useDocumentMeta(RANKINGS_PAGE_META[kind]);

  const onKind = useCallback(
    (v: RankingKind | null) =>
      v &&
      void navigate({ search: (s) => ({ ...s, kind: v === DEFAULT_KIND ? undefined : v, page: undefined }), ...STAY }),
    [navigate],
  );
  const onEv = useCallback(
    (v: EventCode | null) =>
      v && void navigate({ search: (s) => ({ ...s, ev: v === DEFAULT_EV ? undefined : v, page: undefined }), ...STAY }),
    [navigate],
  );

  return (
    <div className={classes.page}>
      <Header table={table} kind={kind} ev={ev} onKind={onKind} onEv={onEv} />
      {table && <Category key={`${kind}-${ev}`} table={table} ev={ev} />}
    </div>
  );
};

const Category: FC<{ table: RankingTable; ev: EventCode }> = ({ table, ev }) => {
  const isMobile = useIsMobile();
  const { q = '', cc, page = 1 } = route.useSearch();
  const navigate = route.useNavigate();
  const [query, setQuery] = useState(q);
  const pushed = useRef(q);
  const listRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const deferred = useDeferredValue(query);
  const race = table.kind === 'race';
  const doubles = isDoubles(ev);

  const rows = useMemo(() => buildRankRows(table.categories[ev] ?? [], race), [table, ev, race]);
  const countries = useMemo(() => countryOptions(rows, countriesOf), [rows]);
  const played = useMemo(() => rows.some((r) => r.tournaments !== null), [rows]);
  const tokens = useMemo(() => searchTokens(deferred), [deferred]);
  const filtered = useMemo(() => filterRows(rows, tokens, cc), [rows, tokens, cc]);
  const narrowed = filtered !== rows;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = query.trim() === q.trim() ? Math.min(page, pages) : 1;
  const shown = useMemo(() => filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), [filtered, current]);

  const pushQuery = useDebouncedCallback((v: string) => {
    pushed.current = v.trim();
    void navigate({ search: (s) => ({ ...s, q: pushed.current || undefined, page: undefined }), ...STAY });
  }, DEBOUNCE);

  useEffect(() => {
    if (q === pushed.current) return;
    pushed.current = q;
    setQuery(q);
  }, [q]);

  const onQuery = useCallback(
    (v: string) => {
      setQuery(v);
      pushQuery(v);
    },
    [pushQuery],
  );
  const onCountry = useCallback(
    (v: string | undefined) => void navigate({ search: (s) => ({ ...s, cc: v, page: undefined }), ...STAY }),
    [navigate],
  );
  const onClear = useCallback(() => {
    setQuery('');
    pushQuery.cancel();
    pushed.current = '';
    void navigate({ search: (s) => ({ ...s, q: undefined, cc: undefined, page: undefined }), ...STAY });
  }, [navigate, pushQuery]);
  const onPage = useCallback(
    (p: number) => {
      scrollToList(listRef.current, barRef.current);
      void navigate({ search: (s) => ({ ...s, page: p > 1 ? p : undefined }), ...PAGE_NAV });
    },
    [navigate],
  );

  if (!rows.length) {
    const discipline = EVENT_NAMES[ev].toLowerCase();
    return (
      <div className={clsx(utils.container, classes.main)}>
        <EmptyState>
          <Trans comment="Empty rankings table; discipline is a lowercased discipline name, e.g. men’s doubles">
            No {discipline} ranking published yet
          </Trans>
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <FilterBar
        query={query}
        onQuery={onQuery}
        cc={cc}
        onCountry={onCountry}
        countries={countries}
        shown={filtered.length}
        total={rows.length}
        doubles={doubles}
        barRef={barRef}
      />
      <main ref={listRef} className={clsx(utils.container, classes.main)}>
        {filtered.length ? (
          <>
            <RankingList
              rows={shown}
              caption={`${table.name} · ${EVENT_NAMES[ev]}`}
              doubles={doubles}
              wide={!isMobile}
              played={played}
              showCutoff={race && !narrowed}
            />
            <Pager
              page={current}
              size={PAGE_SIZE}
              total={filtered.length}
              doubles={doubles}
              compact={isMobile}
              onChange={onPage}
            />
          </>
        ) : (
          <EmptyState>
            {doubles ? (
              <Trans comment="Empty doubles rankings after filtering; the button resets the search and country filter">
                No pairs match these filters.{' '}
                <button type="button" className={classes.clear} onClick={onClear}>
                  Clear filters
                </button>
              </Trans>
            ) : (
              <Trans comment="Empty singles rankings after filtering; the button resets the search and country filter">
                No players match these filters.{' '}
                <button type="button" className={classes.clear} onClick={onClear}>
                  Clear filters
                </button>
              </Trans>
            )}
          </EmptyState>
        )}
      </main>
    </>
  );
};

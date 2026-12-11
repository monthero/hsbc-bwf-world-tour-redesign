import { Trans, useLingui } from '@lingui/react/macro';
import { getRouteApi } from '@tanstack/react-router';
import { clsx } from 'clsx';
import { useCallback, useMemo, type FC } from 'react';

import { FlagTipGroup } from '~/components/country';
import { EmptyState, Segmented } from '~/components/ui';
import { EVENT_NAMES, EVENT_OPTIONS, GROUP_STAGE } from '~/constants';
import { useIsMobile } from '~/hooks/useIsMobile';
import { useTeamRank } from '~/hooks/useTeamRank';
import { useMatchReplays } from '~/hooks/useTournamentMedia';
import type { EventCode } from '~/types';
import { isBigMatch } from '~/utils/rankings';

import { useOpenMatch, useUpdateSearch } from '../hooks';
import type { TabProps } from '../types';
import { hasBigMatchFilter } from '../utils';
import { buildBracket, currentRound, hasDraw, type DimTest, type DrawRoundId } from './draw/bracket';
import { BracketView } from './draw/BracketView';
import { buildGroups, seedKnockout } from './draw/groups';
import { GroupStage, StageSection, TieBreakInfo } from './draw/GroupStage';
import { MobileDraw } from './draw/MobileDraw';
import { FlameToggle } from './matches/FilterControls';

import page from '../TournamentPage.module.css';
import classes from './draw/Draw.module.css';
import utils from '~/styles/utils.module.css';

const route = getRouteApi('/world-tour/$year/$slug');

const FINALS_BRACKET: { from: DrawRoundId; grand: boolean } = { from: 'SF', grand: true };

export const DrawTab: FC<TabProps> = ({ tournament, schedule, draw, groups }) => {
  const ev = route.useSearch({ select: (s) => s.draw ?? 'MS' });
  const round = route.useSearch({ select: (s) => s.round });
  const canFlame = hasBigMatchFilter(tournament);
  const flame = route.useSearch({ select: (s) => !!s.flame }) && canFlame;
  const teamRank = useTeamRank();
  const update = useUpdateSearch();
  const onOpen = useOpenMatch();
  const replays = useMatchReplays(tournament);
  const mobile = useIsMobile();
  const { i18n } = useLingui();

  const live = tournament.status === 'live';
  const event = EVENT_NAMES[ev];
  const stage = useMemo(() => buildGroups(schedule, groups, ev), [schedule, groups, ev]);
  const finals = stage.length > 0;
  const has = useMemo(() => finals || hasDraw(schedule, draw, ev), [finals, schedule, draw, ev]);
  const bracket = useMemo(() => {
    if (!has) return null;
    if (!finals) return buildBracket(schedule, draw, ev, live);
    return seedKnockout(buildBracket(schedule, draw, ev, live, { ...FINALS_BRACKET, compact: mobile }), stage);
  }, [has, schedule, draw, ev, live, finals, stage, mobile]);
  const current = bracket ? currentRound(bracket, tournament.status) : 0;

  const onEvent = useCallback((v: EventCode | null) => v && update({ draw: v }), [update]);
  const onRound = useCallback((r: number) => update({ round: r }), [update]);
  const onFlame = useCallback(() => update((s) => ({ flame: s.flame ? undefined : true })), [update]);
  const dim = useMemo(
    (): DimTest | undefined => (flame ? ([a, b]) => !isBigMatch(a, b, ev, teamRank) : undefined),
    [flame, ev, teamRank],
  );

  const knockout =
    bracket &&
    (mobile ? (
      <MobileDraw
        bracket={bracket}
        round={round ?? current}
        onRound={onRound}
        onOpen={onOpen}
        dim={dim}
        reveal={!finals}
      />
    ) : (
      <BracketView bracket={bracket} onOpen={onOpen} dim={dim} />
    ));

  return (
    <section className={clsx(utils.container, page.tabSection, classes.section)}>
      <div className={classes.controls}>
        <Segmented options={EVENT_OPTIONS} value={ev} onChange={onEvent} maxWidth={420} className={classes.events} />
        {canFlame && <FlameToggle variant="inline" active={flame} onToggle={onFlame} highlight />}
      </div>
      {!bracket ? (
        <EmptyState>
          <Trans comment="Draw tab empty state. {event} is an event name, e.g. Men’s singles. The order of play is the daily match schedule">
            {event} isn’t in today’s order of play data yet.
          </Trans>
        </EmptyState>
      ) : (
        <FlagTipGroup>
          {finals ? (
            <>
              <StageSection title={i18n._(GROUP_STAGE)} info={<TieBreakInfo />}>
                <GroupStage groups={stage} event={ev} replays={replays} onOpen={onOpen} dim={dim} />
              </StageSection>
              <StageSection
                title={
                  <Trans comment="World Tour Finals Draw tab: heading above the semi-finals and final bracket">
                    Knockout stage
                  </Trans>
                }
              >
                {knockout}
              </StageSection>
            </>
          ) : (
            knockout
          )}
        </FlagTipGroup>
      )}
    </section>
  );
};

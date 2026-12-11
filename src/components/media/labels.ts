import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';

import type { MediaItem } from '~/api/schemas';

export const REGION_NOTE = msg({
  message: 'Not available in your region',
  comment: 'Shown on a YouTube video that is geo-blocked for the visitor',
});

export const WATCH_ON_YOUTUBE = msg`Watch on YouTube`;

export const HIGHLIGHTS_LABEL = msg({
  message: 'Highlights',
  comment: 'Label on a short YouTube highlights video of the match',
});

export const FULL_LABEL = msg({ message: 'Full match', comment: 'Label on a YouTube video of the entire match' });

const MATCH_VIDEO_LABEL = msg({
  message: 'Match',
  context: 'video',
  comment:
    'Short link at the bottom of a finished match card to the full-length YouTube video of the match, shown next to “Highlights”',
});

const REPLAY_LABELS: Partial<Record<MediaItem['kind'], MessageDescriptor>> = { highlights: HIGHLIGHTS_LABEL };

export const replayLabel = (item: MediaItem) => REPLAY_LABELS[item.kind] ?? MATCH_VIDEO_LABEL;

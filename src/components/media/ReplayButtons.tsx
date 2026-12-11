import { clsx } from 'clsx';
import { memo } from 'react';

import type { MediaItem } from '~/api/schemas';

import { WatchButton } from './WatchButton';

import classes from './ReplayButtons.module.css';

export const ReplayButtons = memo<{ items: readonly MediaItem[]; className?: string }>(({ items, className }) => (
  <div className={clsx(classes.replays, className)}>
    {items.map((item) => (
      <WatchButton key={item.id} item={item} size="strip" />
    ))}
  </div>
));

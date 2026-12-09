import type { Player } from '~/types';

import { FollowMark } from './FollowMark';

export const followMark = (p: Player) => <FollowMark player={p} />;

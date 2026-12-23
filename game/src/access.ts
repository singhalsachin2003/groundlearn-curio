// Which labs are open. Android and the web keep every lab open. The iPhone and iPad app has no ads: its free labs
// (`FREE_LABS` in labs.ts) are open for good, and the rest open with the 7-day trial or the one-time unlock.
import { FREE_LABS } from './labs';
import { locksOn } from './native';
import { S } from './state';

/** Every lab is open: not the free version, or the island is unlocked, or the trial is running. */
export const unlocked = () => !locksOn || S.adFree || Date.now() < (S.trialEnd || 0);
export const labOpen = (lab: string) => unlocked() || FREE_LABS.has(lab);

// Runs changePolicy.ts on the iPhone and iPad app: asks a parent to approve the locked labs where the law wants it, and tells
// the app when to hold the locks back. Every failure leaves the app as it was.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { CONFIG } from '../config';
import { startAgeCheck } from './ageCheck';
import { CHANGE, checkChange, type ChangeState } from './changePolicy';

interface Native {
  firstInstalledAt(): Promise<number | null>;
  answer(change: string): Promise<string | null>;
  ask(change: string, description: string): Promise<boolean>;
  addListener(event: 'onAnswer', fn: () => void): { remove(): void };
}

const KEY = 'curio-change-v1';
/** Parents read this in Apple's request. Apple asks for exactly what changed, in plain words. */
const DESCRIPTION = `Curio Island no longer has ads. 15 labs stay free. The other labs, which used to be open to everyone, now need a free ${CONFIG.trialDays}-day trial or a one-time purchase. Your child's progress is kept.`;

let state: ChangeState = { held: false };

/** Read before the game starts, so a child who is waiting for an answer never sees the locks first. */
export async function loadHeld(): Promise<boolean> {
  if (!CONFIG.locked) return false;
  try { state = { held: false, ...JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') }; } catch { /* start again */ }
  return state.held;
}

/** `owns`: the family has every lab already, so the locks change nothing for them. Returns a clean-up function. */
export function watchChange(owns: () => boolean, onHeld: (held: boolean) => void): () => void {
  const native = CONFIG.locked ? requireOptionalNativeModule<Native>('ParentApproval') : null;
  if (!native) return () => {};
  const run = async () => {
    if (owns()) return;
    // Loaded here because the package throws on import when its native half is missing.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const age = require('expo-age-range') as typeof import('expo-age-range');
    await checkChange(state, {
      required: () => age.getRequiredRegulatoryFeaturesAsync(),
      firstInstalledAt: () => native.firstInstalledAt(),
      answer: () => native.answer(CHANGE.id),
      askParent: () => native.ask(CHANGE.id, DESCRIPTION),
      tellAdult: () => age.showSignificantUpdateAcknowledgmentAsync(DESCRIPTION),
      save: async next => { state = next; onHeld(next.held); await AsyncStorage.setItem(KEY, JSON.stringify(next)); },
      now: () => Date.now(),
    });
  };
  // One at a time, and after the age check, so two of Apple's sheets never meet.
  let queue: Promise<unknown> = startAgeCheck();
  const next = () => { queue = queue.then(run).catch(() => {}); };
  const sub = native.addListener('onAnswer', next);
  next();
  return () => sub.remove();
}

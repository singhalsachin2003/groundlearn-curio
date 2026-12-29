// A significant change that some US state laws (Texas) want a parent to approve first. Kept pure, like agePolicy.ts,
// so it can be checked without a phone. `changeApproval.ts` runs it with the real Apple modules.
//
// The change: iPhone version 0.2.4 locked the labs outside the free 15. Until the parent says yes, a child the law covers
// keeps the app as it was: every lab open and nothing to buy. Nobody is ever shut out of the app.
// Android never locked a lab, so it has nothing to ask.

export const CHANGE = {
  id: 'locked-labs-0.2.4',
  /** When 0.2.4 reached the App Store. Families who came later always had the locks, so nothing changed for them. */
  liveAt: Date.parse('2026-12-26T02:01:25Z'),
};
export const ASK_AGAIN_MS = 7 * 86_400_000;

/** Kept on the device only. Says how far the request got, never an age. */
export interface ChangeState { held: boolean; askedAt?: number; done?: boolean }

export interface ChangeDeps {
  /** What Apple says the law asks for this person. Null = it cannot say (an older iOS, or no connection). */
  required(): Promise<readonly string[] | null>;
  firstInstalledAt(): Promise<number | null>;
  answer(): Promise<string | null>;
  /** Apple's request to the parent. False = this iOS has none. */
  askParent(): Promise<boolean>;
  /** Apple's notice for an adult, who only has to read it. */
  tellAdult(): Promise<void>;
  /** Called as soon as it is known, so the locks do not wait for a sheet to be closed. */
  save(next: ChangeState): Promise<void>;
  now(): number;
}

export async function checkChange(was: ChangeState, d: ChangeDeps): Promise<void> {
  if (was.done) return;
  const answer = await d.answer().catch(() => null);
  if (answer === 'approved') return d.save({ held: false, done: true });
  const since = await d.firstInstalledAt().catch(() => null);
  if (since !== null && since >= CHANGE.liveAt) return d.save({ held: false, done: true });
  const required = await d.required().catch(() => null);
  if (required === null) return; // unknown: leave everything as it was
  if (required.includes('significantAppChangeRequiresParentalConsent')) {
    const held = { ...was, held: true };
    await d.save(held);
    if (answer === 'declined') return; // the parent said no: do not ask again
    if (was.askedAt && d.now() - was.askedAt < ASK_AGAIN_MS) return;
    if (await d.askParent().catch(() => false)) await d.save({ ...held, askedAt: d.now() });
    return;
  }
  if (was.held) await d.save({ held: false }); // the law no longer covers them
  if (required.includes('significantAppChangeRequiresAdultNotification')) {
    try { await d.tellAdult(); } catch { return; } // not shown: try at the next launch
    await d.save({ held: false, done: true });
  }
}

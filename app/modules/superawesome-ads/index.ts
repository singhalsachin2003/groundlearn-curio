// SuperAwesome (AwesomeAds) on iPhone and iPad (./ios): the backup kids-safe network, asked only when Kidoz has no ad.
// Missing on Android, the web and Expo Go, where this is null.
import { requireOptionalNativeModule } from 'expo';

export interface SuperAwesomeAdsModule {
  initialize(testMode: boolean): Promise<boolean>;
  loadInterstitial(placementId: number): Promise<void>;
  isInterstitialReady(): boolean;
  showInterstitial(placementId: number): Promise<boolean>;
  /** Play a reward video, waiting at most `waitSeconds` for one. 'none' means no ad came. */
  rewarded(placementId: number, waitSeconds: number): Promise<'earned' | 'closed' | 'none'>;
  /** The reason the last ad did not come, or '' if nothing has gone wrong. */
  lastError(): string;
}

export default requireOptionalNativeModule<SuperAwesomeAdsModule>('SuperAwesomeAds');

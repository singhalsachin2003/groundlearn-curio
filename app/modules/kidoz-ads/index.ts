// Kidoz ads on iPhone and iPad (./ios) and Android (./android, tried before AdMob). Missing in builds without the
// native module (Expo Go, the web), where this is null and the app falls back to AdMob on Android or shows no ads.
import { requireOptionalNativeModule } from 'expo';

export interface KidozAdsModule {
  initialize(publisherId: string, securityToken: string): Promise<boolean>;
  loadInterstitial(): Promise<void>;
  showInterstitial(): Promise<boolean>;
  showRewarded(): Promise<boolean>;
  /** Kidoz's reason for the last failure, or '' if nothing has gone wrong. */
  lastError(): string;
  /** Android only: whether a full-screen Kidoz ad is loaded right now. */
  isInterstitialReady?(): boolean;
  /** Android only: show a reward ad, waiting at most `waitSeconds` for one. 'none' means no ad came. */
  rewarded?(waitSeconds: number): Promise<'earned' | 'closed' | 'none'>;
}

export default requireOptionalNativeModule<KidozAdsModule>('KidozAds');

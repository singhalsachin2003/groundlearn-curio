// Curio Island on iPhone and iPad: kid-safe full-screen and rewarded ads through Kidoz.
// The game decides when an ad may appear (only after a finished level, and only when a
// child chooses "watch an ad"); this module just loads and shows what it is asked for.
// API taken from Kidoz's Swift sample app (Kidoz-SDK/kidoz-mobile-sdk, Direct/iOS); SDK 11.0.0 (needs Xcode 26.2+).
import ExpoModulesCore
import KidozSDK
import UIKit

public class KidozAdsModule: Module {
  private let ads = KidozAdsBridge()

  public func definition() -> ModuleDefinition {
    Name("KidozAds")

    /// Start the Kidoz SDK. Resolves true once it is ready, false if it could not start.
    AsyncFunction("initialize") { (publisherId: String, securityToken: String, promise: Promise) in
      self.ads.initialize(publisherId: publisherId, securityToken: securityToken) { ok in promise.resolve(ok) }
    }.runOnQueue(.main)

    /// Load a full-screen ad in the background so it is ready at the next break.
    AsyncFunction("loadInterstitial") {
      self.ads.loadInterstitial()
    }.runOnQueue(.main)

    /// Show the loaded full-screen ad. Resolves true when it has been closed, false if none was ready.
    AsyncFunction("showInterstitial") { (promise: Promise) in
      self.ads.showInterstitial { shown in promise.resolve(shown) }
    }.runOnQueue(.main)

    /// Load and show a rewarded ad. Resolves true only if the child watched it to the reward.
    AsyncFunction("showRewarded") { (promise: Promise) in
      self.ads.rewarded(wait: 20) { outcome in promise.resolve(outcome == "earned") }
    }.runOnQueue(.main)

    /// Load and show a rewarded ad, waiting at most `waitSeconds` for one. Resolves "earned", "closed" (shown but
    /// closed before the reward) or "none" (no ad came), so the app can try its backup network on "none".
    AsyncFunction("rewarded") { (waitSeconds: Double, promise: Promise) in
      self.ads.rewarded(wait: waitSeconds) { outcome in promise.resolve(outcome) }
    }.runOnQueue(.main)

    /// Whether a full-screen ad is loaded and waiting, so the app can use its backup network when it is not.
    Function("isInterstitialReady") { () -> Bool in self.ads.interstitialReady }

    /// Why the last start-up or ad did not work, in Kidoz's own words ("" when nothing has gone wrong).
    /// Kidoz gives no other way to see this on a phone, so it goes into the app's "Report a problem" email.
    Function("lastError") { () -> String in self.ads.lastError }
  }
}

/// Holds the Kidoz delegates (they must be NSObject) and the callbacks waiting on them.
public class KidozAdsBridge: NSObject, KidozInitDelegate, KidozInterstitialDelegate, KidozRewardedDelegate {
  private var onInit: ((Bool) -> Void)?
  private var interstitial: KidozInterstitialAd?
  private var interstitialLoading = false
  private var onInterstitialDone: ((Bool) -> Void)?
  private var rewarded: KidozRewardedAd?
  private var onRewardedDone: ((String) -> Void)?
  private var earned = false
  /// Counts reward requests, so the time limit of an earlier request cannot end a later one.
  private var rewardedRequest = 0
  /// Kidoz's reason for the last failure, kept so a grown-up's problem report can say why no ad came.
  private(set) var lastError = ""

  /// A full-screen ad is loaded and waiting (read from JavaScript, so kept as a plain flag).
  private(set) var interstitialReady = false

  private func note(_ what: String) {
    lastError = what
    NSLog("[KidozAds] %@", what)
  }

  func initialize(publisherId: String, securityToken: String, done: @escaping (Bool) -> Void) {
    if Kidoz.instance.isSDKInitialized() { done(true); return }
    onInit = done
    Kidoz.instance.initialize(publisherID: publisherId, securityToken: securityToken, delegate: self)
  }

  public func onInitSuccess() { onInit?(true); onInit = nil; loadInterstitial() }
  public func onInitError(_ errorMessage: String) { note("start-up: \(errorMessage)"); onInit?(false); onInit = nil }

  // MARK: full-screen ads at a break

  func loadInterstitial() {
    guard Kidoz.instance.isSDKInitialized(), interstitial == nil, !interstitialLoading else { return }
    interstitialLoading = true
    KidozInterstitialAd.load(delegate: self)
  }

  func showInterstitial(done: @escaping (Bool) -> Void) {
    // An ad that has gone stale is dropped, so a fresh one loads and the backup network is not blocked by it.
    if let ad = interstitial, !ad.isLoaded() { interstitial = nil; interstitialReady = false }
    guard let ad = interstitial, let vc = Self.topViewController() else { done(false); loadInterstitial(); return }
    interstitial = nil
    interstitialReady = false
    onInterstitialDone = done
    ad.show(viewController: vc)
  }

  public func onInterstitialAdLoaded(kidozInterstitialAd ad: KidozInterstitialAd) { interstitialLoading = false; interstitial = ad; interstitialReady = true }
  public func onInterstitialAdFailedToLoad(kidozError error: KidozError) {
    note("full-screen ad did not load: \(error.description)")
    interstitialLoading = false
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in self?.loadInterstitial() }
  }
  public func onInterstitialAdShown(kidozInterstitialAd ad: KidozInterstitialAd) {}
  public func onInterstitialImpression(kidozInterstitialAd: KidozInterstitialAd) {}
  public func onInterstitialAdFailedToShow(kidozInterstitialAd: KidozInterstitialAd, kidozError: KidozError) {
    note("full-screen ad did not show: \(kidozError.description)")
    onInterstitialDone?(false); onInterstitialDone = nil; loadInterstitial()
  }
  public func onInterstitialAdClosed(kidozInterstitialAd ad: KidozInterstitialAd) {
    onInterstitialDone?(true); onInterstitialDone = nil; loadInterstitial()
  }

  // MARK: rewarded ads the child chose

  /// Outcome "earned", "closed" or "none". No ad within `wait` seconds counts as "none": the child gets the button
  /// back (or the backup network is asked) rather than being kept waiting.
  func rewarded(wait: Double, done: @escaping (String) -> Void) {
    guard Kidoz.instance.isSDKInitialized() else { note("reward ad asked for before Kidoz had started"); done("none"); return }
    guard onRewardedDone == nil else { done("none"); return }
    onRewardedDone = done
    earned = false
    rewardedRequest += 1
    let request = rewardedRequest
    KidozRewardedAd.load(delegate: self)
    DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
      guard let self = self, self.rewardedRequest == request, self.onRewardedDone != nil, self.rewarded == nil else { return }
      self.note("reward ad: none arrived within \(Int(wait)) seconds")
      self.finishRewarded("none")
    }
  }

  private func finishRewarded(_ outcome: String) { onRewardedDone?(outcome); onRewardedDone = nil; rewarded = nil }

  public func onRewardedAdLoaded(kidozRewardedAd ad: KidozRewardedAd) {
    guard onRewardedDone != nil else { return } // the game already gave up waiting
    guard let vc = Self.topViewController() else { note("reward ad: no screen to show it on"); finishRewarded("none"); return }
    rewarded = ad
    ad.show(viewController: vc)
  }
  public func onRewardedAdFailedToLoad(kidozError error: KidozError) { note("reward ad did not load: \(error.description)"); finishRewarded("none") }
  public func onRewardedAdShown(kidozRewardedAd ad: KidozRewardedAd) {}
  public func onRewardedImpression(kidozRewardedAd: KidozRewardedAd) {}
  public func onRewardedAdFailedToShow(kidozRewardedAd: KidozRewardedAd, kidozError: KidozError) { note("reward ad did not show: \(kidozError.description)"); finishRewarded("none") }
  public func onRewardReceived(kidozRewardedAd ad: KidozRewardedAd) { earned = true }
  public func onRewardedAdClosed(kidozRewardedAd ad: KidozRewardedAd) { finishRewarded(earned ? "earned" : "closed") }

  /// The screen on top right now, so the ad is presented over the game.
  static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
    var vc = window?.rootViewController
    while let next = vc?.presentedViewController { vc = next }
    return vc
  }
}

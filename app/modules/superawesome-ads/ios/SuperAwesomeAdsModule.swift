// Curio Island on iPhone and iPad: SuperAwesome (AwesomeAds), the second kids-safe ad network, asked only when Kidoz
// has no ad. Like Kidoz it is allowed in Apple's Kids Category (guideline 1.3: contextual ads, every creative
// reviewed by people, no tracking). The game decides when an ad may appear; this module only loads and shows.
// API from the SDK's own Swift interface and docs (sdks.superawesome.com/docs/ios), SDK 10.2.6.
import ExpoModulesCore
import SuperAwesome
import UIKit

public class SuperAwesomeAdsModule: Module {
  private let ads = SuperAwesomeBridge()

  public func definition() -> ModuleDefinition {
    Name("SuperAwesomeAds")

    /// Start the SDK. Resolves true once it is ready. `testMode` shows SuperAwesome's test ads.
    AsyncFunction("initialize") { (testMode: Bool, promise: Promise) in
      self.ads.initialize(testMode: testMode) { ok in promise.resolve(ok) }
    }.runOnQueue(.main)

    /// Load a full-screen ad in the background so it is ready at the next break.
    AsyncFunction("loadInterstitial") { (placementId: Int) in
      self.ads.loadInterstitial(placementId)
    }.runOnQueue(.main)

    Function("isInterstitialReady") { () -> Bool in self.ads.interstitialReady }

    /// Show the loaded full-screen ad. Resolves true when it has been closed, false if none was ready.
    AsyncFunction("showInterstitial") { (placementId: Int, promise: Promise) in
      self.ads.showInterstitial(placementId) { shown in promise.resolve(shown) }
    }.runOnQueue(.main)

    /// Load and play a video ad for a reward, waiting at most `waitSeconds` for it. Resolves "earned" (watched to
    /// the end), "closed" (closed early) or "none" (no ad came).
    AsyncFunction("rewarded") { (placementId: Int, waitSeconds: Double, promise: Promise) in
      self.ads.rewarded(placementId, wait: waitSeconds) { outcome in promise.resolve(outcome) }
    }.runOnQueue(.main)

    /// Why the last ad did not come ("" when nothing has gone wrong), for the grown-ups' problem report.
    Function("lastError") { () -> String in self.ads.lastError }
  }
}

final class SuperAwesomeBridge {
  private var started = false
  private var starting: [(Bool) -> Void] = []
  private var interstitialLoading = false
  private(set) var interstitialReady = false
  private var onInterstitialDone: ((Bool) -> Void)?
  private var onRewardedDone: ((String) -> Void)?
  private var rewardedShowing = false
  private var earned = false
  /// Counts reward requests, so the time limit of an earlier request cannot end a later one.
  private var rewardedRequest = 0
  private(set) var lastError = ""

  private func note(_ what: String) {
    lastError = what
    NSLog("[SuperAwesomeAds] %@", what)
  }

  func initialize(testMode: Bool, done: @escaping (Bool) -> Void) {
    if started { done(true); return }
    starting.append(done)
    guard starting.count == 1 else { return }
    AwesomeAds.initSDK(configuration: Configuration(environment: .production, logging: false)) { [weak self] in
      DispatchQueue.main.async {
        guard let self = self else { return }
        self.started = true
        // Kids' safety: a grown-up's sum before any link leaves the app, and a "you are leaving" page first.
        InterstitialAd.enableParentalGate(); InterstitialAd.enableBumperPage(); InterstitialAd.setOrientationAny()
        VideoAd.enableParentalGate(); VideoAd.enableBumperPage(); VideoAd.setOrientationAny()
        // The reward needs the video watched to the end, but a child is never trapped in it.
        VideoAd.enableCloseButtonWithCustomDelay(delay: 10)
        InterstitialAd.setTestMode(testMode); VideoAd.setTestMode(testMode)
        let waiting = self.starting; self.starting = []
        waiting.forEach { $0(true) }
      }
    }
  }

  // MARK: full-screen ads at a break

  func loadInterstitial(_ placementId: Int) {
    guard started, placementId > 0, !interstitialReady, !interstitialLoading else { return }
    interstitialLoading = true
    InterstitialAd.setCallback({ [weak self] pid, event in
      DispatchQueue.main.async { self?.interstitialEvent(pid, event) }
    }, forPlacement: placementId)
    InterstitialAd.load(placementId)
  }

  private func interstitialEvent(_ pid: Int, _ event: AdEvent) {
    switch event {
    case .adLoaded, .adAlreadyLoaded:
      interstitialLoading = false; interstitialReady = true
    case .adEmpty, .adFailedToLoad:
      interstitialLoading = false; interstitialReady = false
      note(event == .adEmpty ? "full-screen ad: no ad available" : "full-screen ad did not load")
      DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in self?.loadInterstitial(pid) }
    case .adFailedToShow:
      note("full-screen ad did not show")
      onInterstitialDone?(false); onInterstitialDone = nil; loadInterstitial(pid)
    case .adClosed:
      onInterstitialDone?(true); onInterstitialDone = nil; loadInterstitial(pid)
    default: break
    }
  }

  func showInterstitial(_ placementId: Int, done: @escaping (Bool) -> Void) {
    guard interstitialReady, let vc = Self.topViewController() else { done(false); loadInterstitial(placementId); return }
    interstitialReady = false
    onInterstitialDone = done
    InterstitialAd.play(placementId, fromVC: vc)
  }

  // MARK: rewarded video the child chose

  func rewarded(_ placementId: Int, wait: Double, done: @escaping (String) -> Void) {
    guard started, placementId > 0 else { note("reward ad asked for before SuperAwesome had started"); done("none"); return }
    guard onRewardedDone == nil else { done("none"); return }
    onRewardedDone = done
    earned = false
    rewardedShowing = false
    rewardedRequest += 1
    let request = rewardedRequest
    VideoAd.setCallback({ [weak self] pid, event in
      DispatchQueue.main.async { self?.videoEvent(pid, event) }
    }, forPlacement: placementId)
    VideoAd.load(withPlacementId: placementId)
    DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
      guard let self = self, self.rewardedRequest == request, self.onRewardedDone != nil, !self.rewardedShowing else { return }
      self.note("reward ad: none arrived within \(Int(wait)) seconds")
      self.finishRewarded("none")
    }
  }

  private func videoEvent(_ pid: Int, _ event: AdEvent) {
    guard onRewardedDone != nil else { return } // the app already gave up waiting
    switch event {
    case .adLoaded, .adAlreadyLoaded:
      guard !rewardedShowing else { return }
      guard let vc = Self.topViewController() else { note("reward ad: no screen to show it on"); finishRewarded("none"); return }
      rewardedShowing = true
      VideoAd.play(withPlacementId: pid, fromVc: vc)
    case .adEmpty: note("reward ad: no ad available"); finishRewarded("none")
    case .adFailedToLoad: note("reward ad did not load"); finishRewarded("none")
    case .adFailedToShow: note("reward ad did not show"); finishRewarded("none")
    case .adEnded: earned = true
    case .adClosed: finishRewarded(earned ? "earned" : "closed")
    default: break
    }
  }

  private func finishRewarded(_ outcome: String) {
    onRewardedDone?(outcome); onRewardedDone = nil; rewardedShowing = false
  }

  /// The screen on top right now, so the ad is presented over the game.
  static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
    var vc = window?.rootViewController
    while let next = vc?.presentedViewController { vc = next }
    return vc
  }
}

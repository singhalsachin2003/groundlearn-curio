// Curio Island on Android: kid-safe full-screen and rewarded ads through Kidoz, tried before AdMob
// (src/ads.android.ts). The game decides when an ad may appear; this module only loads and shows.
// API from Kidoz's Android sample app (Kidoz-SDK/kidoz-mobile-sdk, Direct/Android, SDK 11.0.0).
package com.groundlearn.kidozads

import android.os.Handler
import android.os.Looper
import android.util.Log
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import net.kidoz.ads.fullscreen.interstitial.KidozInterstitialAd
import net.kidoz.ads.fullscreen.interstitial.KidozInterstitialAdCallback
import net.kidoz.ads.fullscreen.rewarded.KidozRewardedAd
import net.kidoz.ads.fullscreen.rewarded.KidozRewardedAdCallback
import net.kidoz.sdk.Kidoz
import net.kidoz.sdk.KidozError
import net.kidoz.sdk.KidozInitializationListener

class KidozAdsModule : Module() {
  // Kidoz callbacks may arrive on any thread; all state below is only touched on the main thread.
  private val main = Handler(Looper.getMainLooper())
  private fun onMain(block: () -> Unit) { if (Looper.myLooper() == Looper.getMainLooper()) block() else main.post(block) }

  private var started = false
  private var starting: MutableList<Promise> = mutableListOf()
  private var interstitial: KidozInterstitialAd? = null
  private var interstitialLoading = false
  private var onInterstitialDone: ((Boolean) -> Unit)? = null
  private var onRewardedDone: ((String) -> Unit)? = null
  private var rewardTimeout: Runnable? = null
  private var earned = false
  private var shown = false
  /** Kidoz's reason for the last failure, kept so a grown-up's problem report can say why no ad came. */
  private var lastError = ""

  private fun note(what: String) { lastError = what; Log.w("KidozAds", what) }

  override fun definition() = ModuleDefinition {
    Name("KidozAds")

    /** Start the Kidoz SDK. Resolves true once it is ready, false if it could not start. */
    AsyncFunction("initialize") { publisherId: String, securityToken: String, promise: Promise ->
      onMain {
        if (started) { promise.resolve(true); return@onMain }
        val activity = appContext.currentActivity
        if (activity == null) { note("start-up: no screen yet"); promise.resolve(false); return@onMain }
        starting.add(promise)
        if (starting.size > 1) return@onMain
        Kidoz.initialize(activity, publisherId, securityToken, object : KidozInitializationListener {
          override fun onInitSuccess() = onMain {
            started = true
            starting.forEach { it.resolve(true) }; starting.clear()
            loadInterstitial()
          }
          override fun onInitError(error: KidozError) = onMain {
            note("start-up: ${error.message}")
            starting.forEach { it.resolve(false) }; starting.clear()
          }
        })
      }
    }

    /** Load a full-screen ad in the background so it is ready at the next break. */
    AsyncFunction("loadInterstitial") { onMain { loadInterstitial() } }

    /** Whether a full-screen Kidoz ad is loaded right now (so the app can fall back to AdMob at once if not). */
    Function("isInterstitialReady") { interstitial != null }

    /** Show the loaded full-screen ad. Resolves true when it has been closed, false if none was ready. */
    AsyncFunction("showInterstitial") { promise: Promise ->
      onMain {
        val ad = interstitial
        if (ad == null) { promise.resolve(false); loadInterstitial(); return@onMain }
        interstitial = null
        onInterstitialDone = { closed -> promise.resolve(closed) }
        ad.show()
      }
    }

    /** iOS-compatible: load and show a rewarded ad, true only if the child watched it to the reward. */
    AsyncFunction("showRewarded") { promise: Promise -> onMain { rewarded { r -> promise.resolve(r == "earned") } } }

    /** Android: load and show a rewarded ad. "earned" (watched to the reward), "closed" (shown but closed early)
     * or "none" (no ad came, so the app may ask AdMob instead). Waits at most `waitSeconds` for an ad. */
    AsyncFunction("rewarded") { waitSeconds: Double, promise: Promise -> onMain { rewarded(waitSeconds) { r -> promise.resolve(r) } } }

    /** Why the last start-up or ad did not work, in Kidoz's own words ("" when nothing has gone wrong). */
    Function("lastError") { lastError }
  }

  private fun loadInterstitial() {
    if (!started || interstitial != null || interstitialLoading) return
    interstitialLoading = true
    KidozInterstitialAd.load(object : KidozInterstitialAdCallback {
      override fun onAdLoaded(ad: KidozInterstitialAd) = onMain { interstitialLoading = false; interstitial = ad }
      override fun onAdFailedToLoad(error: KidozError) = onMain {
        note("full-screen ad did not load: $error")
        interstitialLoading = false
        main.postDelayed({ loadInterstitial() }, 60_000)
      }
      override fun onAdShown(ad: KidozInterstitialAd) {}
      override fun onAdImpression(ad: KidozInterstitialAd) {}
      override fun onAdFailedToShow(ad: KidozInterstitialAd, error: KidozError) = onMain {
        note("full-screen ad did not show: $error")
        onInterstitialDone?.invoke(false); onInterstitialDone = null; loadInterstitial()
      }
      override fun onAdClosed(ad: KidozInterstitialAd) = onMain {
        onInterstitialDone?.invoke(true); onInterstitialDone = null; loadInterstitial()
      }
    })
  }

  private fun finishRewarded(result: String) {
    rewardTimeout?.let { main.removeCallbacks(it) }; rewardTimeout = null
    val done = onRewardedDone; onRewardedDone = null
    done?.invoke(result)
  }

  private fun rewarded(waitSeconds: Double = 20.0, done: (String) -> Unit) {
    if (!started) { note("reward ad asked for before Kidoz had started"); done("none"); return }
    if (onRewardedDone != null) { done("none"); return }
    onRewardedDone = done; earned = false; shown = false
    // No ad in time: hand back "none" so the child is not kept waiting (and AdMob can be tried).
    rewardTimeout = Runnable { if (!shown) { note("reward ad: none arrived within ${waitSeconds.toInt()} seconds"); finishRewarded("none") } }
      .also { main.postDelayed(it, (waitSeconds * 1000).toLong()) }
    KidozRewardedAd.load(object : KidozRewardedAdCallback {
      override fun onAdLoaded(ad: KidozRewardedAd) = onMain {
        if (onRewardedDone == null) return@onMain // the app already gave up waiting
        shown = true
        rewardTimeout?.let { main.removeCallbacks(it) }; rewardTimeout = null
        ad.show()
      }
      override fun onAdFailedToLoad(error: KidozError) = onMain { note("reward ad did not load: $error"); finishRewarded("none") }
      override fun onAdShown(ad: KidozRewardedAd) {}
      override fun onAdImpression(ad: KidozRewardedAd) {}
      override fun onAdFailedToShow(ad: KidozRewardedAd, error: KidozError) = onMain { note("reward ad did not show: $error"); finishRewarded("none") }
      override fun onRewardReceived(ad: KidozRewardedAd) = onMain { earned = true }
      override fun onAdClosed(ad: KidozRewardedAd) = onMain { finishRewarded(if (earned) "earned" else "closed") }
    })
  }
}

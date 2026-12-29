package expo.modules.agesignals

import android.content.Context
import android.content.pm.ApplicationInfo
import com.google.android.gms.tasks.Task
import com.google.android.play.agesignals.AgeSignalsAccessRequest
import com.google.android.play.agesignals.AgeSignalsAccessResult
import com.google.android.play.agesignals.AgeSignalsException
import com.google.android.play.agesignals.AgeSignalsManager
import com.google.android.play.agesignals.AgeSignalsManagerFactory
import com.google.android.play.agesignals.AgeSignalsRequest
import com.google.android.play.agesignals.AgeSignalsResult
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest
import com.google.android.play.agesignals.ApplicableAgeFeaturesResult
import com.google.android.play.agesignals.model.AgeSignalsStatus
import com.google.android.play.agesignals.model.ApplicableAgeFeature
import com.google.android.play.agesignals.testing.FakeAgeSignalsManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Google Play's age signals, cut down to what the app may know: whether the law requires the
 * age range to be shared, and the range itself. The install id and dates Google also returns
 * are never passed on.
 */
class AgeSignalsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val playManager by lazy { AgeSignalsManagerFactory.create(context.applicationContext) }

  private var fakeManager: AgeSignalsManager? = null

  private val manager: AgeSignalsManager
    get() = fakeManager ?: playManager

  override fun definition() = ModuleDefinition {
    Name("AgeSignals")

    AsyncFunction("isSharingRequired") { promise: Promise ->
      manager.getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
        .settle(promise) { it.features().contains(ApplicableAgeFeature.MANDATORY_SHARING) }
    }

    /** Resolves with [lower, upper], or null when Google has no range to share. */
    AsyncFunction("requestRange") { promise: Promise ->
      val request = AgeSignalsAccessRequest.builder().setActivity(appContext.throwingActivity).build()
      val current = manager
      current.requestAgeSignalsAccess(request)
        .addOnCanceledListener { promise.reject(cancelled()) }
        .addOnFailureListener { promise.reject(coded(it)) }
        .addOnSuccessListener { access ->
          if (access.ageSignalsStatus() != AgeSignalsStatus.SHARED) {
            promise.resolve(null)
          } else {
            current.checkAgeSignals(AgeSignalsRequest.builder().build())
              .settle(promise) { listOf(it.ageLower(), it.ageUpper()) }
          }
        }
    }

    /** Test ranges without a Play install. Refused outside debuggable builds. */
    Function("setFake") { required: Boolean, status: Int, lower: Int?, upper: Int? ->
      if (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE == 0) {
        throw CodedException("ERR_AGE_SIGNALS_NOT_DEBUGGABLE", "Fake age signals need a debuggable build", null)
      }
      val features = if (required) setOf(ApplicableAgeFeature.MANDATORY_SHARING) else emptySet()
      fakeManager = FakeAgeSignalsManager().apply {
        setNextApplicableAgeFeaturesResult(ApplicableAgeFeaturesResult.builder().setFeatures(features).build())
        setNextAgeSignalsAccessResult(AgeSignalsAccessResult.builder().setAgeSignalsStatus(status).build())
        setNextAgeSignalsResult(AgeSignalsResult.builder().setAgeLower(lower).setAgeUpper(upper).build())
      }
    }
  }
}

private fun <T> Task<T>.settle(promise: Promise, value: (T) -> Any?) {
  addOnCanceledListener { promise.reject(cancelled()) }
  addOnFailureListener { promise.reject(coded(it)) }
  addOnSuccessListener { promise.resolve(value(it)) }
}

private fun cancelled() = CodedException("ERR_AGE_SIGNALS_CANCELLED", "The age signals request was cancelled", null)

/** Codes: https://developer.android.com/google/play/age-signals/handle-errors */
private fun coded(error: Exception): CodedException {
  val code = (error as? AgeSignalsException)?.status?.statusCode
  return CodedException(code?.toString() ?: "ERR_AGE_SIGNALS", error.message ?: "Age signals failed", error)
}

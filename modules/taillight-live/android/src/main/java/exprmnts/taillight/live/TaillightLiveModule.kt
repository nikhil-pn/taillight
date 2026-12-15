package exprmnts.taillight.live

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge for the ride service: start / stop / refresh / read the latest state the service saved. */
class TaillightLiveModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TaillightLive")

    Function("start") { config: String ->
      val i = Intent(context, RideService::class.java).setAction(RideService.ACTION_START).putExtra(RideService.EXTRA_CONFIG, config)
      ContextCompat.startForegroundService(context, i)
      true
    }

    Function("stop") {
      if (RideService.running) {
        context.startService(Intent(context, RideService::class.java).setAction(RideService.ACTION_STOP))
      }
      true
    }

    Function("refresh") {
      if (RideService.running) {
        context.startService(Intent(context, RideService::class.java).setAction(RideService.ACTION_REFRESH))
      }
      RideService.running
    }

    Function("testAlarm") {
      if (RideService.running) {
        context.startService(Intent(context, RideService::class.java).setAction(RideService.ACTION_TEST_ALARM))
      }
      RideService.running
    }

    Function("setSize") { size: Double ->
      if (RideService.running) {
        context.startService(
          Intent(context, RideService::class.java).setAction(RideService.ACTION_SET_SIZE).putExtra(RideService.EXTRA_SIZE, size),
        )
      }
      RideService.running
    }

    Function("isRunning") { RideService.running }

    Function("getState") { RideService.readState(context) }

    Function("clearState") {
      RideService.clearState(context)
      true
    }
  }
}

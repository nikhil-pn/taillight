package exprmnts.taillight.live

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.DecimalFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlin.math.roundToLong

/**
 * A ride = one open position pinned to the lock screen.
 *
 * Runs as a foreground service so it keeps going with the screen locked and the app closed. Every
 * `intervalSec` it asks the Taillight proxy for a fresh CoinGecko pool snapshot (the CoinGecko key stays on
 * the proxy), redraws one ongoing notification, and when the price or the pool's liquidity crosses one of the
 * rider's thresholds it raises a separate heads-up alarm with an Exit action.
 */
class RideService : Service() {
  companion object {
    const val ACTION_START = "exprmnts.taillight.live.START"
    const val ACTION_STOP = "exprmnts.taillight.live.STOP"
    const val ACTION_REFRESH = "exprmnts.taillight.live.REFRESH"
    const val ACTION_TEST_ALARM = "exprmnts.taillight.live.TEST_ALARM"
    const val ACTION_SNOOZE = "exprmnts.taillight.live.SNOOZE"
    const val ACTION_SET_SIZE = "exprmnts.taillight.live.SET_SIZE"
    const val EXTRA_CONFIG = "config"
    const val EXTRA_SIZE = "size"
    /** A snoozed alarm rings again after this long if its line is still crossed. */
    private const val SNOOZE_MS = 5 * 60_000L
    // v2: IMPORTANCE_DEFAULT. A LOW channel counts as "silent", and Android hides silent notifications on the lock screen by default.
    private const val CH_LIVE = "ride_live_v2"
    private const val CH_ALARM = "ride_alarm_v1"
    private const val ID_LIVE = 4101
    private const val ID_ALARM = 4102
    private const val PREFS = "taillight_ride"

    @Volatile var running = false

    fun readState(ctx: Context): String? = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("state", null)

    fun clearState(ctx: Context) {
      ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
    }
  }

  private var executor: ScheduledExecutorService? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private lateinit var cfg: JSONObject
  private var state = JSONObject()
  private var tts: TextToSpeech? = null
  @Volatile private var ttsReady = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    // The alarm also says what happened, so a rider hears it without looking at the phone.
    tts = TextToSpeech(this) { status ->
      ttsReady = status == TextToSpeech.SUCCESS
      tts?.language = Locale.US
      tts?.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        endRide("ended")
        return START_NOT_STICKY
      }
      ACTION_REFRESH -> {
        if (running) executor?.execute { tick() }
        return START_STICKY
      }
      ACTION_SNOOZE -> {
        // Silence the alarm now; if its line is still crossed in 5 minutes, it rings again.
        (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(ID_ALARM)
        tts?.stop()
        if (running && ::cfg.isInitialized) {
          val kind = state.optString("lastAlarmKind", "")
          if (kind.isNotEmpty() && kind != "test") {
            val rearm = state.optJSONObject("rearm") ?: JSONObject()
            rearm.put(kind, System.currentTimeMillis() + SNOOZE_MS)
            state.put("rearm", rearm)
          }
          save()
          notifyLive(state.optJSONObject("last"), "Alarm snoozed for 5 min")
        }
        return START_STICKY
      }
      ACTION_SET_SIZE -> {
        // After "Sell half" the ride goes on with what is left.
        val size = intent.getDoubleExtra(EXTRA_SIZE, -1.0)
        if (running && ::cfg.isInitialized && size > 0) {
          cfg.put("size", size)
          state.put("config", cfg)
          getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("config", cfg.toString()).apply()
          save()
          executor?.execute { tick() }
        }
        return START_STICKY
      }
      ACTION_TEST_ALARM -> {
        // Lets a rider (or a judge) hear and see the alarm without waiting for the market to move.
        if (running) {
          val snap = state.optJSONObject("last") ?: JSONObject()
          postAlarm("test", "TEST ALARM ${cfg.optString("symbol", "token")}", snap)
        }
        return START_STICKY
      }
    }
    val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val raw = intent?.getStringExtra(EXTRA_CONFIG) ?: prefs.getString("config", null)
    if (raw == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    cfg = JSONObject(raw)
    val isNewRide = intent?.getStringExtra(EXTRA_CONFIG) != null
    state = if (isNewRide) JSONObject() else prefs.getString("state", null)?.let { JSONObject(it) } ?: JSONObject()
    state.put("config", cfg)
    state.put("status", "live")
    if (!state.has("fired")) state.put("fired", JSONArray())
    if (!state.has("ticks")) state.put("ticks", 0)
    prefs.edit().putString("config", raw).putString("state", state.toString()).apply()

    ensureChannels()
    val first = buildLive(null, "Starting ride: fetching CoinGecko data…")
    ServiceCompat.startForeground(
      this,
      ID_LIVE,
      first,
      if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0,
    )
    running = true

    val maxMs = cfg.optLong("maxMinutes", 360) * 60_000
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "taillight:ride")
      .apply { acquire(maxMs) }

    executor?.shutdownNow()
    executor = Executors.newSingleThreadScheduledExecutor().also {
      // A replay plays one recorded minute per tick, so it may tick faster than a live ride.
      val minSec = if (cfg.optBoolean("replay", false)) 3L else 10L
      it.scheduleWithFixedDelay({ tick() }, 0, cfg.optLong("intervalSec", 30).coerceIn(minSec, 300), TimeUnit.SECONDS)
    }
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    tts?.shutdown()
    tts = null
    running = false
    executor?.shutdownNow()
    wakeLock?.let { if (it.isHeld) it.release() }
    super.onDestroy()
  }

  private fun endRide(status: String) {
    running = false
    executor?.shutdownNow()
    executor = null
    if (::cfg.isInitialized) {
      state.put("status", status)
      state.put("endedAt", System.currentTimeMillis())
      save()
    }
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    // A finished ride should not leave a stale "Exit now" alarm behind on the lock screen.
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(ID_ALARM)
    stopSelf()
  }

  // ---- one poll -------------------------------------------------------------------------------------------

  private fun tick() {
    try {
      val startedAt = cfg.optLong("startedAt", System.currentTimeMillis())
      if (System.currentTimeMillis() - startedAt > cfg.optLong("maxMinutes", 360) * 60_000) {
        endRide("timed out")
        return
      }
      val snap = fetchSnapshot()
      val entry = cfg.getDouble("entryPriceUsd")
      val price = snap.getDouble("priceUsd")
      val liq = snap.getDouble("liquidityUsd")
      val entryLiq = cfg.optDouble("entryLiquidityUsd", liq)
      val pnlPct = if (entry > 0) (price / entry - 1) * 100 else 0.0
      val liqDropPct = if (entryLiq > 0) (1 - liq / entryLiq) * 100 else 0.0
      snap.put("pnlPct", pnlPct)
      snap.put("liqDropPct", liqDropPct)
      snap.put("at", System.currentTimeMillis())
      snap.put("trend", trend(snap, price, entry) ?: JSONObject.NULL)
      state.put("last", snap)
      state.put("ticks", state.optInt("ticks") + 1)
      state.remove("lastError")
      checkAlarms(snap, pnlPct, liqDropPct)
      save()
      notifyLive(snap)
    } catch (e: Exception) {
      state.put("lastError", e.message ?: e.javaClass.simpleName)
      state.put("lastErrorAt", System.currentTimeMillis())
      save()
      notifyLive(state.optJSONObject("last"), "Data delayed: ${e.message ?: "network"}. Retrying.")
    }
  }

  private fun fetchSnapshot(): JSONObject {
    val base = cfg.getString("apiBase").trimEnd('/')
    var q = "token=${enc(cfg.getString("token"))}&pool=${enc(cfg.getString("pool"))}&size=${enc(cfg.getDouble("size").toBigDecimal().toPlainString())}"
    if (cfg.optBoolean("replay", false)) q += "&replay=1&step=${state.optInt("ticks")}" else q += "&quote=1"
    val conn = URL("$base/api/snapshot?$q").openConnection() as HttpURLConnection
    conn.connectTimeout = 10_000
    conn.readTimeout = 10_000
    conn.setRequestProperty("accept", "application/json")
    try {
      val code = conn.responseCode
      val body = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
      if (code !in 200..299) throw RuntimeException("proxy $code ${runCatching { JSONObject(body).optString("error") }.getOrDefault("")}".trim())
      return JSONObject(body)
    } finally {
      conn.disconnect()
    }
  }

  private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

  /**
   * On the recent trend (a straight-line fit over the last few updates, at least 90 s of market time), how many
   * minutes until the price reaches the stop or the target. A replay uses each candle's own time, so its minutes
   * are market minutes. Null when there is no clear trend or the line is already crossed.
   */
  private fun trend(snap: JSONObject, price: Double, entry: Double): JSONObject? {
    val candleAt = snap.optJSONObject("replay")?.optString("candleAt")
    // minSdk is below 26, so no java.time: the replay's candle time is a plain UTC ISO string.
    val tSec = candleAt?.takeIf { it.length >= 19 }?.let {
      runCatching {
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }
          .parse(it.substring(0, 19))!!.time / 1000.0
      }.getOrNull()
    } ?: (System.currentTimeMillis() / 1000.0)
    val hist = state.optJSONArray("hist") ?: JSONArray()
    hist.put(JSONArray().put(tSec).put(price))
    while (hist.length() > 6) hist.remove(0)
    state.put("hist", hist)
    if (hist.length() < 3 || entry <= 0) return null
    val xs = DoubleArray(hist.length()) { hist.getJSONArray(it).getDouble(0) }
    val ys = DoubleArray(hist.length()) { hist.getJSONArray(it).getDouble(1) }
    if (xs.last() - xs.first() < 90) return null
    val mx = xs.average()
    val my = ys.average()
    var num = 0.0
    var den = 0.0
    for (i in xs.indices) {
      num += (xs[i] - mx) * (ys[i] - my)
      den += (xs[i] - mx) * (xs[i] - mx)
    }
    if (den <= 0) return null
    val slope = num / den // dollars per second
    val stop = cfg.optDouble("stopPct", 0.0)
    val target = cfg.optDouble("targetPct", 0.0)
    val (kind, line) = when {
      slope < 0 && stop > 0 -> "stop" to entry * (1 - stop / 100)
      slope > 0 && target > 0 -> "target" to entry * (1 + target / 100)
      else -> return null
    }
    val minutes = (line - price) / slope / 60
    if (minutes <= 0 || minutes > 180) return null
    return JSONObject().put("kind", kind).put("minutes", minutes)
  }

  private fun trendLine(snap: JSONObject): String? {
    val t = snap.optJSONObject("trend") ?: return null
    val m = t.optDouble("minutes")
    val mins = if (m < 1) "under a minute" else "~${m.roundToLong()} min"
    return "On this trend the ${t.optString("kind")} is ${mins} away"
  }

  /** The Jupiter sell quote for the whole position, when the server could get one. */
  private fun jup(snap: JSONObject): Double? =
    if (snap.has("jupiterOutUsd") && !snap.isNull("jupiterOutUsd")) snap.optDouble("jupiterOutUsd").takeIf { it > 0 } else null

  private fun save() {
    getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("state", state.toString()).apply()
  }

  // ---- thresholds -----------------------------------------------------------------------------------------

  private fun checkAlarms(snap: JSONObject, pnlPct: Double, liqDropPct: Double) {
    val fired = state.optJSONArray("fired") ?: JSONArray().also { state.put("fired", it) }
    val rearm = state.optJSONObject("rearm") ?: JSONObject()
    fun already(kind: String): Boolean {
      if ((0 until fired.length()).none { fired.getJSONObject(it).optString("kind") == kind }) return false
      val at = rearm.optLong(kind, 0L)
      if (at > 0 && System.currentTimeMillis() >= at) {
        rearm.remove(kind) // snoozed and still crossed: ring again
        state.put("rearm", rearm)
        return false
      }
      return true
    }
    val target = cfg.optDouble("targetPct", 0.0)
    val stop = cfg.optDouble("stopPct", 0.0)
    val liqAlarm = cfg.optDouble("liqDropPct", 0.0)
    val sym = cfg.optString("symbol", "token")

    val hits = mutableListOf<Pair<String, String>>()
    if (target > 0 && pnlPct >= target && !already("target")) hits += "target" to "TARGET ${pct1(pnlPct)} $sym"
    if (stop > 0 && pnlPct <= -stop && !already("stop")) hits += "stop" to "STOP ${pct1(pnlPct)} $sym"
    if (liqAlarm > 0 && liqDropPct >= liqAlarm && !already("liquidity"))
      hits += "liquidity" to "LIQ −${fmt1(liqDropPct)}% $sym"
    // One wallet selling a big slice of the pool, from CoinGecko's trades. Rings once per trade.
    val bs = snap.optJSONObject("bigSell5m")
    val bsPct = cfg.optDouble("bigSellPct", 2.0)
    if (bs != null && bsPct > 0 && bs.optDouble("pctOfPool") >= bsPct && bs.optString("tx") != state.optString("bigSellTx")) {
      state.put("bigSellTx", bs.optString("tx"))
      hits += "bigsell" to "BIG SELL ${usd(bs.optDouble("usd"))} $sym"
    }

    for ((kind, title) in hits) {
      fired.put(
        JSONObject()
          .put("kind", kind)
          .put("at", System.currentTimeMillis())
          .put("priceUsd", snap.optDouble("priceUsd"))
          .put("liquidityUsd", snap.optDouble("liquidityUsd"))
          .put("pnlPct", pnlPct)
          .put("exitUsd", snap.optDouble("exitUsd"))
          .put("jupiterOutUsd", jup(snap) ?: JSONObject.NULL),
      )
      postAlarm(kind, title, snap)
    }
  }

  private fun postAlarm(kind: String, rawTitle: String, snap: JSONObject) {
    if (!::cfg.isInitialized) return
    val title = rawTitle
    val sym = cfg.optString("symbol", "token")
    val j = jup(snap)
    val text = if (j != null) "Sell ≈ ${usd(j)} on Jupiter · tap Sell. Liquidity ${usd(snap.optDouble("liquidityUsd"))}."
      else "Exit ≈ ${usd(snap.optDouble("exitUsd"))} · tap Sell. Liquidity ${usd(snap.optDouble("liquidityUsd"))}."
    val n = NotificationCompat.Builder(this, CH_ALARM)
      .setSmallIcon(R.drawable.ic_taillight)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText("$text\nTap Sell or exit: Jupiter quote and swap, then the end receipt.\nData by CoinGecko API"))
      .setSubText(if (cfg.optBoolean("replay", false)) "REPLAY · CoinGecko" else "CoinGecko API")
      .setColor(if (kind == "target") 0xFF2BD67B.toInt() else 0xFFFF4D4D.toInt())
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setVibrate(longArrayOf(0, 400, 200, 400, 200, 700))
      .setColorized(true)
      .setGroup("taillight_alarm")
      .setAutoCancel(true)
      .setContentIntent(openApp("taillight://exit", 11))
      .setFullScreenIntent(openApp("taillight://exit", 13), true)
      .addAction(0, "Sell all", openApp("taillight://exit?fraction=1", 12))
      .addAction(0, "Sell half", openApp("taillight://exit?fraction=0.5", 14))
      .addAction(0, "Snooze 5 min", self(ACTION_SNOOZE, 15))
      .build()
    // Rings (and vibrates) until the rider taps it, sells or snoozes: a stop on a crashing token must not be missed.
    n.flags = n.flags or Notification.FLAG_INSISTENT
    state.put("lastAlarmKind", kind)
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(ID_ALARM, n)
    speak(kind, snap)
  }

  private fun speak(kind: String, snap: JSONObject) {
    if (!ttsReady || !cfg.optBoolean("speak", true)) return
    val sym = cfg.optString("symbol", "token").lowercase(Locale.US)
    val pnl = snap.optDouble("pnlPct")
    val move = if (pnl.isNaN()) "" else "$sym is ${if (pnl >= 0) "up" else "down"} ${DecimalFormat("0").format(abs(pnl))} percent. "
    val pays = jup(snap) ?: snap.optDouble("exitUsd")
    val sell = when {
      pays.isNaN() -> ""
      pays < 1 -> "Selling now pays less than a dollar."
      else -> "Selling now pays about ${DecimalFormat("#,##0").format(pays)} dollars."
    }
    val head = when (kind) {
      "stop" -> "Stop hit."
      "target" -> "Target hit."
      "liquidity" -> "Liquidity is being pulled."
      "bigsell" -> snap.optJSONObject("bigSell5m")?.let {
        "Big sell. One wallet sold ${DecimalFormat("#,##0").format(it.optDouble("usd"))} dollars, ${DecimalFormat("0.0").format(it.optDouble("pctOfPool"))} percent of the pool."
      } ?: "Big sell."
      else -> "Taillight test alarm."
    }
    tts?.speak("$head $move$sell", TextToSpeech.QUEUE_FLUSH, null, "taillight-alarm")
  }

  // ---- the ongoing notification ---------------------------------------------------------------------------

  private fun notifyLive(snap: JSONObject?, override: String? = null) {
    if (!running) return
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(ID_LIVE, buildLive(snap, override))
  }

  private fun buildLive(snap: JSONObject?, override: String?): Notification {
    val sym = cfg.optString("symbol", "token")
    val b = NotificationCompat.Builder(this, CH_LIVE)
      .setSmallIcon(R.drawable.ic_taillight)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setWhen(cfg.optLong("startedAt", System.currentTimeMillis()))
      .setUsesChronometer(true)
      .setShowWhen(true)
      .setSubText("CoinGecko API")
      .setGroup("taillight_live")
      .setContentIntent(openApp("taillight://ride", 21))
      .addAction(0, "Sell all", openApp("taillight://exit?fraction=1", 22))
      .addAction(0, "Sell half", openApp("taillight://exit?fraction=0.5", 23))
      .addAction(0, "End ride", self(ACTION_STOP, 24))

    if (snap == null) {
      return b.setContentTitle("$sym ride").setContentText(override ?: "Waiting for data").build()
    }
    val price = snap.optDouble("priceUsd")
    val pnl = snap.optDouble("pnlPct")
    val liq = snap.optDouble("liquidityUsd")
    val liqDrop = snap.optDouble("liqDropPct")
    val exit = snap.optDouble("exitUsd")
    val impact = snap.optDouble("impactPct")
    val arrow = if (pnl >= 0) "▲" else "▼"
    // The collapsed lock-screen card has room for ~18 characters of title: keep it to the symbol and the P/L.
    val title = "$sym $arrow ${pct1(pnl)}"
    val j = jup(snap)
    val line1 = if (j != null) "${usd(price)} · sell ≈ ${usd(j)} · liq ${usd(liq)}" else "${usd(price)} · exit ≈ ${usd(exit)} · liq ${usd(liq)}"
    val target = cfg.optDouble("targetPct", 0.0)
    val stop = cfg.optDouble("stopPct", 0.0)
    val liqAlarm = cfg.optDouble("liqDropPct", 0.0)
    val sample = when (snap.optString("source")) {
      "fixture" -> "\nSAMPLE DATA (recorded): live key not set on the proxy"
      "replay" -> "\nREPLAY of a real crash: CoinGecko minute candle ${snap.optJSONObject("replay")?.optString("candleAt")?.substring(11, 16) ?: ""} UTC, 14 Dec"
      else -> ""
    }
    val big = buildString {
      trendLine(snap)?.let { append("$it\n") }
      if (j != null) {
        val route = snap.optString("jupiterRoute", "").takeIf { it.isNotBlank() && it != "null" }
        append("Sell now ≈ ${usd(j)} on Jupiter for ${qty(cfg.getDouble("size"))} $sym${if (route != null) " via $route" else ""}\n")
        append("Our CoinGecko pool estimate ${usd(exit)} (${fmt1(impact)}% impact)\n")
      } else {
        append("Exit now ≈ ${usd(exit)} for ${qty(cfg.getDouble("size"))} $sym (est. ${fmt1(impact)}% impact)\n")
      }
      append("Pool liquidity ${usd(liq)} (${if (liqDrop > 0) "−" else "+"}${fmt1(abs(liqDrop))}% since start)\n")
      append("Last 5 min: ${snap.optInt("buys5m")} buys · ${snap.optInt("sells5m")} sells\n")
      snap.optJSONObject("bigSell5m")?.let {
        append("Biggest sell, 5 min: ${usd(it.optDouble("usd"))} (${fmt1(it.optDouble("pctOfPool"))}% of the pool)\n")
      }
      append("Target ${if (target > 0) "+${fmt1(target)}%" else "off"} · Stop ${if (stop > 0) "−${fmt1(stop)}%" else "off"} · Liq alarm ${if (liqAlarm > 0) "−${fmt1(liqAlarm)}%" else "off"}\n")
      append("Updated ${SimpleDateFormat("HH:mm:ss", Locale.US).format(Date(snap.optLong("at", System.currentTimeMillis())))} · Data by CoinGecko API")
      if (override != null) append("\n$override")
      append(sample)
    }
    return b
      .setContentTitle(title)
      .setContentText(override ?: line1)
      .setStyle(NotificationCompat.BigTextStyle().bigText(big))
      .setSubText(if (snap.optString("source") == "replay") "REPLAY · CoinGecko" else "CoinGecko API")
      .setColor(if (pnl >= 0) 0xFF2BD67B.toInt() else 0xFFFF4D4D.toInt())
      .build()
  }

  private fun openApp(url: String, req: Int): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(this, req, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun self(action: String, req: Int): PendingIntent =
    PendingIntent.getService(this, req, Intent(this, RideService::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun ensureChannels() {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.deleteNotificationChannel("ride_live")
    nm.createNotificationChannel(
      NotificationChannel(CH_LIVE, "Live ride", NotificationManager.IMPORTANCE_DEFAULT).apply {
        description = "Your open position on the lock screen, refreshed with CoinGecko data"
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        setShowBadge(false)
        setSound(null, null) // shown, never heard: only the alarm channel makes noise
        enableVibration(false)
      },
    )
    nm.createNotificationChannel(
      NotificationChannel(CH_ALARM, "Ride alarms", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Target, stop and liquidity alarms"
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 400, 200, 400, 200, 700)
        enableLights(true)
        lightColor = Color.RED
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
        )
      },
    )
  }

  // ---- formatting -----------------------------------------------------------------------------------------

  private fun usd(n: Double): String {
    if (n.isNaN()) return "$–"
    val a = abs(n)
    return when {
      a >= 1_000_000 -> "$" + DecimalFormat("0.00").format(n / 1_000_000) + "M"
      a >= 10_000 -> "$" + DecimalFormat("0.0").format(n / 1_000) + "K"
      a >= 1 -> "$" + DecimalFormat("#,##0.00").format(n)
      a == 0.0 -> "$0"
      else -> "$" + java.math.BigDecimal(n).round(java.math.MathContext(4)).stripTrailingZeros().toPlainString()
    }
  }

  private fun pct(n: Double) = (if (n >= 0) "+" else "−") + DecimalFormat("0.00").format(abs(n)) + "%"
  private fun pct1(n: Double) = (if (n >= 0) "+" else "−") + DecimalFormat("0.0").format(abs(n)) + "%"
  private fun fmt1(n: Double) = DecimalFormat("0.0").format(n)
  private fun qty(n: Double) = DecimalFormat("#,##0.##").format(n)
}

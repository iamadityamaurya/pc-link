package dev.pclink.clip

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.util.Log
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext

/**
 * Keeps the link to the PC while the app is closed. Android requires a notification for that.
 * It holds no wake lock, so the phone still sleeps. When it wakes, the app checks the link.
 */
class StayService : Service(), ReactInstanceEventListener {
  private var running: ReactContext? = null // where the task was started
  private val host get() = (application as ReactApplication).reactHost
  private val wake = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { ClipModule.live?.wake() }
  }
  private val network = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(n: Network) { ClipModule.live?.wake() }
  }

  override fun onBind(intent: Intent?) = null
  override fun onCreate() {
    super.onCreate()
    if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification(this), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
    else startForeground(ID, notification(this))
    registerReceiver(wake, IntentFilter(Intent.ACTION_SCREEN_ON)) // only the system can send this one
    getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(network)
    host?.addReactInstanceEventListener(this)
  }
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    getSystemService(NotificationManager::class.java).notify(ID, notification(this))
    host?.let { h -> h.currentReactContext?.let { begin(it) } ?: h.start() }
    return START_STICKY
  }
  override fun onReactContextInitialized(context: ReactContext) = begin(context)

  /** A task that never ends. React Native stops timers in the background unless there is one. */
  private fun begin(context: ReactContext) = onMain {
    if (running !== context) {
      running = context
      HeadlessJsTaskContext.getInstance(context).startTask(HeadlessJsTaskConfig("PcLinkStay", Arguments.createMap(), 0, true))
    }
  }
  private fun onMain(f: () -> Unit) { android.os.Handler(mainLooper).post(f) }

  override fun onDestroy() {
    unregisterReceiver(wake)
    getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(network)
    host?.removeReactInstanceEventListener(this)
    super.onDestroy()
  }

  companion object {
    private const val ID = 1
    private const val CHANNEL = "link"
    var text = "Looking for your PC"

    private fun prefs(c: Context) = c.getSharedPreferences("pc-link-stay", Context.MODE_PRIVATE)
    fun wanted(c: Context) = prefs(c).getBoolean("run", false)
    fun want(c: Context, on: Boolean) {
      prefs(c).edit().putBoolean("run", on).apply()
      if (on) start(c) else c.stopService(Intent(c, StayService::class.java))
    }
    fun start(c: Context) {
      try { c.startForegroundService(Intent(c, StayService::class.java)) }
      catch (e: IllegalStateException) { Log.w("PcLink", "Android did not allow the background service now", e) }
    }
    fun say(c: Context, now: String) {
      if (now == text) return
      text = now
      if (wanted(c)) c.getSystemService(NotificationManager::class.java).notify(ID, notification(c))
    }
    private fun notification(c: Context): Notification {
      c.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CHANNEL, "Link to your PC", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
      val open = PendingIntent.getActivity(c, 0, c.packageManager.getLaunchIntentForPackage(c.packageName), PendingIntent.FLAG_IMMUTABLE)
      val give = PendingIntent.getActivity(c, 1, Intent(c, GiveActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)
      val icon = Icon.createWithResource(c, R.drawable.pclink_status)
      return Notification.Builder(c, CHANNEL).setSmallIcon(icon).setColor(0xFFA9C7F2.toInt()).setContentTitle(text).setContentText("Copied text goes both ways")
        .setContentIntent(open).setOngoing(true).setShowWhen(false)
        .addAction(Notification.Action.Builder(icon, "Send copied text to PC", give).build()).build()
    }
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) { if (StayService.wanted(c)) StayService.start(c) }
}

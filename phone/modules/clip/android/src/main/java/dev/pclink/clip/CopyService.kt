package dev.pclink.clip

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.content.res.Resources
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent

/**
 * Notices that something was copied in any app, and sends it to the PC. Off until the owner turns it on in the Android settings.
 * Android lets an app read the clipboard only while one of its windows has the focus. So after a copy, an invisible window takes it for a moment.
 */
class CopyService : AccessibilityService() {
  private val main = Handler(Looper.getMainLooper())
  private var window: View? = null
  private var quiet = 0L // Android reports the reading itself with a message, which must not count as a copy
  private val read = Runnable { look() }
  private val drop = Runnable { close() }
  private val words by lazy {
    val r = Resources.getSystem()
    fun word(name: String) = r.getIdentifier(name, "string", "android").takeIf { it != 0 }?.let { r.getString(it).trim(' ', '.').lowercase() }
    listOfNotNull(word("copy"), word("cut"), "copy", "cut")
  }

  override fun onAccessibilityEvent(e: AccessibilityEvent) {
    if (e.packageName == packageName || SystemClock.uptimeMillis() < quiet) return
    val said = (e.text + e.contentDescription).filterNotNull().map { it.toString().trim().lowercase() }
    val copied = when (e.eventType) {
      AccessibilityEvent.TYPE_VIEW_CLICKED -> said.any { s -> s.length < 40 && words.any { s == it || s.startsWith("$it ") } }
      else -> said.any { s -> s.length < 80 && ("clipboard" in s || "copied" in s) } || "clipboard" in (e.className ?: "").toString().lowercase()
    }
    if (!copied) return
    main.removeCallbacks(read)
    main.postDelayed(read, 250) // the app needs a moment to put the text there
  }
  override fun onInterrupt() {}
  override fun onDestroy() { main.removeCallbacksAndMessages(null); close(); super.onDestroy() }

  private fun look() {
    if (window != null) return
    val v = object : View(this) {
      override fun onWindowFocusChanged(has: Boolean) { super.onWindowFocusChanged(has); if (has) { take(); main.post(drop) } }
    }
    val p = WindowManager.LayoutParams(1, 1, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM, PixelFormat.TRANSLUCENT) // the last flag keeps the keyboard open
    try { getSystemService(WindowManager::class.java).addView(v, p); window = v } catch (_: RuntimeException) { return }
    main.postDelayed(drop, 800)
  }
  private fun take() {
    val m = clipboardOf(this) ?: return
    val about = m.primaryClipDescription ?: return
    if (about.timestamp == last || !about.hasMimeType("text/*") || about.extras?.getBoolean("android.content.extra.IS_SENSITIVE") == true) return
    last = about.timestamp
    quiet = SystemClock.uptimeMillis() + 1500
    val text = textOf(m) ?: return
    ClipModule.give(mapOf("text" to text, "time" to about.timestamp.toDouble(), "picked" to false, "auto" to true))
    if (ClipModule.live == null) StayService.start(this)
  }
  private fun close() {
    main.removeCallbacks(drop)
    window?.let { getSystemService(WindowManager::class.java).removeView(it) }
    window = null
  }

  companion object {
    private var last = 0L
    fun on(c: Context) = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
      .split(':').any { ComponentName.unflattenFromString(it) == ComponentName(c, CopyService::class.java) }
  }
}

package dev.pclink.clip

import android.app.Activity
import android.content.Intent

/**
 * Sends text to the PC without opening the app: selected text from the menu, or else what was copied.
 * It shows nothing. Android lets an app read the clipboard only while one of its windows is in front, and this is that window.
 */
class GiveActivity : Activity() {
  private var done = false
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (!hasFocus || done) return
    done = true
    val picked = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
    val clip = clipboardOf(this)
    ClipModule.give(
      if (picked != null) mapOf("text" to picked, "time" to System.currentTimeMillis().toDouble(), "picked" to true)
      else mapOf("text" to (textOf(clip) ?: ""), "time" to (clip?.primaryClipDescription?.timestamp ?: 0L).toDouble(), "picked" to false)
    )
    if (ClipModule.live == null) StayService.start(this) // starts the app without a screen, and it then collects the text
    finish()
    overridePendingTransition(0, 0)
  }
}

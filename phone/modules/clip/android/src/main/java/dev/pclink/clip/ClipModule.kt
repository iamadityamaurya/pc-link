package dev.pclink.clip

import android.content.ClipboardManager
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What expo-clipboard does not tell: when something was copied, and whether it was marked as secret. */
class ClipModule : Module() {
  private val clipboard
    get() = appContext.reactContext?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager

  override fun definition() = ModuleDefinition {
    Name("PcLinkClip")
    Function("peek") {
      clipboard?.primaryClipDescription?.let {
        mapOf(
          "time" to it.timestamp.toDouble(),
          "text" to it.hasMimeType("text/*"),
          "secret" to (it.extras?.getBoolean("android.content.extra.IS_SENSITIVE") ?: false)
        )
      }
    }
    Function("text") {
      clipboard?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()
    }
  }
}

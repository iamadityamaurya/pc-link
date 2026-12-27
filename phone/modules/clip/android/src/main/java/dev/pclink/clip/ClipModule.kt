package dev.pclink.clip

import android.content.ClipboardManager
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

internal fun clipboardOf(c: Context?) = c?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
internal fun textOf(m: ClipboardManager?) = m?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()

/** What expo-clipboard does not tell (when something was copied, and whether it was marked as secret), and running while the app is closed. */
class ClipModule : Module() {
  private val context get() = appContext.reactContext

  override fun definition() = ModuleDefinition {
    Name("PcLinkClip")
    Events("wake", "give")
    OnCreate { live = this@ClipModule }
    OnDestroy { if (live === this@ClipModule) live = null }

    Function("peek") {
      clipboardOf(context)?.primaryClipDescription?.let {
        mapOf(
          "time" to it.timestamp.toDouble(),
          "text" to it.hasMimeType("text/*"),
          "secret" to (it.extras?.getBoolean("android.content.extra.IS_SENSITIVE") ?: false)
        )
      }
    }
    Function("text") { textOf(clipboardOf(context)) }
    /** Text that the owner sent with one tap, once. */
    Function("given") { synchronized(Companion) { given.also { given = null } } }
    Function("stay") { on: Boolean -> context?.let { StayService.want(it, on) } }
    Function("status") { text: String -> context?.let { StayService.say(it, text) } }
  }
  fun wake() = sendEvent("wake", emptyMap<String, Any>())

  companion object {
    @Volatile var live: ClipModule? = null
    private var given: Map<String, Any>? = null
    fun give(v: Map<String, Any>) {
      synchronized(this) { given = v }
      live?.sendEvent("give", emptyMap<String, Any>())
    }
  }
}

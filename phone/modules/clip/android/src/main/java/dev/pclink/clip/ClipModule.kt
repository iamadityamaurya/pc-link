package dev.pclink.clip

import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.webkit.MimeTypeMap
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

internal fun clipboardOf(c: Context?) = c?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
internal fun textOf(m: ClipboardManager?) = m?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()

/** What expo-clipboard does not tell (when something was copied, and whether it was marked as secret), and running while the app is closed. */
class ClipModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val context get() = appContext.reactContext

  override fun definition() = ModuleDefinition {
    Name("PcLinkClip")
    Events("wake", "give", "timer")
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
    /** A timer that also runs while the app is closed. Those of React Native follow the screen, which some phones stop for apps in the background. */
    Function("later") { id: Int, ms: Double -> main.postDelayed({ sendEvent("timer", mapOf("id" to id)) }, ms.toLong()); Unit }
    Function("text") { textOf(clipboardOf(context)) }
    /** Text that the owner sent with one tap, once. */
    Function("given") { synchronized(Companion) { given.also { given = null } } }
    /** Puts a finished file where the owner can find it: photos and videos in the gallery, the rest in Downloads. Needs no permission. False on Android 9 and older. */
    AsyncFunction("keep") { path: String, name: String -> context?.let { keep(it, File(path), name) } ?: false }
    /** Opens a PC file in another app, without saving it. False when no app can show it. */
    Function("look") { url: String, name: String, size: Double ->
      try { context?.let { LookProvider.open(appContext.currentActivity ?: it, url, name, size.toLong()) } != null } catch (_: android.content.ActivityNotFoundException) { false }
    }
    /** Whether copies go out by themselves. Only the owner can change that, in the Android settings. */
    Function("auto") { context?.let { CopyService.on(it) } ?: false }
    Function("openAuto") {
      context?.let { it.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
      Unit
    }
    Function("stay") { on: Boolean -> context?.let { StayService.want(it, on) } }
    Function("status") { text: String -> context?.let { StayService.say(it, text) } }
  }
  private fun keep(c: Context, from: File, name: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
    val (place, folder) = when {
      mime.startsWith("image/") -> MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to "Pictures/PC Link"
      mime.startsWith("video/") -> MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to "Movies/PC Link"
      else -> MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to "Download/PC Link"
    }
    val about = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, name)
      put(MediaStore.MediaColumns.MIME_TYPE, mime)
      put(MediaStore.MediaColumns.RELATIVE_PATH, folder)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val to = c.contentResolver.insert(place, about) ?: return false
    try {
      c.contentResolver.openOutputStream(to)!!.use { out -> from.inputStream().use { it.copyTo(out, 1 shl 20) } }
      c.contentResolver.update(to, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
    } catch (e: Exception) { c.contentResolver.delete(to, null, null); throw e }
    return true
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

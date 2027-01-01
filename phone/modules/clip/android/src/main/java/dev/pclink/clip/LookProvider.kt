package dev.pclink.clip

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.MatrixCursor
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import android.os.ProxyFileDescriptorCallback
import android.os.storage.StorageManager
import android.provider.OpenableColumns
import android.system.ErrnoException
import android.system.OsConstants
import android.webkit.MimeTypeMap
import java.io.FileNotFoundException
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

/** Lets another app open a PC file that is not on this phone. The app reads it like any file, and each part comes from the PC when it is asked for. Nothing is stored. */
class LookProvider : ContentProvider() {
  private class Shown(val url: String, val name: String, val size: Long)

  override fun onCreate() = true
  private fun shown(uri: Uri) = files[uri.pathSegments.firstOrNull()] ?: throw FileNotFoundException("This file is closed")
  override fun getType(uri: Uri): String = mimeOf(uri.lastPathSegment ?: "")
  override fun query(uri: Uri, columns: Array<String>?, where: String?, args: Array<String>?, order: String?) = shown(uri).let { f ->
    val all = mapOf<String, Any>(OpenableColumns.DISPLAY_NAME to f.name, OpenableColumns.SIZE to f.size)
    val names = (columns ?: all.keys.toTypedArray()).filter { it in all }.toTypedArray()
    MatrixCursor(names, 1).apply { addRow(names.map { all[it] }) }
  }
  override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
    if (mode != "r") throw FileNotFoundException("Read only")
    val f = shown(uri)
    val thread = HandlerThread("look").apply { start() } // one for each opened file, so a slow one does not hold up another
    return context!!.getSystemService(StorageManager::class.java).openProxyFileDescriptor(ParcelFileDescriptor.MODE_READ_ONLY, Reader(f, thread), Handler(thread.looper))
  }
  override fun insert(uri: Uri, values: ContentValues?) = null
  override fun update(uri: Uri, values: ContentValues?, where: String?, args: Array<String>?) = 0
  override fun delete(uri: Uri, where: String?, args: Array<String>?) = 0

  private class Reader(val f: Shown, val thread: HandlerThread) : ProxyFileDescriptorCallback() {
    private val blocks = object : LinkedHashMap<Long, ByteArray>(16, 0.75f, true) { override fun removeEldestEntry(e: Map.Entry<Long, ByteArray>) = size > 12 }
    override fun onGetSize() = f.size
    override fun onRead(offset: Long, size: Int, data: ByteArray): Int {
      var done = 0
      while (done < size && offset + done < f.size) {
        val at = offset + done
        val b = blocks.getOrPut(at / BLOCK) { fetch(at / BLOCK * BLOCK) }
        val from = (at % BLOCK).toInt()
        val n = minOf(size - done, b.size - from)
        if (n <= 0) throw ErrnoException("read", OsConstants.EIO)
        b.copyInto(data, done, from, from + n)
        done += n
      }
      return done
    }
    override fun onRelease() { blocks.clear(); thread.quitSafely() }
    private fun fetch(at: Long): ByteArray {
      try {
        val c = URL(f.url).openConnection() as HttpURLConnection
        try {
          c.connectTimeout = 5000
          c.readTimeout = 30_000
          c.setRequestProperty("Range", "bytes=$at-${minOf(at + BLOCK, f.size) - 1}")
          if (c.responseCode == 206) return c.inputStream.use { it.readBytes() }
        } finally { c.disconnect() }
      } catch (_: java.io.IOException) {}
      throw ErrnoException("read", OsConstants.EIO) // the link is gone
    }
  }

  companion object {
    private const val BLOCK = 512L * 1024
    private val files: MutableMap<String, Shown> = java.util.Collections.synchronizedMap(object : LinkedHashMap<String, Shown>() { override fun removeEldestEntry(e: Map.Entry<String, Shown>) = size > 20 })
    private fun mimeOf(name: String) = name.substringAfterLast('.', "").lowercase().let { MimeTypeMap.getSingleton().getMimeTypeFromExtension(it) ?: if (it in setOf("md", "log", "ini", "yml", "yaml", "srt")) "text/plain" else "application/octet-stream" }
    /** Opens the file in the app that the owner has for it. Throws ActivityNotFoundException when there is none. */
    fun open(c: Context, url: String, name: String, size: Long) {
      val id = UUID.randomUUID().toString()
      files[id] = Shown(url, name, size)
      val uri = Uri.Builder().scheme("content").authority(c.packageName + ".look").appendPath(id).appendPath(name).build()
      c.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, mimeOf(name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}

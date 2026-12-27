package com.mioamore.homescreen

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import androidx.work.ExistingWorkPolicy
import androidx.work.ListenableWorker
import androidx.work.OneTimeWorkRequest
import androidx.work.WorkManager
import androidx.work.workDataOf
import org.json.JSONObject
import java.io.File
import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.max

/**
 * The wall. For every kind of widget it keeps a plan: which picture from which moment on, painted
 * in which shapes. The pictures are files of ours; what goes to the home screen are their pixels,
 * so the launcher never has to come and fetch anything from an app that may be asleep.
 *
 * A plan looks like this:
 * { "list": [ { "at": 1798..., "say": "20 days together", "url": "mioamore:///", "dark": false,
 *               "kiss": "A kiss is on its way to Mia", "kisses": "kisses are on their way to Mia",
 *               "pics": [ { "w": 180, "h": 200, "file": "Days-x.jpg" } ] } ] }
 * "kiss" is there where a heart is painted in the corner. A tap on it sends one, with the app closed.
 */
object Wall {
  const val TURN = "com.mioamore.homescreen.TURN"
  const val KISS = "com.mioamore.homescreen.KISS"
  private const val KISSES = "kisses"
  private const val TAG = "Wall"

  val KINDS: Map<String, Class<out Frame>> = linkedMapOf(
    "Days" to Days::class.java,
    "Note" to Note::class.java,
    "Game" to Game::class.java,
    "Stamp" to Stamp::class.java,
    "Ticket" to Ticket::class.java,
    "Print" to Print::class.java,
  )
  private fun nameOf(kind: Class<*>) = KINDS.entries.first { it.value == kind }.key

  private class Pic(val w: Float, val h: Float, val file: File)
  private class Page(val at: Long, val say: String, val url: String, val kiss: String?, val kisses: String, val dark: Boolean, val pics: List<Pic>)

  fun folder(context: Context) = File(context.filesDir, "wall").apply { mkdirs() }
  private fun kept(context: Context) = context.getSharedPreferences("wall", Context.MODE_PRIVATE)

  private fun plan(context: Context, name: String): List<Page> = runCatching {
    val list = JSONObject(kept(context).getString(name, null) ?: return emptyList()).getJSONArray("list")
    val dir = folder(context)
    (0 until list.length()).map { i ->
      val e = list.getJSONObject(i)
      val pics = e.getJSONArray("pics")
      Page(
        e.getLong("at"), e.optString("say"), e.optString("url"), e.optString("kiss").ifEmpty { null }, e.optString("kisses"), e.optBoolean("dark"),
        (0 until pics.length()).map { pics.getJSONObject(it) }.map { Pic(it.getDouble("w").toFloat(), it.getDouble("h").toFloat(), File(dir, it.getString("file"))) }.filter { it.file.exists() },
      )
    }.filter { it.pics.isNotEmpty() }.sortedBy { it.at }
  }.getOrElse {
    Log.w(TAG, "plan of $name", it)
    emptyList()
  }

  /** A new plan. Everything that hangs is drawn again, and pictures nobody needs any more are thrown away. */
  fun hang(context: Context, name: String, plan: String?) {
    val kind = KINDS[name] ?: return
    kept(context).edit().putString(name, plan).commit()
    draw(context, kind, null)
    show(context, name, kind)
    tidy(context)
  }

  private fun tidy(context: Context) {
    val needed = KINDS.keys.flatMap { n -> plan(context, n).flatMap { p -> p.pics.map { it.file.name } } }.toSet()
    // A picture that was painted only just now may still be waiting for its plan.
    folder(context).listFiles()?.forEach { if (it.name !in needed && System.currentTimeMillis() - it.lastModified() > 10 * 60_000) it.delete() }
  }

  /** What hangs where, and how large it is, held upright. In dp. */
  fun frames(context: Context): List<Map<String, Any>> {
    val manager = AppWidgetManager.getInstance(context)
    return KINDS.flatMap { (name, kind) ->
      manager.getAppWidgetIds(ComponentName(context, kind)).map { id ->
        val s = sizes(manager.getAppWidgetOptions(id)).minByOrNull { it.width }
        mapOf("name" to name, "id" to id, "w" to (s?.width ?: 0f), "h" to (s?.height ?: 0f))
      }
    }
  }

  private fun sizes(options: Bundle): List<SizeF> {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      @Suppress("DEPRECATION")
      options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)?.filter { it.width > 0 && it.height > 0 }?.takeIf { it.isNotEmpty() }?.let { return it.distinct() }
    }
    fun o(key: String) = options.getInt(key).toFloat()
    // Upright a widget is as narrow and as tall as it can be, lying down the other way round.
    return listOf(
      SizeF(o(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), o(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)),
      SizeF(o(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), o(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)),
    ).filter { it.width > 0 && it.height > 0 }
  }

  /**
   * `fresh`: the phone has asked for it, because a frame was hung up or has another size now. If
   * nothing was painted for exactly that size, the closest picture is shown and the painter called.
   * `label`: a few words over the picture, for a moment.
   */
  fun draw(context: Context, kind: Class<out Frame>, only: IntArray?, fresh: Boolean = false, label: String? = null) {
    val manager = AppWidgetManager.getInstance(context)
    val name = nameOf(kind)
    val ids = only ?: manager.getAppWidgetIds(ComponentName(context, kind))
    if (ids.isEmpty()) return
    val pages = plan(context, name)
    val now = System.currentTimeMillis()
    val page = pages.lastOrNull { it.at <= now } ?: pages.firstOrNull()
    var odd = false
    for (id in ids) {
      val sizes = sizes(manager.getAppWidgetOptions(id)).ifEmpty { listOf(SizeF(180f, 200f)) }
      val upright = sizes.minBy { it.width }
      odd = odd || (page != null && page.pics.none { abs(it.w - upright.width) < 2 && abs(it.h - upright.height) < 2 })
      // A phone allows only so many pixels in one widget. If it is too much, once more with a quarter of them.
      for (shrink in intArrayOf(1, 2, 4)) {
        try {
          manager.updateAppWidget(id, framed(context, name, page, sizes, shrink, label))
          break
        } catch (e: RuntimeException) {
          Log.w(TAG, "$name does not fit, shrink $shrink", e)
        }
      }
    }
    pages.firstOrNull { it.at > now }?.let { turnAt(context, kind, it.at) }
    if (fresh && odd) callTheApp(context)
  }

  /** One picture for each way the phone can be held. The launcher picks the right one by itself. */
  private fun framed(context: Context, name: String, page: Page?, sizes: List<SizeF>, shrink: Int, label: String?): RemoteViews {
    val done = HashMap<File, Bitmap?>()
    fun one(size: SizeF): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.wall)
      // The one whose shape is closest. What is left over is cut off, never squeezed.
      val pic = page?.pics?.minByOrNull { abs(ln((it.w / it.h) / (size.width / size.height))) + abs(ln(it.w / size.width)) * 0.05f }
      var bitmap = pic?.let { p -> done.getOrPut(p.file) { decode(p.file, shrink) } }
      if (bitmap != null && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) bitmap = round(bitmap, size, context.resources.getDimension(R.dimen.wall_round) / context.resources.displayMetrics.density)
      if (bitmap != null) views.setImageViewBitmap(R.id.wall_picture, bitmap) else views.setImageViewResource(R.id.wall_picture, R.drawable.wall_first)
      // Everything is said every time. The launcher keeps the old frame and only changes what it is
      // told: a label that was there once would stay for ever.
      fun see(id: Int, on: Boolean) = views.setViewVisibility(id, if (on) View.VISIBLE else View.GONE)
      see(R.id.wall_words, bitmap == null || label != null)
      views.setTextViewText(R.id.wall_words, label ?: context.getString(R.string.wall_open))
      see(R.id.wall_shade, page?.dark != true || bitmap == null)
      see(R.id.wall_heart, page?.kiss != null && bitmap != null)
      views.setContentDescription(R.id.wall_tap, page?.say ?: context.getString(R.string.wall_open))
      views.setOnClickPendingIntent(R.id.wall_tap, open(context, name, page?.url))
      if (page?.kiss != null) views.setOnClickPendingIntent(R.id.wall_heart, tell(context, KINDS.getValue(name), KISS))
      return views
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return RemoteViews(sizes.take(8).associateWith { one(it) })
    return one(sizes.first())
  }

  private fun decode(file: File, shrink: Int): Bitmap? = BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = shrink })

  /** Before Android 12 nobody rounds the corners of a widget, so we do it ourselves. */
  private fun round(from: Bitmap, size: SizeF, radius: Float): Bitmap {
    val scale = max(size.width / from.width, size.height / from.height)
    val (w, h) = (size.width / scale).toInt().coerceAtLeast(1) to (size.height / scale).toInt().coerceAtLeast(1)
    val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.shader = BitmapShader(from, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { setLocalMatrix(Matrix().apply { setTranslate((w - from.width) / 2f, (h - from.height) / 2f) }) }
    Canvas(out).drawRoundRect(0f, 0f, w.toFloat(), h.toFloat(), radius / scale, radius / scale, paint)
    return out
  }

  private fun open(context: Context, name: String, url: String?): PendingIntent {
    val intent = if (url.isNullOrEmpty()) context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent() else Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName)
    return PendingIntent.getActivity(context, name.hashCode(), intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun tell(context: Context, kind: Class<out Frame>, what: String) = PendingIntent.getBroadcast(context, 0, Intent(context, kind).setAction(what), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  private fun turnAt(context: Context, kind: Class<out Frame>, at: Long) {
    // Without waking the phone: a page nobody looks at can be turned the next time somebody does.
    context.getSystemService(AlarmManager::class.java)?.setWindow(AlarmManager.RTC, at + 1000, 10 * 60_000, tell(context, kind, TURN))
  }
  fun rest(context: Context, kind: Class<out Frame>) {
    context.getSystemService(AlarmManager::class.java)?.cancel(tell(context, kind, TURN))
  }

  /* ------------------------------------------------------ while the app is closed */

  /**
   * Lets the app's background task run now, although nobody has opened it: it comes round with its
   * paint box, and takes the kisses along. The same worker that wakes it every now and then.
   */
  private fun callTheApp(context: Context) {
    runCatching {
      // By name, because Expo delivers its modules ready-made. WorkManager keeps the names of all workers.
      val worker = Class.forName("expo.modules.backgroundtask.BackgroundTaskWork").asSubclass(ListenableWorker::class.java)
      val work = OneTimeWorkRequest.Builder(worker).setInputData(workDataOf("appScopeKey" to context.packageName)).build()
      WorkManager.getInstance(context).enqueueUniqueWork("mio-wall", ExistingWorkPolicy.REPLACE, work)
    }.onFailure { Log.w(TAG, "the app could not be called", it) }
  }

  /** The heart in the corner. The widget says so at once, and the kiss flies while it still says it. */
  fun kiss(context: Context, kind: Class<out Frame>) {
    val now = System.currentTimeMillis()
    val page = plan(context, nameOf(kind)).let { p -> p.lastOrNull { it.at <= now } ?: p.firstOrNull() } ?: return
    val n = synchronized(this) { (kept(context).getInt(KISSES, 0) + 1).also { kept(context).edit().putInt(KISSES, it).commit() } }
    runCatching {
      val v = context.getSystemService(Vibrator::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 40, 90, 60), -1))
    }
    draw(context, kind, null, label = if (n == 1) page.kiss else "$n ${page.kisses}")
    callTheApp(context)
    Thread.sleep(3200)
    draw(context, kind, null)
  }

  /** How many wait to be sent. Whoever asks takes them along. */
  @Synchronized
  fun takeKisses(context: Context): Int {
    val n = kept(context).getInt(KISSES, 0)
    if (n > 0) kept(context).edit().remove(KISSES).commit()
    return n
  }

  /* ------------------------------------------------- offering one to the home screen */

  private fun sample(context: Context, name: String): RemoteViews? {
    val page = plan(context, name).let { p -> p.lastOrNull { it.at <= System.currentTimeMillis() } ?: p.firstOrNull() } ?: return null
    val pic = page.pics.minByOrNull { if (name == "Ticket") it.h / it.w else abs(it.w / it.h - 0.9f) } ?: return null
    return RemoteViews(context.packageName, R.layout.wall).apply { setImageViewBitmap(R.id.wall_picture, decode(pic.file, 1) ?: return null) }
  }

  /** From Android 15 on, the phone's own list of widgets shows the two of you instead of a sample. */
  private fun show(context: Context, name: String, kind: Class<out Frame>) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
    runCatching {
      val at = ComponentName(context, kind)
      val manager = AppWidgetManager.getInstance(context)
      val views = sample(context, name)
      if (views != null) manager.setWidgetPreview(at, AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN, views) else manager.removeWidgetPreview(at, AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN)
    }.onFailure { Log.w(TAG, "preview of $name", it) }
  }

  fun pin(context: Context, name: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val kind = KINDS[name] ?: return false
    val extras = Bundle()
    runCatching { sample(context, name) }.getOrNull()?.let { extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, it) }
    return AppWidgetManager.getInstance(context).requestPinAppWidget(ComponentName(context, kind), extras, null)
  }
}

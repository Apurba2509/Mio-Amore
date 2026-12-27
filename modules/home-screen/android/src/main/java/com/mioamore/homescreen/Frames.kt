package com.mioamore.homescreen

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import kotlin.concurrent.thread

/**
 * One kind of widget. What it shows was painted by the app long before (see Wall), so none of
 * this needs the app to be open, a connection, or any JavaScript.
 */
abstract class Frame : AppWidgetProvider() {
  /** After hanging up, after a restart of the phone, after an update of the app, and every three hours. */
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = aside { Wall.draw(context, javaClass, ids, true) }

  /** Somebody has made it larger or smaller. */
  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) = aside { Wall.draw(context, javaClass, intArrayOf(id), true) }

  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      // Midnight, or the light has changed: time to turn the page.
      Wall.TURN -> aside { Wall.draw(context, javaClass, null) }
      // Somebody has tapped the heart.
      Wall.KISS -> aside { Wall.kiss(context, javaClass) }
      else -> super.onReceive(context, intent)
    }
  }

  override fun onDisabled(context: Context) = Wall.rest(context, javaClass)

  private fun aside(work: () -> Unit) {
    val done = goAsync()
    thread(name = "wall") {
      try {
        work()
      } catch (e: Throwable) {
        // The last picture stays on the wall. An app that stops because of its widget would be worse.
        Log.w("Wall", "could not draw", e)
      } finally {
        done?.finish()
      }
    }
  }
}

class Days : Frame()
class Note : Frame()
class Game : Frame()
class Stamp : Frame()
class Ticket : Frame()
class Print : Frame()

package com.mioamore.homescreen

import android.appwidget.AppWidgetManager
import android.content.Context
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The app's side of the wall: what hangs there, new pictures for it, and offering another frame. */
class HomeScreenModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HomeScreen")

    /** Where the pictures have to lie. */
    Function("folder") { Uri.fromFile(Wall.folder(context)).toString() }

    /** Every widget of ours that hangs on this phone, with its size in dp. */
    Function("frames") { Wall.frames(context) }

    /** A new plan for one kind, as described in Wall.kt. Null takes everything personal down. */
    AsyncFunction("hang") { name: String, plan: String? -> Wall.hang(context, name, plan) }

    /** Kisses somebody sent from the home screen. They have to be sent on now. */
    Function("takeKisses") { Wall.takeKisses(context) }

    /** Can this launcher be asked to take one? */
    Function("canPin") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    /** Offers one. The phone asks the person itself, and shows where it goes. */
    AsyncFunction("pin") { name: String -> Wall.pin(context, name) }
  }
}

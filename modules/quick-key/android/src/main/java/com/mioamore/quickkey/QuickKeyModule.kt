package com.mioamore.quickkey

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The slow part of a password, done by the phone's own machine code. Runs beside the app, so nothing stands still. */
class QuickKeyModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QuickKey")

    AsyncFunction("scrypt") { password: ByteArray, salt: ByteArray, n: Int, r: Int, p: Int, length: Int ->
      Scrypt.derive(password, salt, n, r, p, length)
    }
  }
}

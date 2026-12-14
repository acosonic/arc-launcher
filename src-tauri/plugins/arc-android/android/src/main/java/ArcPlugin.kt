package com.acosonic.arc.android

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

private const val STORAGE = "storage"

@TauriPlugin(
  permissions = [
    Permission(strings = [Manifest.permission.READ_EXTERNAL_STORAGE], alias = STORAGE)
  ]
)
class ArcPlugin(private val activity: Activity) : Plugin(activity) {

  /** True when shared storage can be read as ordinary files. */
  private fun granted(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      Environment.isExternalStorageManager()
    } else {
      getPermissionState(STORAGE) == PermissionState.GRANTED
    }
  }

  /**
   * Storage volumes, internal storage first. Each volume holds a folder that
   * belongs to this app (…/Android/data/<package>/files); the volume itself
   * is the part of that path before "/Android/".
   */
  private fun roots(): JSArray {
    val out = JSArray()
    val seen = HashSet<String>()
    val internal = Environment.getExternalStorageDirectory()?.absolutePath
    if (internal != null && seen.add(internal)) out.put(internal)
    for (dir in activity.getExternalFilesDirs(null)) {
      val path = dir?.absolutePath ?: continue
      val cut = path.indexOf("/Android/")
      if (cut <= 0) continue
      val root = path.substring(0, cut)
      if (seen.add(root)) out.put(root)
    }
    return out
  }

  private fun state(): JSObject {
    val ret = JSObject()
    ret.put("granted", granted())
    ret.put("roots", roots())
    return ret
  }

  @Command
  fun storageState(invoke: Invoke) {
    invoke.resolve(state())
  }

  @Command
  fun requestStorageAccess(invoke: Invoke) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      requestPermissionForAlias(STORAGE, invoke, "storagePermissionResult")
      return
    }
    if (!Environment.isExternalStorageManager()) {
      try {
        // The "All files access" switch for this app.
        val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION)
        intent.data = Uri.parse("package:" + activity.packageName)
        activity.startActivity(intent)
      } catch (e: Exception) {
        try {
          // Some devices lack the per-app screen: open the list of apps instead.
          activity.startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
        } catch (e2: Exception) {
          invoke.reject("Could not open the settings screen: " + (e2.message ?: "unknown error"))
          return
        }
      }
    }
    // The user answers on the settings screen, after this has returned.
    invoke.resolve(state())
  }

  @PermissionCallback
  fun storagePermissionResult(invoke: Invoke) {
    invoke.resolve(state())
  }
}

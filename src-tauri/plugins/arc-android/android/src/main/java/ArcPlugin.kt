package com.acosonic.arc.android

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.util.Base64
import android.webkit.WebView
import androidx.core.view.WindowCompat
import app.tauri.annotation.InvokeArg
import java.io.ByteArrayOutputStream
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
private const val ICON_SIZE = 192

@InvokeArg
class AppArgs {
  lateinit var packageName: String
}

@TauriPlugin(
  permissions = [
    Permission(strings = [Manifest.permission.READ_EXTERNAL_STORAGE], alias = STORAGE)
  ]
)
class ArcPlugin(private val activity: Activity) : Plugin(activity) {

  /**
   * The app draws under the status and navigation bars and is dark by
   * default: ask for light icons on them, or the clock is dark on dark.
   */
  override fun load(webView: WebView) {
    activity.runOnUiThread {
      try {
        val bars = WindowCompat.getInsetsController(activity.window, webView)
        bars.isAppearanceLightStatusBars = false
        bars.isAppearanceLightNavigationBars = false
      } catch (e: Exception) {
        // Cosmetic only.
      }
    }
  }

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

  /**
   * Every app that can be started from the home screen, with whether its
   * developer marked it as a game.
   */
  @Command
  fun listApps(invoke: Invoke) {
    try {
      val pm = activity.packageManager
      val launchable = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      val apps = JSArray()
      val seen = HashSet<String>()
      for (entry in pm.queryIntentActivities(launchable, 0)) {
        val info = entry.activityInfo?.applicationInfo ?: continue
        val name = info.packageName ?: continue
        if (name == activity.packageName || !seen.add(name)) continue
        @Suppress("DEPRECATION")
        val game = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && info.category == ApplicationInfo.CATEGORY_GAME) ||
          (info.flags and ApplicationInfo.FLAG_IS_GAME) != 0
        val app = JSObject()
        app.put("packageName", name)
        app.put("label", info.loadLabel(pm).toString())
        app.put("game", game)
        app.put("system", (info.flags and ApplicationInfo.FLAG_SYSTEM) != 0)
        apps.put(app)
      }
      val ret = JSObject()
      ret.put("apps", apps)
      invoke.resolve(ret)
    } catch (e: Exception) {
      invoke.reject("Could not list the installed apps: " + (e.message ?: "unknown error"))
    }
  }

  /** An app's icon as a PNG data URL. */
  @Command
  fun appIcon(invoke: Invoke) {
    try {
      val args = invoke.parseArgs(AppArgs::class.java)
      val drawable = activity.packageManager.getApplicationIcon(args.packageName)
      val bitmap = Bitmap.createBitmap(ICON_SIZE, ICON_SIZE, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      drawable.setBounds(0, 0, ICON_SIZE, ICON_SIZE)
      drawable.draw(canvas)
      val bytes = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)
      bitmap.recycle()
      val ret = JSObject()
      ret.put("icon", "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
      invoke.resolve(ret)
    } catch (e: Exception) {
      invoke.reject("No icon: " + (e.message ?: "unknown error"))
    }
  }

  /** Starts an installed app the way the home screen does. */
  @Command
  fun launchApp(invoke: Invoke) {
    try {
      val args = invoke.parseArgs(AppArgs::class.java)
      val intent = activity.packageManager.getLaunchIntentForPackage(args.packageName)
      if (intent == null) {
        invoke.reject("The app is not installed or cannot be started")
        return
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      activity.startActivity(intent)
      invoke.resolve()
    } catch (e: Exception) {
      invoke.reject("Could not start the app: " + (e.message ?: "unknown error"))
    }
  }
}

package com.studyverse.app.plugins

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * StudyFocusBlockerPlugin
 *
 * Capacitor Android Native Plugin that blocks ALL phone and third-party app notifications
 * using Android's system NotificationManager INTERRUPTION_FILTER_NONE whenever a StudyVerse
 * focus session becomes active, and cleanly restores the user's prior filter on pause/break/stop.
 */
@CapacitorPlugin(name = "StudyFocusBlocker")
class StudyFocusBlockerPlugin : Plugin() {

    private var savedInterruptionFilter: Int? = null

    private fun notificationManager(): NotificationManager {
        return context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    }

    @PluginMethod
    fun checkDndPermission(call: PluginCall) {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            notificationManager().isNotificationPolicyAccessGranted
        } else {
            true
        }
        val ret = JSObject()
        ret.put("granted", granted)
        call.resolve(ret)
    }

    @PluginMethod
    fun requestDndPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val nm = notificationManager()
            if (!nm.isNotificationPolicyAccessGranted) {
                val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                val ret = JSObject()
                ret.put("granted", false)
                call.resolve(ret)
                return
            }
        }
        val ret = JSObject()
        ret.put("granted", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun enableDndShield(call: PluginCall) {
        val ret = JSObject()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val nm = notificationManager()
            if (!nm.isNotificationPolicyAccessGranted) {
                ret.put("active", false)
                call.resolve(ret)
                return
            }
            if (savedInterruptionFilter == null) {
                savedInterruptionFilter = nm.currentInterruptionFilter
            }
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_NONE)
            ret.put("active", true)
            ret.put("previousFilter", savedInterruptionFilter)
            call.resolve(ret)
            return
        }
        ret.put("active", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun disableDndShield(call: PluginCall) {
        val ret = JSObject()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val nm = notificationManager()
            if (nm.isNotificationPolicyAccessGranted) {
                val restoreFilter = savedInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_ALL
                nm.setInterruptionFilter(restoreFilter)
                savedInterruptionFilter = null
            }
        }
        ret.put("active", false)
        call.resolve(ret)
    }
}

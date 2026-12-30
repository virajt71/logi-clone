package local.logiclone.app

import android.accessibilityservice.AccessibilityService
import android.graphics.Color
import android.graphics.PixelFormat
import android.view.Gravity
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent

/** Asks one question: does a two pixel overlay at a screen edge hear the mouse pointer? */
class EdgeService : AccessibilityService() {
    private val strips = mutableListOf<View>()

    override fun onServiceConnected() {
        val windows = getSystemService(WindowManager::class.java)
        for ((side, gravity) in listOf("left" to Gravity.START, "right" to Gravity.END)) {
            val strip = View(this)
            strip.setBackgroundColor(Color.argb(160, 0, 200, 180))
            strip.setOnHoverListener { _, event ->
                if (event.action == MotionEvent.ACTION_HOVER_ENTER && event.isFromSource(InputDevice.SOURCE_MOUSE)) {
                    ProbeLog.add("EDGE: pointer at the $side edge, y=${event.rawY.toInt()}")
                }
                false
            }
            val params = WindowManager.LayoutParams(
                2,
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT,
            )
            params.gravity = gravity or Gravity.TOP
            windows.addView(strip, params)
            strips += strip
        }
        ProbeLog.add("EDGE: strips are on screen")
    }

    override fun onDestroy() {
        val windows = getSystemService(WindowManager::class.java)
        strips.forEach(windows::removeView)
        strips.clear()
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}

    override fun onInterrupt() {}
}

package local.tactile.app

import android.os.Handler
import android.os.Looper
import android.util.Log

/** Everything the test app saw, on screen and in logcat under the tag TactileProbe. */
object ProbeLog {
    private val main = Handler(Looper.getMainLooper())
    val text = StringBuilder()
    var onChange: (() -> Unit)? = null

    fun add(line: String) {
        Log.i("TactileProbe", line)
        main.post {
            text.appendLine(line)
            onChange?.invoke()
        }
    }
}

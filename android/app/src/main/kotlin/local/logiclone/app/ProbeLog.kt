package local.logiclone.app

import android.os.Handler
import android.os.Looper
import android.util.Log

/** Everything the test app saw, on screen and in logcat under the tag LogiProbe. */
object ProbeLog {
    private val main = Handler(Looper.getMainLooper())
    val text = StringBuilder()
    var onChange: (() -> Unit)? = null

    fun add(line: String) {
        Log.i("LogiProbe", line)
        main.post {
            text.appendLine(line)
            onChange?.invoke()
        }
    }
}

package local.logiclone.hidpp

import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

const val FEATURE_SET = 0x0001
const val DEVICE_NAME = 0x0005
const val REPROG_CONTROLS_V4 = 0x1B04
const val CHANGE_HOST = 0x1814

class HidppException(message: String) : Exception(message)

data class Host(val current: Int, val count: Int)

/**
 * One connected device. [send] writes a frame; [receive] is given every notification. Requests block, so
 * call them from one worker thread and never from the thread that delivers notifications.
 */
class Device(private val send: (ByteArray) -> Unit, private val onEvent: (Report.Event) -> Unit) {
    private val answers = LinkedBlockingQueue<Report>()
    private var softwareId = 0

    fun receive(raw: ByteArray) {
        when (val report = parse(raw)) {
            is Report.Event -> onEvent(report)
            null -> {}
            else -> answers.put(report)
        }
    }

    /** A sleeping device drops what arrives while its radio wakes, so the request is sent again. */
    fun request(
        feature: Int,
        function: Int,
        params: ByteArray = ByteArray(0),
        timeoutMs: Long = 2500,
        resendMs: Long = 500,
    ): ByteArray {
        // A new id each time, so a late reply is never taken for this request's.
        softwareId = softwareId % 7 + 1
        val frame = Frame.build(feature, function, softwareId, params)
        val expected = frame[1].toInt() and 0xFF
        answers.clear()
        val deadline = System.nanoTime() + timeoutMs * 1_000_000
        while (System.nanoTime() < deadline) {
            send(frame)
            val resendAt = minOf(deadline, System.nanoTime() + resendMs * 1_000_000)
            while (true) {
                val wait = resendAt - System.nanoTime()
                if (wait <= 0) break
                when (val answer = answers.poll(wait, TimeUnit.NANOSECONDS)) {
                    is Report.Reply ->
                        if (answer.feature == feature && answer.functionAndId == expected) return answer.data
                    is Report.Error ->
                        if (answer.feature == feature && answer.functionAndId == expected) {
                            throw HidppException("HID++ error ${answer.code} from feature index $feature")
                        }
                    else -> {}
                }
            }
        }
        throw HidppException("no reply from feature index $feature")
    }

    /** The index of a feature, or null if the device does not have it. */
    fun featureIndex(id: Int): Int? =
        (request(0, 0, bytes(id shr 8, id))[0].toInt() and 0xFF).takeIf { it != 0 }

    private fun require(id: Int): Int = featureIndex(id) ?: throw HidppException("no feature 0x%04X".format(id))

    fun name(): String {
        val index = require(DEVICE_NAME)
        val length = request(index, 0)[0].toInt() and 0xFF
        var name = ByteArray(0)
        while (name.size < length) {
            val chunk = request(index, 1, bytes(name.size))
            name += chunk.copyOf(minOf(chunk.size, length - name.size))
        }
        return String(name, Charsets.UTF_8).trimEnd('\u0000')
    }

    fun features(): List<Int> {
        val index = require(FEATURE_SET)
        val count = request(index, 0)[0].toInt() and 0xFF
        return (1..count).map { word(request(index, 1, bytes(it)), 0) }
    }

    /** Control ids that can be diverted to software. */
    fun divertibleControls(): List<Int> {
        val index = require(REPROG_CONTROLS_V4)
        val count = request(index, 0)[0].toInt() and 0xFF
        return (0 until count).mapNotNull { i ->
            val info = request(index, 1, bytes(i))
            word(info, 0).takeIf { info[4].toInt() and 0x20 != 0 }
        }
    }

    /** While diverted a control reports here instead of doing its own job. The device forgets on power off. */
    fun divert(control: Int, on: Boolean) {
        request(require(REPROG_CONTROLS_V4), 3, bytes(control shr 8, control, if (on) 0x03 else 0x02, 0, 0))
    }

    fun host(): Host? {
        val data = request(require(CHANGE_HOST), 0)
        return Host(data[1].toInt() and 0xFF, data[0].toInt() and 0xFF).takeIf { it.count > 1 }
    }

    /** Nothing is answered when this works, as the link is already gone. */
    fun changeHost(host: Int) {
        val index = require(CHANGE_HOST)
        val now = this.host() ?: throw HidppException("this device cannot switch")
        if (host !in 0 until now.count || host == now.current) throw HidppException("cannot switch to channel ${host + 1}")
        send(Frame.build(index, 1, 6, bytes(host)))
    }
}

fun bytes(vararg values: Int): ByteArray = ByteArray(values.size) { values[it].toByte() }

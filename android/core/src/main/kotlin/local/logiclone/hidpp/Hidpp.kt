package local.logiclone.hidpp

/**
 * HID++ 2.0 as carried by Logitech's Bluetooth LE service: a long report without its report id and
 * device index, so `[feature, function|software id, 16 parameters]`.
 */
object Frame {
    const val LENGTH = 18

    fun build(feature: Int, function: Int, softwareId: Int, params: ByteArray = ByteArray(0)): ByteArray {
        require(params.size <= LENGTH - 2) { "too many parameters" }
        val frame = ByteArray(LENGTH)
        frame[0] = feature.toByte()
        frame[1] = ((function and 0x0F shl 4) or (softwareId and 0x0F)).toByte()
        params.copyInto(frame, 2)
        return frame
    }
}

sealed interface Report {
    class Reply(val feature: Int, val functionAndId: Int, val data: ByteArray) : Report
    class Error(val feature: Int, val functionAndId: Int, val code: Int) : Report
    /** Sent by the device on its own: software id 0. */
    class Event(val feature: Int, val function: Int, val data: ByteArray) : Report
}

fun parse(raw: ByteArray): Report? {
    if (raw.size < 3) return null
    val first = raw[0].toInt() and 0xFF
    val second = raw[1].toInt() and 0xFF
    // An error is [0xFF or 0x8F, feature, function|id, code].
    if (first == 0xFF || first == 0x8F) {
        if (raw.size < 4) return null
        return Report.Error(second, raw[2].toInt() and 0xFF, raw[3].toInt() and 0xFF)
    }
    val data = raw.copyOfRange(2, raw.size)
    return if (second and 0x0F == 0) Report.Event(first, second shr 4, data) else Report.Reply(first, second, data)
}

fun word(data: ByteArray, at: Int): Int = (data[at].toInt() and 0xFF shl 8) or (data[at + 1].toInt() and 0xFF)

/** The control ids held down, from a diverted-buttons event of feature 0x1B04. */
fun heldControls(data: ByteArray): List<Int> =
    (0..3).mapNotNull { i -> if (data.size >= i * 2 + 2) word(data, i * 2).takeIf { it != 0 } else null }

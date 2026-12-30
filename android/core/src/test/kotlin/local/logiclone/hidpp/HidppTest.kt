package local.logiclone.hidpp

import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertIs
import kotlin.test.assertNull

/** A device that answers each frame with what [reply] makes of it. */
private fun fake(events: MutableList<Report.Event> = mutableListOf(), reply: (ByteArray) -> List<ByteArray>): Device {
    lateinit var device: Device
    device = Device({ frame -> reply(frame).forEach(device::receive) }, events::add)
    return device
}

private fun answer(frame: ByteArray, vararg data: Int) = byteArrayOf(frame[0], frame[1]) + bytes(*data)

class HidppTest {
    @Test
    fun framesAreTheLongReportWithoutIdAndIndex() {
        val frame = Frame.build(0x09, 1, 0x0A, bytes(2))
        assertEquals(18, frame.size)
        assertContentEquals(bytes(0x09, 0x1A, 0x02, 0), frame.copyOf(4))
    }

    @Test
    fun reportsAreToldApart() {
        assertIs<Report.Reply>(parse(bytes(5, 0x13, 1)))
        assertIs<Report.Event>(parse(bytes(8, 0x00, 0, 0x53)))
        assertEquals(9, (parse(bytes(0xFF, 5, 0x13, 9)) as Report.Error).code)
        assertNull(parse(bytes(1)))
    }

    @Test
    fun heldControlsStopAtEmptySlots() {
        assertEquals(listOf(0x53, 0x56), heldControls(bytes(0, 0x53, 0, 0x56, 0, 0, 0, 0)))
        assertEquals(emptyList(), heldControls(bytes(0, 0)))
    }

    @Test
    fun aRequestIgnoresAnotherRequestsReplyAndPassesEventsOn() {
        val events = mutableListOf<Report.Event>()
        val device = fake(events) { frame ->
            listOf(bytes(8, 0, 0, 0x53), bytes(frame[0].toInt(), 0x0F, 9), answer(frame, 4))
        }
        assertEquals(4, device.featureIndex(CHANGE_HOST))
        assertEquals(1, events.size)
    }

    @Test
    fun aDroppedRequestIsSentAgain() {
        var sent = 0
        val device = fake { frame -> if (++sent < 2) emptyList() else listOf(answer(frame, 7)) }
        assertEquals(7, device.request(0, 0, resendMs = 20)[0].toInt())
        assertEquals(2, sent)
    }

    @Test
    fun errorsAndSilenceFail() {
        val refused = fake { frame -> listOf(bytes(0xFF, frame[0].toInt(), frame[1].toInt(), 2)) }
        assertFailsWith<HidppException> { refused.request(3, 0) }
        assertFailsWith<HidppException> { fake { emptyList() }.request(3, 0, timeoutMs = 50, resendMs = 20) }
    }

    @Test
    fun aLongNameComesInPieces() {
        val name = "MX Mechanical Mini Keyboard"
        val device = fake { frame ->
            listOf(
                when {
                    frame[0].toInt() == 0 -> answer(frame, 3)
                    frame[1].toInt() shr 4 == 0 -> answer(frame, name.length)
                    else -> byteArrayOf(frame[0], frame[1]) +
                        name.drop(frame[2].toInt()).take(16).padEnd(16, '\u0000').toByteArray()
                },
            )
        }
        assertEquals(name, device.name())
    }
}

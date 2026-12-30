package local.logiclone.app

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothProfile
import android.content.Context
import android.os.Build
import java.util.UUID
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit

private val SERVICE = UUID.fromString("00010000-0000-1000-8000-011f2000046d")
private val CHARACTERISTIC = UUID.fromString("00010001-0000-1000-8000-011f2000046d")
private val NOTIFY_CONFIG = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")

fun hex(bytes: ByteArray) = bytes.joinToString(" ") { "%02X".format(it) }

/** The HID++ characteristic of a bonded device. BLUETOOTH_CONNECT is asked for before this is used. */
@SuppressLint("MissingPermission")
@Suppress("DEPRECATION")
class GattLink(
    context: Context,
    target: BluetoothDevice,
    private val onReady: () -> Unit,
    private val onReport: (ByteArray) -> Unit,
) {
    private var characteristic: BluetoothGattCharacteristic? = null
    private val written = Semaphore(1)

    private val callback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            ProbeLog.add("connection state $newState, status $status")
            if (newState == BluetoothProfile.STATE_CONNECTED) gatt.discoverServices()
        }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            gatt.services.forEach { ProbeLog.add("service ${it.uuid}") }
            val found = gatt.getService(SERVICE)?.getCharacteristic(CHARACTERISTIC)
            if (found == null) {
                ProbeLog.add("FAIL: the Logitech HID++ characteristic is not there")
                return
            }
            ProbeLog.add("HID++ characteristic found, properties 0x%02X".format(found.properties))
            characteristic = found
            gatt.setCharacteristicNotification(found, true)
            val config = found.getDescriptor(NOTIFY_CONFIG)
            config.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
            gatt.writeDescriptor(config)
        }

        override fun onDescriptorWrite(gatt: BluetoothGatt, descriptor: BluetoothGattDescriptor, status: Int) {
            ProbeLog.add("notifications on, status $status")
            if (status == BluetoothGatt.GATT_SUCCESS) onReady()
        }

        override fun onCharacteristicWrite(gatt: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) {
            if (status != BluetoothGatt.GATT_SUCCESS) ProbeLog.add("write failed, status $status")
            written.release()
        }

        override fun onCharacteristicChanged(gatt: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray) {
            received(value)
        }

        @Deprecated("Android 12")
        override fun onCharacteristicChanged(gatt: BluetoothGatt, c: BluetoothGattCharacteristic) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) received(c.value.clone())
        }
    }

    private fun received(value: ByteArray) {
        ProbeLog.add("<- ${hex(value)}")
        onReport(value)
    }

    private val gatt: BluetoothGatt = target.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE)

    fun send(frame: ByteArray) {
        val to = characteristic ?: return
        // Android drops a write made while another is still going out.
        written.tryAcquire(500, TimeUnit.MILLISECONDS)
        ProbeLog.add("-> ${hex(frame)}")
        to.writeType =
            if (to.properties and BluetoothGattCharacteristic.PROPERTY_WRITE != 0) {
                BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
            } else {
                BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
            }
        to.value = frame
        if (!gatt.writeCharacteristic(to)) {
            ProbeLog.add("write refused")
            written.release()
        }
    }

    fun close() {
        characteristic = null
        gatt.close()
    }
}

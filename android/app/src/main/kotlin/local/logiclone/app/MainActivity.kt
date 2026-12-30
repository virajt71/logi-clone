package local.logiclone.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.os.Bundle
import android.provider.Settings
import android.view.WindowInsets
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors
import local.logiclone.hidpp.Device
import local.logiclone.hidpp.REPROG_CONTROLS_V4
import local.logiclone.hidpp.heldControls

private const val CID_BACK = 0x0053
private val HOST_KEYS = 0x00D1..0x00D3

/** The Bluetooth test app: can this phone talk HID++ to the paired mouse and keyboard? */
class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private var link: GattLink? = null
    private var device: Device? = null
    private var reprogIndex: Int? = null
    private var diverted: Int? = null

    private lateinit var devices: LinearLayout
    private lateinit var log: TextView
    private lateinit var scroll: ScrollView

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        // Targets 36, so the window reaches behind the system bars.
        root.setOnApplyWindowInsetsListener { view, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        devices = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(devices)
        root.addView(row("Identify" to ::identify, "Divert button" to ::divert, "Release" to ::release))
        root.addView(row("Switch to 1" to { switchTo(0) }, "Switch to 2" to { switchTo(1) }, "Switch to 3" to { switchTo(2) }))
        root.addView(row("Edge test settings" to ::edgeSettings, "Copy log" to ::copyLog))
        log = TextView(this).apply {
            typeface = Typeface.MONOSPACE
            textSize = 11f
            setTextIsSelectable(true)
        }
        scroll = ScrollView(this).apply { addView(log) }
        root.addView(scroll)
        setContentView(root)

        ProbeLog.onChange = {
            log.text = ProbeLog.text
            scroll.post { scroll.fullScroll(ScrollView.FOCUS_DOWN) }
        }
        log.text = ProbeLog.text

        if (checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED) {
            listDevices()
        } else {
            requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), 1)
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) listDevices()
        else ProbeLog.add("Bluetooth permission was refused")
    }

    override fun onDestroy() {
        ProbeLog.onChange = null
        link?.close()
        worker.shutdownNow()
        super.onDestroy()
    }

    private fun row(vararg buttons: Pair<String, () -> Unit>) = LinearLayout(this).apply {
        for ((label, action) in buttons) {
            addView(
                Button(context).apply {
                    text = label
                    setOnClickListener { action() }
                },
                LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
            )
        }
    }

    @SuppressLint("MissingPermission")
    private fun listDevices() {
        devices.removeAllViews()
        val bonded = getSystemService(BluetoothManager::class.java).adapter?.bondedDevices.orEmpty()
        if (bonded.isEmpty()) ProbeLog.add("No paired Bluetooth devices. Pair the mouse, then reopen the app.")
        for (target in bonded) devices.addView(row("Connect ${target.name}" to { connect(target) }))
    }

    private fun connect(target: BluetoothDevice) {
        link?.close()
        diverted = null
        reprogIndex = null
        ProbeLog.add("== connecting to the selected device")
        lateinit var next: Device
        val opened = GattLink(this, target, onReady = ::identify) { next.receive(it) }
        next = Device(opened::send) { event ->
            if (event.feature == reprogIndex && event.function == 0) {
                val held = heldControls(event.data).joinToString { "0x%04X".format(it) }
                ProbeLog.add("BUTTON: held [$held]")
            }
        }
        link = opened
        device = next
    }

    private fun run(what: String, task: (Device) -> Unit) {
        val current = device ?: return ProbeLog.add("Connect to a device first")
        worker.execute {
            try {
                task(current)
            } catch (e: Exception) {
                ProbeLog.add("FAIL: $what: ${e.message}")
            }
        }
    }

    private fun identify() = run("identify") { device ->
        ProbeLog.add("NAME: ${device.name()}")
        ProbeLog.add("FEATURES: ${device.features().joinToString { "%04X".format(it) }}")
        reprogIndex = device.featureIndex(REPROG_CONTROLS_V4)
        ProbeLog.add("HOST: ${device.host()?.let { "channel ${it.current + 1} of ${it.count}" }}")
    }

    private fun divert() = run("divert") { device ->
        val controls = device.divertibleControls()
        ProbeLog.add("CONTROLS: ${controls.joinToString { "0x%04X".format(it) }}")
        // Back on a mouse; on a keyboard, the first key that is not an Easy-Switch key.
        val control = if (CID_BACK in controls) CID_BACK else controls.first { it !in HOST_KEYS }
        reprogIndex = device.featureIndex(REPROG_CONTROLS_V4)
        device.divert(control, true)
        diverted = control
        ProbeLog.add("DIVERTED 0x%04X: press it now".format(control))
    }

    private fun release() = run("release") { device ->
        val control = diverted ?: return@run ProbeLog.add("Nothing is diverted")
        device.divert(control, false)
        diverted = null
        ProbeLog.add("RELEASED 0x%04X".format(control))
    }

    private fun switchTo(host: Int) = run("switch") { device ->
        device.changeHost(host)
        ProbeLog.add("SWITCH: sent, the device should now leave for channel ${host + 1}")
    }

    private fun edgeSettings() = startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))

    private fun copyLog() {
        getSystemService(ClipboardManager::class.java)
            .setPrimaryClip(ClipData.newPlainText("Logi probe log", ProbeLog.text))
    }
}

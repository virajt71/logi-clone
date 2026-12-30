//! The Spotlight effect on Wayland, run as `hidpp-helper --spotlight`. An application there cannot place
//! its own window over a monitor or keep it from taking focus, so the overlay is a layer-shell surface on
//! each output: above everything, never focused, and clicks go through it. The app sends one JSON line per
//! frame, with the pointer in desktop coordinates, or `null` to clear the screen.

use std::fs::File;
use std::io::ErrorKind;
use std::os::fd::{AsFd, AsRawFd};
use std::os::unix::fs::FileExt;

use anyhow::Context;
use nix::poll::{poll, PollFd, PollFlags, PollTimeout};
use nix::sys::memfd::{memfd_create, MemFdCreateFlag};
use serde::Deserialize;
use wayland_client::backend::WaylandError;
use wayland_client::globals::{registry_queue_init, GlobalListContents};
use wayland_client::protocol::{
    wl_buffer, wl_callback, wl_compositor, wl_output, wl_region, wl_registry, wl_shm, wl_shm_pool, wl_surface,
};
use wayland_client::{delegate_noop, Connection, Dispatch, Proxy, QueueHandle};
use wayland_protocols::xdg::xdg_output::zv1::client::{zxdg_output_manager_v1, zxdg_output_v1};
use wayland_protocols_wlr::layer_shell::v1::client::{zwlr_layer_shell_v1, zwlr_layer_surface_v1};

#[derive(Deserialize, Clone, Copy, Debug)]
struct Point {
    x: f64,
    y: f64,
}

#[derive(Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Effect {
    Highlight,
    Laser,
}

#[derive(Deserialize, Clone, Copy, Debug)]
#[serde(rename_all = "camelCase")]
struct Settings {
    contrast: f64,
    highlight_size: f64,
    laser_size: f64,
    laser_hue: f64,
}

#[derive(Deserialize, Clone, Copy, Debug)]
struct Frame {
    effect: Effect,
    settings: Settings,
    pointer: Point,
}

/// What one surface shows, in its buffer's pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Shape {
    /// Darkness with a hole in it, or all over when the pointer is on another monitor.
    Dim {
        alpha: u8,
        hole: Option<(f64, f64, f64)>,
    },
    Dot {
        at: Option<(f64, f64, f64)>,
        rgb: [u8; 3],
    },
}

type Rect = (i32, i32, i32, i32);

/// The pure colour of a place on the colour wheel.
fn hue_rgb(hue: f64) -> [u8; 3] {
    let part = |n: f64| {
        let k = (n + hue / 30.0) % 12.0;
        let v = 0.5 - 0.5 * (k - 3.0).min(9.0 - k).clamp(-1.0, 1.0);
        (v * 255.0).round() as u8
    };
    [part(0.0), part(8.0), part(4.0)]
}

/// Sizes are shares of the monitor's height, as in the app's own overlay.
fn shape(frame: &Frame, origin: (i32, i32), size: (i32, i32), scale: i32) -> Shape {
    let (x, y) = (frame.pointer.x - f64::from(origin.0), frame.pointer.y - f64::from(origin.1));
    let inside = x >= 0.0 && y >= 0.0 && x < f64::from(size.0) && y < f64::from(size.1);
    let s = &frame.settings;
    let circle = |share: f64| {
        let scale = f64::from(scale);
        inside.then(|| (x * scale, y * scale, f64::from(size.1) * share * scale / 2.0))
    };
    match frame.effect {
        Effect::Highlight => Shape::Dim {
            alpha: (s.contrast.clamp(0.0, 100.0) * 2.55).round() as u8,
            hole: circle(0.05 + 0.0045 * s.highlight_size),
        },
        Effect::Laser => Shape::Dot { at: circle(0.005 + 0.00045 * s.laser_size), rgb: hue_rgb(s.laser_hue) },
    }
}

/// One premultiplied pixel, as the bytes of ARGB8888.
fn pixel(shape: &Shape, x: i32, y: i32) -> [u8; 4] {
    let from = |cx: f64, cy: f64| (f64::from(x) + 0.5 - cx).hypot(f64::from(y) + 0.5 - cy);
    match *shape {
        Shape::Dim { alpha, hole } => {
            let cover = hole.map_or(1.0, |(cx, cy, r)| (from(cx, cy) - r + 0.5).clamp(0.0, 1.0));
            [0, 0, 0, (f64::from(alpha) * cover).round() as u8]
        }
        Shape::Dot { at: Some((cx, cy, r)), rgb } => {
            // Solid to the edge of the dot, then a glow that fades over its radius.
            let fade = (1.0 - (from(cx, cy) - r) / r.max(1.0)).clamp(0.0, 1.0);
            let part = |c: u8| (f64::from(c) * fade).round() as u8;
            [part(rgb[2]), part(rgb[1]), part(rgb[0]), part(255)]
        }
        Shape::Dot { at: None, .. } => [0; 4],
    }
}

/// Where a shape differs from the plain background around it.
fn bounds(shape: &Shape) -> Option<Rect> {
    let (circle, reach) = match *shape {
        Shape::Dim { hole, .. } => (hole, 1.0),
        Shape::Dot { at, .. } => (at, 2.0),
    };
    circle.map(|(x, y, r)| {
        let r = r * reach + 2.0;
        ((x - r).floor() as i32, (y - r).floor() as i32, (x + r).ceil() as i32, (y + r).ceil() as i32)
    })
}

/// What has to be painted to turn `old` into `new`: everything, unless only the circle moved.
fn changed(old: Option<&Shape>, new: &Shape, width: i32, height: i32) -> Option<Rect> {
    let same_ground = match (old, new) {
        (Some(Shape::Dim { alpha: a, .. }), Shape::Dim { alpha: b, .. }) => a == b,
        (Some(Shape::Dot { rgb: a, .. }), Shape::Dot { rgb: b, .. }) => a == b,
        _ => false,
    };
    if !same_ground {
        return Some((0, 0, width, height));
    }
    let (a, b) = (old.and_then(bounds), bounds(new));
    let joined = match (a, b) {
        (Some(a), Some(b)) => (a.0.min(b.0), a.1.min(b.1), a.2.max(b.2), a.3.max(b.3)),
        (one, other) => one.or(other)?,
    };
    let clipped = (joined.0.max(0), joined.1.max(0), joined.2.min(width), joined.3.min(height));
    (clipped.0 < clipped.2 && clipped.1 < clipped.3).then_some(clipped)
}

struct Buffer {
    memory: File,
    handle: wl_buffer::WlBuffer,
    /// The compositor still reads it.
    busy: bool,
    painted: Option<Shape>,
}

struct Panel {
    surface: wl_surface::WlSurface,
    layer: zwlr_layer_surface_v1::ZwlrLayerSurfaceV1,
    /// Known once the compositor has said how large the surface is.
    size: Option<(i32, i32)>,
    scale: i32,
    buffers: Vec<Buffer>,
    on_screen: Option<Shape>,
    /// A frame is on its way to the screen; the next waits for it.
    waiting: bool,
}

impl Drop for Panel {
    fn drop(&mut self) {
        self.layer.destroy();
        self.surface.destroy();
        for buffer in &self.buffers {
            buffer.handle.destroy();
        }
    }
}

struct Output {
    name: u32,
    output: wl_output::WlOutput,
    described: zxdg_output_v1::ZxdgOutputV1,
    origin: (i32, i32),
    scale: i32,
    panel: Option<Panel>,
}

struct State {
    compositor: wl_compositor::WlCompositor,
    shm: wl_shm::WlShm,
    shell: zwlr_layer_shell_v1::ZwlrLayerShellV1,
    describer: zxdg_output_manager_v1::ZxdgOutputManagerV1,
    outputs: Vec<Output>,
    frame: Option<Frame>,
}

impl State {
    fn add_output(&mut self, registry: &wl_registry::WlRegistry, name: u32, version: u32, queue: &QueueHandle<Self>) {
        let output: wl_output::WlOutput = registry.bind(name, version.min(3), queue, name);
        let described = self.describer.get_xdg_output(&output, queue, name);
        self.outputs.push(Output { name, output, described, origin: (0, 0), scale: 1, panel: None });
    }

    /// Makes what is on the monitors match the latest line from the app.
    fn update(&mut self, queue: &QueueHandle<Self>) -> anyhow::Result<()> {
        let Some(frame) = self.frame else {
            self.outputs.iter_mut().for_each(|o| o.panel = None);
            return Ok(());
        };
        for output in &mut self.outputs {
            let Some(panel) = &mut output.panel else {
                output.panel = Some(cover(&self.compositor, &self.shell, output, queue));
                continue;
            };
            let Some(size) = panel.size else { continue };
            if panel.waiting {
                continue;
            }
            let shape = shape(&frame, output.origin, size, panel.scale);
            if panel.on_screen == Some(shape) {
                continue;
            }
            draw(&self.shm, panel, shape, output.name, queue)?;
        }
        Ok(())
    }
}

/// A new surface over the whole of one monitor, panels included.
fn cover(
    compositor: &wl_compositor::WlCompositor,
    shell: &zwlr_layer_shell_v1::ZwlrLayerShellV1,
    output: &Output,
    queue: &QueueHandle<State>,
) -> Panel {
    use zwlr_layer_surface_v1::{Anchor, KeyboardInteractivity};
    let surface = compositor.create_surface(queue, ());
    let layer = shell.get_layer_surface(
        &surface,
        Some(&output.output),
        zwlr_layer_shell_v1::Layer::Overlay,
        // Named for the type KWin then gives it: blur effects leave desktop windows alone, and would otherwise
        // blur the whole screen behind the overlay, the circle included.
        "desktop".into(),
        queue,
        output.name,
    );
    layer.set_anchor(Anchor::Top | Anchor::Bottom | Anchor::Left | Anchor::Right);
    layer.set_exclusive_zone(-1);
    layer.set_keyboard_interactivity(KeyboardInteractivity::None);
    // An empty input region: every click and movement belongs to what is underneath.
    let nothing = compositor.create_region(queue, ());
    surface.set_input_region(Some(&nothing));
    nothing.destroy();
    surface.commit();
    Panel { surface, layer, size: None, scale: output.scale, buffers: Vec::new(), on_screen: None, waiting: false }
}

fn draw(
    shm: &wl_shm::WlShm,
    panel: &mut Panel,
    shape: Shape,
    output: u32,
    queue: &QueueHandle<State>,
) -> anyhow::Result<()> {
    let Some((width, height)) = panel.size else { return Ok(()) };
    let (width, height) = (width * panel.scale, height * panel.scale);
    let at = match panel.buffers.iter().position(|b| !b.busy) {
        Some(at) => at,
        None if panel.buffers.len() < 3 => {
            let memory = File::from(memfd_create(c"spotlight", MemFdCreateFlag::MFD_CLOEXEC)?);
            let length = i64::from(width) * i64::from(height) * 4;
            memory.set_len(length as u64)?;
            let pool = shm.create_pool(memory.as_fd(), length as i32, queue, ());
            let handle = pool.create_buffer(0, width, height, width * 4, wl_shm::Format::Argb8888, queue, output);
            pool.destroy();
            panel.buffers.push(Buffer { memory, handle, busy: false, painted: None });
            panel.buffers.len() - 1
        }
        // All are still being read; a release brings us back here.
        None => return Ok(()),
    };
    let buffer = &mut panel.buffers[at];
    if let Some((left, top, right, bottom)) = changed(buffer.painted.as_ref(), &shape, width, height) {
        let mut row = Vec::with_capacity((right - left) as usize * 4);
        for y in top..bottom {
            row.clear();
            (left..right).for_each(|x| row.extend_from_slice(&pixel(&shape, x, y)));
            let offset = (i64::from(y) * i64::from(width) + i64::from(left)) * 4;
            buffer.memory.write_all_at(&row, offset as u64)?;
        }
    }
    buffer.painted = Some(shape);
    buffer.busy = true;
    panel.surface.set_buffer_scale(panel.scale);
    panel.surface.attach(Some(&buffer.handle), 0, 0);
    // What the screen shows differs from the last frame there, not from what this buffer held before.
    if let Some((left, top, right, bottom)) = changed(panel.on_screen.as_ref(), &shape, width, height) {
        panel.surface.damage_buffer(left, top, right - left, bottom - top);
    }
    panel.surface.frame(queue, output);
    panel.surface.commit();
    panel.on_screen = Some(shape);
    panel.waiting = true;
    Ok(())
}

/// A socket with nothing to read yet, or no room to write, is tried again on the next turn.
fn unless_busy(result: Result<(), WaylandError>) -> Result<(), WaylandError> {
    match result {
        Err(WaylandError::Io(e)) if e.kind() == ErrorKind::WouldBlock => Ok(()),
        other => other,
    }
}

/// Draws until the app closes our input.
pub fn run() -> anyhow::Result<()> {
    let connection = Connection::connect_to_env().context("no Wayland display")?;
    let (globals, mut events) = registry_queue_init::<State>(&connection)?;
    let queue = events.handle();
    let mut state = State {
        compositor: globals.bind(&queue, 4..=4, ())?,
        shm: globals.bind(&queue, 1..=1, ())?,
        shell: globals.bind(&queue, 1..=4, ()).context("this desktop has no layer shell")?,
        describer: globals.bind(&queue, 1..=3, ())?,
        outputs: Vec::new(),
        frame: None,
    };
    for global in globals.contents().clone_list() {
        if global.interface == wl_output::WlOutput::interface().name {
            state.add_output(globals.registry(), global.name, global.version, &queue);
        }
    }
    let input = std::io::stdin();
    let mut pending = Vec::new();
    loop {
        events.dispatch_pending(&mut state)?;
        state.update(&queue)?;
        unless_busy(events.flush())?;
        let Some(guard) = events.prepare_read() else { continue };
        let (wayland, app) = {
            let wayland_fd = guard.connection_fd();
            let mut fds = [PollFd::new(wayland_fd, PollFlags::POLLIN), PollFd::new(input.as_fd(), PollFlags::POLLIN)];
            poll(&mut fds, PollTimeout::NONE)?;
            let ready = |fd: &PollFd| fd.revents().is_some_and(|r| !r.is_empty());
            (ready(&fds[0]), ready(&fds[1]))
        };
        if wayland {
            unless_busy(guard.read().map(drop))?;
        }
        if app {
            // Read past the standard library's buffer, or a line could sit in it while we wait in poll.
            let mut chunk = [0u8; 4096];
            let read = nix::unistd::read(input.as_raw_fd(), &mut chunk)?;
            if read == 0 {
                return Ok(());
            }
            pending.extend_from_slice(&chunk[..read]);
            // Only the latest line matters.
            if let Some(end) = pending.iter().rposition(|&b| b == b'\n') {
                let complete: Vec<u8> = pending.drain(..=end).collect();
                if let Some(line) = complete.split(|&b| b == b'\n').rfind(|l| !l.is_empty()) {
                    state.frame = serde_json::from_slice(line).unwrap_or(None);
                }
            }
        }
    }
}

impl Dispatch<wl_registry::WlRegistry, GlobalListContents> for State {
    fn event(
        state: &mut Self,
        registry: &wl_registry::WlRegistry,
        event: wl_registry::Event,
        _: &GlobalListContents,
        _: &Connection,
        queue: &QueueHandle<Self>,
    ) {
        match event {
            wl_registry::Event::Global { name, interface, version }
                if interface == wl_output::WlOutput::interface().name =>
            {
                state.add_output(registry, name, version, queue);
            }
            wl_registry::Event::GlobalRemove { name } => {
                state.outputs.retain(|o| {
                    let keep = o.name != name;
                    if !keep {
                        o.described.destroy();
                    }
                    keep
                });
            }
            _ => {}
        }
    }
}

impl Dispatch<wl_output::WlOutput, u32> for State {
    fn event(
        state: &mut Self,
        _: &wl_output::WlOutput,
        event: wl_output::Event,
        name: &u32,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        let wl_output::Event::Scale { factor } = event else { return };
        if let Some(output) = state.outputs.iter_mut().find(|o| o.name == *name) {
            output.scale = factor.max(1);
            output.panel = None;
        }
    }
}

impl Dispatch<zxdg_output_v1::ZxdgOutputV1, u32> for State {
    fn event(
        state: &mut Self,
        _: &zxdg_output_v1::ZxdgOutputV1,
        event: zxdg_output_v1::Event,
        name: &u32,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        let zxdg_output_v1::Event::LogicalPosition { x, y } = event else { return };
        if let Some(output) = state.outputs.iter_mut().find(|o| o.name == *name) {
            output.origin = (x, y);
        }
    }
}

impl Dispatch<zwlr_layer_surface_v1::ZwlrLayerSurfaceV1, u32> for State {
    fn event(
        state: &mut Self,
        layer: &zwlr_layer_surface_v1::ZwlrLayerSurfaceV1,
        event: zwlr_layer_surface_v1::Event,
        name: &u32,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        let Some(output) = state.outputs.iter_mut().find(|o| o.name == *name) else { return };
        // A late event for a surface already replaced is left alone.
        let Some(panel) = output.panel.as_mut().filter(|p| p.layer == *layer) else { return };
        match event {
            zwlr_layer_surface_v1::Event::Configure { serial, width, height } => {
                layer.ack_configure(serial);
                let size = (width as i32, height as i32);
                if panel.size != Some(size) && width > 0 && height > 0 {
                    panel.buffers.drain(..).for_each(|b| b.handle.destroy());
                    panel.size = Some(size);
                    panel.on_screen = None;
                    panel.waiting = false;
                }
            }
            zwlr_layer_surface_v1::Event::Closed => output.panel = None,
            _ => {}
        }
    }
}

impl Dispatch<wl_buffer::WlBuffer, u32> for State {
    fn event(
        state: &mut Self,
        handle: &wl_buffer::WlBuffer,
        event: wl_buffer::Event,
        name: &u32,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        if !matches!(event, wl_buffer::Event::Release) {
            return;
        }
        let panel = state.outputs.iter_mut().find(|o| o.name == *name).and_then(|o| o.panel.as_mut());
        if let Some(buffer) = panel.and_then(|p| p.buffers.iter_mut().find(|b| b.handle == *handle)) {
            buffer.busy = false;
        }
    }
}

impl Dispatch<wl_callback::WlCallback, u32> for State {
    fn event(
        state: &mut Self,
        _: &wl_callback::WlCallback,
        _: wl_callback::Event,
        name: &u32,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        if let Some(panel) = state.outputs.iter_mut().find(|o| o.name == *name).and_then(|o| o.panel.as_mut()) {
            panel.waiting = false;
        }
    }
}

delegate_noop!(State: ignore wl_compositor::WlCompositor);
delegate_noop!(State: ignore wl_region::WlRegion);
delegate_noop!(State: ignore wl_shm::WlShm);
delegate_noop!(State: ignore wl_shm_pool::WlShmPool);
delegate_noop!(State: ignore wl_surface::WlSurface);
delegate_noop!(State: ignore zwlr_layer_shell_v1::ZwlrLayerShellV1);
delegate_noop!(State: ignore zxdg_output_manager_v1::ZxdgOutputManagerV1);

#[cfg(test)]
mod tests {
    use super::*;

    fn frame(effect: Effect, x: f64, y: f64) -> Frame {
        let settings = Settings { contrast: 80.0, highlight_size: 43.0, laser_size: 12.0, laser_hue: 0.0 };
        Frame { effect, settings, pointer: Point { x, y } }
    }

    #[test]
    fn a_line_from_the_app_is_read() {
        let line = br#"{"effect":"laser","settings":{"effect":"laser","contrast":80,"highlightSize":43,"laserSize":12,"laserHue":240},"pointer":{"x":10.5,"y":3}}"#;
        let frame: Option<Frame> = serde_json::from_slice(line).unwrap();
        assert_eq!(frame.unwrap().effect, Effect::Laser);
        assert!(serde_json::from_slice::<Option<Frame>>(b"null").unwrap().is_none());
    }

    #[test]
    fn the_hole_is_on_the_monitor_with_the_pointer_only() {
        let at = frame(Effect::Highlight, 2020.0, 100.0);
        let Shape::Dim { alpha, hole } = shape(&at, (1920, 0), (2560, 1080), 2) else { panic!() };
        assert_eq!(alpha, 204);
        let (x, y, r) = hole.unwrap();
        assert_eq!((x, y), (200.0, 200.0));
        assert!((r - 1080.0 * (0.05 + 0.0045 * 43.0)).abs() < 1e-9);
        assert_eq!(shape(&at, (0, 0), (1920, 1080), 1), Shape::Dim { alpha: 204, hole: None });
    }

    #[test]
    fn pixels_are_clear_in_the_hole_and_dark_outside() {
        let dim = Shape::Dim { alpha: 200, hole: Some((50.0, 50.0, 10.0)) };
        assert_eq!(pixel(&dim, 50, 50), [0, 0, 0, 0]);
        assert_eq!(pixel(&dim, 90, 50), [0, 0, 0, 200]);
    }

    #[test]
    fn a_dot_is_its_colour_and_nothing_far_away() {
        assert_eq!(hue_rgb(0.0), [255, 0, 0]);
        assert_eq!(hue_rgb(120.0), [0, 255, 0]);
        assert_eq!(hue_rgb(240.0), [0, 0, 255]);
        let dot = Shape::Dot { at: Some((50.0, 50.0, 5.0)), rgb: [255, 0, 0] };
        assert_eq!(pixel(&dot, 50, 50), [0, 0, 255, 255]);
        assert_eq!(pixel(&dot, 70, 50), [0, 0, 0, 0]);
    }

    #[test]
    fn only_the_moved_circle_is_painted_again() {
        let at = |x| Shape::Dim { alpha: 200, hole: Some((x, 50.0, 10.0)) };
        assert_eq!(changed(None, &at(50.0), 800, 600), Some((0, 0, 800, 600)));
        assert_eq!(changed(Some(&at(50.0)), &at(60.0), 800, 600), Some((38, 38, 72, 62)));
        let gone = Shape::Dim { alpha: 200, hole: None };
        assert_eq!(changed(Some(&gone), &gone, 800, 600), None);
    }
}

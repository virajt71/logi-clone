//! Which program is in front, for application profiles. Only its file name is told, never a title.

use std::time::{Duration, Instant};
use windows_sys::Win32::Foundation::{CloseHandle, HWND, LPARAM};
use windows_sys::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{EnumChildWindows, GetForegroundWindow, GetWindowThreadProcessId};

const EVERY: Duration = Duration::from_millis(300);

fn process_of(window: HWND) -> u32 {
    let mut id = 0;
    // SAFETY: a window that has gone only leaves `id` at zero.
    unsafe { GetWindowThreadProcessId(window, &mut id) };
    id
}

fn program(process: u32) -> Option<String> {
    let mut path = [0u16; 1024];
    let mut len = path.len() as u32;
    // SAFETY: the handle is closed again, and the buffer's length is given.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, process);
        if handle.is_null() {
            return None;
        }
        let ok = QueryFullProcessImageNameW(handle, 0, path.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 {
            return None;
        }
    }
    let path = String::from_utf16_lossy(&path[..len as usize]);
    Some(stem(&path))
}

/// "C:\...\Code.exe" as "code".
fn stem(path: &str) -> String {
    let name = path.rsplit(['\\', '/']).next().unwrap_or(path).to_lowercase();
    name.strip_suffix(".exe").map(str::to_string).unwrap_or(name)
}

/// A packaged app's window belongs to a frame host, and the app itself owns a window inside it.
unsafe extern "system" fn hosted(child: HWND, found: LPARAM) -> i32 {
    // SAFETY: `found` points at the pair `front` passes in, which outlives the enumeration.
    let found = unsafe { &mut *(found as *mut (u32, u32)) };
    let process = process_of(child);
    if process != found.0 {
        found.1 = process;
        return 0;
    }
    1
}

fn front() -> Option<String> {
    // SAFETY: takes no arguments.
    let window = unsafe { GetForegroundWindow() };
    if window.is_null() {
        return None;
    }
    let process = process_of(window);
    let name = program(process)?;
    if name != "applicationframehost" {
        return Some(name);
    }
    let mut found = (process, 0u32);
    // SAFETY: the callback only uses the pair for as long as this call runs.
    unsafe { EnumChildWindows(window, Some(hosted), std::ptr::addr_of_mut!(found) as LPARAM) };
    program(found.1)
}

#[derive(Default)]
pub struct Watcher {
    last: Option<Instant>,
    name: Option<String>,
}

impl Watcher {
    /// The program in front, when it is another than last told.
    pub fn changed(&mut self) -> Option<String> {
        if self.last.is_some_and(|t| t.elapsed() < EVERY) {
            return None;
        }
        self.last = Some(Instant::now());
        let now = front()?;
        (self.name.as_ref() != Some(&now)).then(|| {
            self.name = Some(now.clone());
            now
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_program_is_known_by_its_file_name() {
        assert_eq!(super::stem(r"C:\Program Files\Microsoft VS Code\Code.exe"), "code");
    }
}

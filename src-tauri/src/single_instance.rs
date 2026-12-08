//! Native Windows single-instance lock & cross-elevation wake-up handler.
//!
//! Prevents duplicate peepDPI instances (and duplicate system tray icons) when
//! the user launches peepDPI again while an existing instance is minimized to
//! the system tray. Uses a session-scoped named Win32 Mutex + Wake Event with a
//! session-permissive NULL DACL so even a non-elevated relaunch attempt can
//! wake an elevated Administrator instance cleanly without UIPI interference.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager};

#[cfg(windows)]
fn mutex_name() -> &'static str {
    if cfg!(feature = "global") {
        "Local\\peepDPI_SingleInstance_Global_v1"
    } else {
        "Local\\peepDPI_SingleInstance_Turkey_v1"
    }
}

#[cfg(windows)]
fn wake_event_name() -> &'static str {
    if cfg!(feature = "global") {
        "Local\\peepDPI_WakeWindow_Global_v1"
    } else {
        "Local\\peepDPI_WakeWindow_Turkey_v1"
    }
}

#[cfg(windows)]
struct RawHandles {
    mutex: isize,
    wake_event: isize,
}

#[cfg(windows)]
static LOCK_HANDLES: Mutex<Option<RawHandles>> = Mutex::new(None);
static SHUTTING_DOWN: AtomicBool = AtomicBool::new(false);

#[cfg(windows)]
fn to_wide(s: &str) -> Vec<u16> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    OsStr::new(s).encode_wide().chain(Some(0)).collect()
}

/// Signals the existing running peepDPI instance to show and focus its window.
#[cfg(windows)]
fn signal_existing_instance() {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{OpenEventW, SetEvent, EVENT_MODIFY_STATE};

    let wide = to_wide(wake_event_name());
    unsafe {
        let ev = OpenEventW(EVENT_MODIFY_STATE, 0, wide.as_ptr());
        if !ev.is_null() {
            SetEvent(ev);
            CloseHandle(ev);
        }
    }
}

/// Attempts to acquire the single-instance lock before Tauri creates any window
/// or tray icon. Returns `true` if this process is the primary instance, or
/// `false` if another instance is already running (after signaling it to wake).
#[cfg(windows)]
pub fn acquire_or_notify_existing(wait_for_handoff: bool) -> bool {
    use windows_sys::Win32::Foundation::{
        CloseHandle, GetLastError, ERROR_ACCESS_DENIED, ERROR_ALREADY_EXISTS,
    };
    use windows_sys::Win32::Security::{
        InitializeSecurityDescriptor, SetSecurityDescriptorDacl, SECURITY_ATTRIBUTES,
        SECURITY_DESCRIPTOR,
    };
    use windows_sys::Win32::System::Threading::{CreateEventW, CreateMutexW};

    SHUTTING_DOWN.store(false, Ordering::SeqCst);

    let m_wide = to_wide(mutex_name());
    let e_wide = to_wide(wake_event_name());
    let max_attempts = if wait_for_handoff { 24 } else { 1 };

    for attempt in 0..max_attempts {
        unsafe {
            let mut sd: SECURITY_DESCRIPTOR = std::mem::zeroed();
            let sd_ok = InitializeSecurityDescriptor(&mut sd as *mut _ as *mut _, 1) != 0
                && SetSecurityDescriptorDacl(
                    &mut sd as *mut _ as *mut _,
                    1,
                    std::ptr::null(),
                    0,
                ) != 0;

            let sa = SECURITY_ATTRIBUTES {
                nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
                lpSecurityDescriptor: if sd_ok {
                    &mut sd as *mut _ as *mut _
                } else {
                    std::ptr::null_mut()
                },
                bInheritHandle: 0,
            };
            let sa_ptr = if sd_ok {
                &sa as *const SECURITY_ATTRIBUTES
            } else {
                std::ptr::null()
            };

            let mutex_handle = CreateMutexW(sa_ptr, 0, m_wide.as_ptr());
            let err = GetLastError();

            if mutex_handle.is_null() {
                if err == ERROR_ACCESS_DENIED {
                    if attempt + 1 < max_attempts {
                        std::thread::sleep(Duration::from_millis(150));
                        continue;
                    }
                    signal_existing_instance();
                    return false;
                }
                // Unexpected OS error — allow app to launch rather than blocking user
                return true;
            }

            if err == ERROR_ALREADY_EXISTS {
                CloseHandle(mutex_handle);
                if attempt + 1 < max_attempts {
                    std::thread::sleep(Duration::from_millis(150));
                    continue;
                }
                signal_existing_instance();
                return false;
            }

            let wake_handle = CreateEventW(sa_ptr, 0, 0, e_wide.as_ptr());
            let mut guard = LOCK_HANDLES.lock().unwrap();
            *guard = Some(RawHandles {
                mutex: mutex_handle as isize,
                wake_event: wake_handle as isize,
            });
            return true;
        }
    }

    signal_existing_instance();
    false
}

#[cfg(not(windows))]
pub fn acquire_or_notify_existing(_wait_for_handoff: bool) -> bool {
    true
}

/// Starts a lightweight background thread that brings the main window to the
/// foreground whenever a second launch attempt signals the wake event.
#[cfg(windows)]
pub fn start_wake_listener(app: AppHandle) {
    use windows_sys::Win32::Foundation::{HANDLE, WAIT_OBJECT_0};
    use windows_sys::Win32::System::Threading::{WaitForSingleObject, INFINITE};

    let wake_raw = {
        let guard = LOCK_HANDLES.lock().unwrap();
        guard.as_ref().map(|h| h.wake_event).unwrap_or(0)
    };
    if wake_raw == 0 {
        return;
    }

    std::thread::spawn(move || loop {
        let wait_res = unsafe { WaitForSingleObject(wake_raw as HANDLE, INFINITE) };
        if SHUTTING_DOWN.load(Ordering::SeqCst) {
            break;
        }
        if wait_res != WAIT_OBJECT_0 {
            break;
        }
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.show();
            let _ = win.unminimize();
            let _ = win.set_focus();
        }
    });
}

#[cfg(not(windows))]
pub fn start_wake_listener(_app: AppHandle) {}

/// Releases the single-instance lock cleanly (called on exit or right before
/// elevating via `relaunch_as_admin`).
#[cfg(windows)]
pub fn release() {
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::System::Threading::SetEvent;

    SHUTTING_DOWN.store(true, Ordering::SeqCst);
    let handles = LOCK_HANDLES.lock().unwrap().take();
    if let Some(h) = handles {
        unsafe {
            if h.wake_event != 0 {
                SetEvent(h.wake_event as HANDLE);
                std::thread::sleep(Duration::from_millis(25));
                CloseHandle(h.wake_event as HANDLE);
            }
            if h.mutex != 0 {
                CloseHandle(h.mutex as HANDLE);
            }
        }
    }
}

#[cfg(not(windows))]
pub fn release() {
    SHUTTING_DOWN.store(true, Ordering::SeqCst);
}

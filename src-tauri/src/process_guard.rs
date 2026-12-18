//! Ties engine processes to the app's lifetime.
//!
//! Every engine peepDPI starts is put into one Windows job object that ends its processes
//! when the job's last handle closes. Only this app holds that handle, so Windows stops the
//! engines however peepDPI ends: normal exit, crash, Task Manager or sign-out. Engines left
//! behind by an older version that had no job are found by `end_leftover_engines`.

use std::path::{Path, PathBuf};

/// Spawns `cmd` and binds the new process to this app (see the module docs).
pub fn spawn_bound(cmd: &mut tokio::process::Command) -> std::io::Result<tokio::process::Child> {
    let child = cmd.spawn()?;
    bind_to_app(&child);
    Ok(child)
}

/// True when `image` (a full executable path) lies inside one of `roots`.
/// Windows paths are compared case-insensitively, with `/` and `\` treated alike.
fn is_under_any_root(image: &Path, roots: &[PathBuf]) -> bool {
    let norm = |p: &Path| {
        let mut s = p.to_string_lossy().replace('/', "\\").to_lowercase();
        if let Some(rest) = s.strip_prefix("\\\\?\\") {
            s = rest.to_string();
        }
        s.trim_end_matches('\\').to_string()
    };
    let image = norm(image);
    roots.iter().any(|root| {
        let root = norm(root);
        !root.is_empty() && image.starts_with(&format!("{root}\\"))
    })
}

#[cfg(windows)]
mod imp {
    use super::is_under_any_root;
    use std::path::PathBuf;
    use std::sync::OnceLock;
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, IsProcessInJob,
        JobObjectExtendedLimitInformation, SetInformationJobObject,
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, TerminateProcess, WaitForSingleObject,
        PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SYNCHRONIZE,
        PROCESS_TERMINATE,
    };

    /// A kill-on-close job. The app's own job lives in a static and is never dropped:
    /// Windows closes its handle when the process ends, which is what ends the engines.
    pub struct Job(HANDLE);
    // SAFETY: a job handle may be used from any thread.
    unsafe impl Send for Job {}
    unsafe impl Sync for Job {}

    impl Job {
        pub fn new_kill_on_close() -> Option<Job> {
            unsafe {
                let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
                if handle.is_null() {
                    return None;
                }
                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                let ok = SetInformationJobObject(
                    handle,
                    JobObjectExtendedLimitInformation,
                    &info as *const _ as *const core::ffi::c_void,
                    std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                );
                if ok == 0 {
                    CloseHandle(handle);
                    return None;
                }
                Some(Job(handle))
            }
        }

        pub fn assign(&self, process: HANDLE) -> bool {
            unsafe { AssignProcessToJobObject(self.0, process) != 0 }
        }

        fn contains(&self, process: HANDLE) -> bool {
            let mut result = 0;
            unsafe { IsProcessInJob(process, self.0, &mut result) != 0 && result != 0 }
        }
    }

    impl Drop for Job {
        fn drop(&mut self) {
            unsafe { CloseHandle(self.0) };
        }
    }

    fn app_job() -> Option<&'static Job> {
        static JOB: OnceLock<Option<Job>> = OnceLock::new();
        JOB.get_or_init(Job::new_kill_on_close).as_ref()
    }

    pub fn bind_to_app(child: &tokio::process::Child) {
        if let (Some(job), Some(handle)) = (app_job(), child.raw_handle()) {
            job.assign(handle as HANDLE);
        }
    }

    fn image_path(process: HANDLE) -> Option<PathBuf> {
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = unsafe { QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, buf.as_mut_ptr(), &mut len) };
        (ok != 0).then(|| PathBuf::from(String::from_utf16_lossy(&buf[..len as usize])))
    }

    /// (pid, lowercase image name) of every running process.
    fn processes() -> Vec<(u32, String)> {
        let mut list = Vec::new();
        unsafe {
            let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if snap == INVALID_HANDLE_VALUE || snap.is_null() {
                return list;
            }
            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
            if Process32FirstW(snap, &mut entry) != 0 {
                loop {
                    let len = entry.szExeFile.iter().position(|&c| c == 0).unwrap_or(entry.szExeFile.len());
                    list.push((entry.th32ProcessID, String::from_utf16_lossy(&entry.szExeFile[..len]).to_lowercase()));
                    if Process32NextW(snap, &mut entry) == 0 {
                        break;
                    }
                }
            }
            CloseHandle(snap);
        }
        list
    }

    /// True when this session started the process (an engine or its DNS companion).
    pub fn is_own_engine(pid: u32) -> bool {
        let Some(job) = app_job() else {
            return false;
        };
        unsafe {
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if handle.is_null() {
                return false;
            }
            let own = job.contains(handle);
            CloseHandle(handle);
            own
        }
    }

    pub fn end_leftover_engines(exe_names: &[&str], roots: &[PathBuf]) -> usize {
        // Without the job there is no way to tell our own engines apart, so do nothing.
        let Some(job) = app_job() else {
            return 0;
        };
        let mut ended = 0;
        for (pid, name) in processes() {
            if !exe_names.iter().any(|n| n.eq_ignore_ascii_case(&name)) {
                continue;
            }
            unsafe {
                let handle = OpenProcess(
                    PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE | PROCESS_SYNCHRONIZE,
                    0,
                    pid,
                );
                if handle.is_null() {
                    continue;
                }
                let leftover = !job.contains(handle)
                    && image_path(handle).is_some_and(|p| is_under_any_root(&p, roots));
                if leftover && TerminateProcess(handle, 1) != 0 {
                    // Wait so the process's WinDivert handle is closed before a new engine starts.
                    WaitForSingleObject(handle, 3000);
                    ended += 1;
                }
                CloseHandle(handle);
            }
        }
        ended
    }
}

#[cfg(windows)]
pub use imp::{bind_to_app, end_leftover_engines, is_own_engine};

#[cfg(not(windows))]
pub fn is_own_engine(_pid: u32) -> bool {
    false
}

#[cfg(not(windows))]
pub fn bind_to_app(_child: &tokio::process::Child) {}

#[cfg(not(windows))]
pub fn end_leftover_engines(_exe_names: &[&str], _roots: &[PathBuf]) -> usize {
    0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn root_match_is_case_insensitive_and_needs_a_separator() {
        let roots = vec![PathBuf::from(r"D:\Programlar\peepDPI\resources")];
        assert!(is_under_any_root(Path::new(r"d:\programlar\PEEPDPI\resources\x86_64\goodbyedpi.exe"), &roots));
        assert!(is_under_any_root(Path::new(r"\\?\D:\Programlar\peepDPI\resources\zapret\x86_64\winws.exe"), &roots));
        assert!(is_under_any_root(Path::new("D:/Programlar/peepDPI/resources/x86/goodbyedpi.exe"), &roots));
        // A sibling folder that merely shares the prefix is not inside the root.
        assert!(!is_under_any_root(Path::new(r"D:\Programlar\peepDPI\resources-old\goodbyedpi.exe"), &roots));
        // The Windows service runs its own copy from ProgramData; it must never match.
        assert!(!is_under_any_root(Path::new(r"C:\ProgramData\peepDPI\x86_64\goodbyedpi.exe"), &roots));
        assert!(!is_under_any_root(Path::new(r"C:\goodbyedpi.exe"), &[PathBuf::new()]));
    }

    /// A process from the engine folder that this session did not start is ended; one bound
    /// to the app is left alone. Uses a renamed copy of ping.exe so no real engine is touched.
    #[cfg(windows)]
    #[test]
    fn leftover_cleanup_spares_bound_processes() {
        let dir = std::env::temp_dir().join(format!("peepdpi-guard-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let exe = dir.join("peepdpi-guard-test.exe");
        let system_root = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
        std::fs::copy(PathBuf::from(system_root).join(r"System32\PING.EXE"), &exe).unwrap();

        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let command = || {
                let mut cmd = tokio::process::Command::new(&exe);
                cmd.args(["-n", "30", "127.0.0.1"]).stdout(std::process::Stdio::null());
                cmd
            };
            let mut leftover = command().spawn().unwrap();
            let mut ours = spawn_bound(&mut command()).unwrap();

            let ended = end_leftover_engines(&["peepdpi-guard-test.exe"], &[dir.clone()]);
            assert_eq!(ended, 1);
            assert!(leftover.try_wait().unwrap().is_some(), "the unbound process should be ended");
            assert!(ours.try_wait().unwrap().is_none(), "the bound process should keep running");
            assert!(is_own_engine(ours.id().unwrap()));
            assert!(!is_own_engine(std::process::id()));
            // Other folders never match, even with the same image name.
            assert_eq!(end_leftover_engines(&["peepdpi-guard-test.exe"], &[std::env::temp_dir().join("elsewhere")]), 0);

            let _ = ours.kill().await;
            let _ = ours.wait().await;
        });
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// The child must end as soon as the job's last handle closes, without being killed directly.
    #[cfg(windows)]
    #[test]
    fn closing_the_job_ends_bound_processes() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let mut child = tokio::process::Command::new("ping.exe")
                .args(["-n", "30", "127.0.0.1"])
                .stdout(std::process::Stdio::null())
                .spawn()
                .expect("ping.exe should start");
            let job = imp::Job::new_kill_on_close().expect("job object");
            assert!(job.assign(child.raw_handle().unwrap() as _));
            assert!(child.try_wait().unwrap().is_none(), "child should still run while the job is open");
            // ping -n 30 runs for about 29 s; it may only end this soon because the job closed.
            // (Windows ends job processes with exit code 0, so the status says nothing.)
            drop(job);
            tokio::time::timeout(std::time::Duration::from_secs(5), child.wait())
                .await
                .expect("child should end once the job closes")
                .unwrap();
        });
    }
}

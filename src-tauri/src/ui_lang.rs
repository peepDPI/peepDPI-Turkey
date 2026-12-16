//! Language choice for texts the backend shows itself (tray menu, tray tooltip, Windows
//! notifications). Mirrors `resolveLanguage` in `src/i18n.tsx` so they match the window.

/// A text in both interface languages.
pub struct Text {
    tr: String,
    en: String,
}

pub fn text(tr: impl Into<String>, en: impl Into<String>) -> Text {
    Text {
        tr: tr.into(),
        en: en.into(),
    }
}

impl Text {
    pub fn pick(self, english: bool) -> String {
        if english {
            self.en
        } else {
            self.tr
        }
    }
}

/// `language` is the saved setting: "tr", "en" or "system".
pub fn is_english(language: &str) -> bool {
    match language {
        "en" => true,
        "tr" => false,
        _ => cfg!(feature = "global") || !windows_ui_is_turkish(),
    }
}

#[cfg(windows)]
fn windows_ui_is_turkish() -> bool {
    const LANG_TURKISH: u16 = 0x1f;
    // SAFETY: GetUserDefaultUILanguage takes no arguments and only returns a LANGID.
    let lang_id = unsafe { windows_sys::Win32::Globalization::GetUserDefaultUILanguage() };
    lang_id & 0x3ff == LANG_TURKISH
}

#[cfg(not(windows))]
fn windows_ui_is_turkish() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn explicit_language_wins() {
        assert!(is_english("en"));
        assert!(!is_english("tr"));
        assert_eq!(text("Bağlı", "Connected").pick(true), "Connected");
        assert_eq!(text("Bağlı", "Connected").pick(false), "Bağlı");
    }

    #[cfg(feature = "global")]
    #[test]
    fn global_system_language_is_english() {
        assert!(is_english("system"));
    }
}

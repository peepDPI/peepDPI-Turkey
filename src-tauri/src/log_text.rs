//! English versions of Turkish log messages for bug reports. The list is shared with the
//! window (`src/i18n.tsx`), so a message added to `src/logTemplates.json` is translated in
//! both places. Each entry is `[turkish, english]`; every `{}` is one variable part.

use std::sync::OnceLock;

fn templates() -> &'static [(String, String)] {
    static TEMPLATES: OnceLock<Vec<(String, String)>> = OnceLock::new();
    TEMPLATES.get_or_init(|| {
        serde_json::from_str(include_str!("../../src/logTemplates.json")).unwrap_or_default()
    })
}

/// The variable parts of `message` when it was built from `template`.
fn captures<'a>(message: &'a str, template: &str) -> Option<Vec<&'a str>> {
    let Some((first, after_first)) = template.split_once("{}") else {
        return (message == template).then(Vec::new);
    };
    let mut rest = message.strip_prefix(first)?;
    let mut parts = Vec::new();
    let mut literals = after_first.split("{}").peekable();
    while let Some(literal) = literals.next() {
        let part = if literals.peek().is_none() {
            rest.strip_suffix(literal)?
        } else {
            let (part, tail) = rest.split_once(literal)?;
            rest = tail;
            part
        };
        if part.is_empty() {
            return None;
        }
        parts.push(part);
    }
    Some(parts)
}

/// Translates `message` when it matches a listed template. Variable parts that are texts
/// themselves go through `localize_part`.
pub fn to_english(message: &str, localize_part: impl Fn(&str) -> String) -> Option<String> {
    templates().iter().find_map(|(tr, en)| {
        let mut parts = captures(message, tr)?.into_iter();
        let mut out = String::new();
        for (i, literal) in en.split("{}").enumerate() {
            if i > 0 {
                let part = parts.next()?;
                let listed = templates().iter().find(|(tr, _)| tr == part);
                out.push_str(&listed.map_or_else(|| localize_part(part), |(_, en)| en.clone()));
            }
            out.push_str(literal);
        }
        Some(out)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn templates_have_matching_placeholders_and_round_trip() {
        assert!(!templates().is_empty(), "logTemplates.json must parse");
        for (tr, en) in templates() {
            assert_eq!(tr.matches("{}").count(), en.matches("{}").count(), "{tr}");
            assert!(!en.contains(['ğ', 'ı', 'ş', 'İ', 'ö', 'ü', 'ç']), "not English: {en}");
            // Every message finds its own translation, not that of a broader template.
            let out = to_english(&tr.replace("{}", "X"), str::to_string);
            assert_eq!(out.as_deref(), Some(en.replace("{}", "X").as_str()));
        }
    }

    #[test]
    fn variable_parts_are_kept_and_texts_in_them_translated() {
        let english = |m: &str| to_english(m, |p| p.replace("Zaman aşımı", "Timeout"));
        assert_eq!(
            english("'Ev (5G)' ağı algılandı ('Ev*' kuralı) — 'Alt. 1 (SO)' profiline geçiliyor...").as_deref(),
            Some("Joined the 'Ev (5G)' network (rule 'Ev*') — switching to the 'Alt. 1 (SO)' profile..."),
        );
        assert_eq!(
            english("Sağlık kontrolü başarısız (https://discord.com: Zaman aşımı) — 10 sn sonra tekrar doğrulanıyor...").as_deref(),
            Some("Connection check failed (https://discord.com: Timeout) — checking again in 10 s..."),
        );
        assert_eq!(
            english("Akıllı yedek profil geçişi başladı (Manuel tetikleme) — 3 aday profil test edilecek (https://x.com).").as_deref(),
            Some("Switching to a backup profile (started by you) — 3 profiles will be tested (https://x.com)."),
        );
        assert_eq!(english("Listede olmayan bir mesaj"), None);
    }
}

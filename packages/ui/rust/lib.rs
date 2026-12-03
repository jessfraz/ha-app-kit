//! Browser assets embedded by each app's existing authenticated web server.

pub const SCRIPT: &str = include_str!("../src/index.js");
pub const STYLESHEET: &str = include_str!("../src/style.css");

/// Expand the public Kit asset references in app-owned HTML and JavaScript.
pub fn version_asset_links(template: &str) -> String {
    template.replace("__HA_KIT_ASSET_ID__", env!("HA_KIT_ASSET_ID"))
}

/// Only an exact fingerprint of the installed assets is immutable.
pub fn asset_cache_control(query: Option<&str>) -> &'static str {
    if query == Some(concat!("v=", env!("HA_KIT_ASSET_ID"))) {
        "private, max-age=31536000, immutable"
    } else {
        "no-store"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn current_asset_links_are_cacheable_and_old_links_are_revalidated() {
        let url = version_asset_links("kit.js?v=__HA_KIT_ASSET_ID__");
        let (_, query) = url.split_once('?').unwrap();
        assert_eq!(
            asset_cache_control(Some(query)),
            "private, max-age=31536000, immutable"
        );
        assert_eq!(asset_cache_control(Some("v=previous")), "no-store");
        assert_eq!(asset_cache_control(None), "no-store");
    }
}

//! Browser assets embedded by each app's existing authenticated web server.

mod fingerprint;

pub const SCRIPT: &str = include_str!("../src/index.js");
pub const STYLESHEET: &str = include_str!("../src/style.css");

/// Expand the public Kit asset references in app-owned HTML and JavaScript.
pub fn version_asset_links(template: &str) -> String {
    template.replace("__HA_KIT_ASSET_ID__", env!("HA_KIT_ASSET_ID"))
}

/// Compile app assets once with versioned links, including links between modules.
/// Call from the consuming app's build script and embed the result with `web_asset!`.
pub fn build_app_assets(directory: &str) -> std::io::Result<()> {
    use std::{env, fs, io, path::Path};

    let root = Path::new(directory);
    println!("cargo:rerun-if-changed={directory}");
    let files = fingerprint::sources(root)?;
    let id = fingerprint::identifier(root, &files, env!("HA_KIT_ASSET_ID"))?;
    let out_dir =
        env::var_os("OUT_DIR").ok_or_else(|| io::Error::other("missing Cargo OUT_DIR"))?;
    let output = Path::new(&out_dir).join("web");
    for file in files {
        let target = output.join(&file);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)?;
        }
        let text = fs::read_to_string(root.join(file))?;
        let expanded = version_asset_links(&text).replace("__HA_APP_ASSET_ID__", &id);
        fs::write(target, expanded)?;
    }
    println!("cargo:rustc-env=HA_APP_ASSET_ID={id}");
    Ok(())
}

/// Embed a compiled asset from the caller's Cargo build directory.
#[macro_export]
macro_rules! web_asset {
    ($path:literal) => {
        include_str!(concat!(env!("OUT_DIR"), "/web/", $path))
    };
}

/// Only an exact fingerprint of the installed Kit assets is immutable.
pub fn asset_cache_control(query: Option<&str>) -> &'static str {
    cache_control_for(env!("HA_KIT_ASSET_ID"), query)
}

/// Cache only the installed content version, through the app's existing ingress checks.
pub fn cache_control_for(fingerprint: &str, query: Option<&str>) -> &'static str {
    if query.and_then(|value| value.strip_prefix("v=")) == Some(fingerprint) {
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

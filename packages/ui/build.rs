#[path = "rust/fingerprint.rs"]
mod fingerprint;

fn main() -> std::io::Result<()> {
    let root = std::path::Path::new("src");
    println!("cargo:rerun-if-changed={}", root.display());
    let id = fingerprint::identifier(root, &fingerprint::sources(root)?, "")?;
    println!("cargo:rustc-env=HA_KIT_ASSET_ID={id}");
    Ok(())
}

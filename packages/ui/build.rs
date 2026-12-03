use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io;

fn main() -> io::Result<()> {
    // This identifies bytes for browser caching. It is never an authenticity check.
    let mut fingerprint = DefaultHasher::new();
    for path in ["src/index.js", "src/style.css"] {
        println!("cargo:rerun-if-changed={path}");
        fs::read(path)?.hash(&mut fingerprint);
    }
    println!(
        "cargo:rustc-env=HA_KIT_ASSET_ID={:016x}",
        fingerprint.finish()
    );
    Ok(())
}

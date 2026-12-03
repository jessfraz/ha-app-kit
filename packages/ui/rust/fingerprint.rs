//! Build-time identifiers for embedded assets. They identify content for caching.
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io;
use std::path::{Path, PathBuf};

pub(crate) fn sources(root: &Path) -> io::Result<Vec<PathBuf>> {
    fn visit(root: &Path, relative: &Path, files: &mut Vec<PathBuf>) -> io::Result<()> {
        for entry in fs::read_dir(root.join(relative))? {
            let entry = entry?;
            let name = relative.join(entry.file_name());
            let kind = entry.file_type()?;
            if kind.is_dir() {
                visit(root, &name, files)?;
            } else if kind.is_file()
                && matches!(
                    name.extension().and_then(|ext| ext.to_str()),
                    Some("html" | "js" | "css" | "svg")
                )
            {
                files.push(name);
            }
        }
        Ok(())
    }

    let mut files = Vec::new();
    visit(root, Path::new(""), &mut files)?;
    files.sort_unstable();
    Ok(files)
}

pub(crate) fn identifier(root: &Path, files: &[PathBuf], dependency: &str) -> io::Result<String> {
    let mut hash = DefaultHasher::new();
    dependency.hash(&mut hash);
    for file in files {
        for part in file.components() {
            part.as_os_str().to_string_lossy().hash(&mut hash);
        }
        fs::read(root.join(file))?.hash(&mut hash);
    }
    Ok(format!("{:016x}", hash.finish()))
}

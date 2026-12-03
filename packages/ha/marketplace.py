"""Bundle the locked HA App Kit helper and optionally build the Marketplace ZIP."""

import argparse
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from ha_app_kit.bundle import bundle, resolve_locked_kit


def check_brand(producer: Path, app: Path, integration: Path, root: Path) -> None:
    subprocess.run(
        [
            sys.executable,
            str(producer.with_name("brand.py")),
            "--check",
            "--app",
            str(app),
            "--integration",
            str(integration),
        ],
        cwd=root,
        check=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Write the integration ZIP here")
    parser.add_argument(
        "--check-brand",
        type=Path,
        metavar="APP",
        help="Check the native icons for this App",
    )
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument(
        "--frontend-kit",
        action="store_true",
        help="Include the pinned Kit frontend module",
    )
    args = parser.parse_args()
    root = args.root.resolve(strict=True)
    (manifest,) = (root / "custom_components").glob("*/manifest.json")
    integration = manifest.parent
    kit = resolve_locked_kit(root / "Cargo.toml", require_ui=True)
    producer = kit.root / "bundle.py"
    app = args.check_brand
    if app is not None:
        check_brand(producer, app, integration, root)
    receipt = bundle(kit, integration)
    if args.output is None:
        return

    # Only tracked integration files and the producer's exact output may ship.
    files = subprocess.check_output(
        ["git", "ls-files", "-z", "--", str(integration.relative_to(root))], cwd=root
    ).decode()
    members = [root / name for name in files.split("\0") if name]
    helper = integration / "_app_kit"
    runtime_files = receipt["files"]
    assert isinstance(runtime_files, dict)
    members.extend(helper / name for name in [*runtime_files, "source.json"])
    entries = [(path.relative_to(integration).as_posix(), path) for path in members]
    if args.frontend_kit:
        assert kit.ui_root is not None
        entries.append(("frontend/kit.js", kit.ui_root / "src/index.js"))
    entries.append(("LICENSE", root / "LICENSE"))
    names = [name for name, _ in entries]
    if (
        len(names) != len(set(names))
        or {"__init__.py", "manifest.json", "repairs.py"} - set(names)
        or any(not path.is_file() or path.is_symlink() for _, path in entries)
    ):
        raise SystemExit("Invalid integration archive contents")
    args.output.mkdir(parents=True, exist_ok=True)
    filename = f"{integration.name}.zip"
    with tempfile.TemporaryDirectory(dir=args.output) as temp:
        staging = Path(temp)
        zip_path = staging / filename
        with zipfile.ZipFile(zip_path, "w") as archive:
            for name, path in sorted(entries):
                info = zipfile.ZipInfo(name, date_time=(2020, 1, 1, 0, 0, 0))
                info.external_attr = 0o100644 << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                archive.writestr(info, path.read_bytes())
        if app is not None:
            extracted = staging / "installed"
            with zipfile.ZipFile(zip_path) as archive:
                archive.extractall(extracted)
            check_brand(producer, app, extracted, root)
        zip_path.replace(args.output / filename)


if __name__ == "__main__":
    main()

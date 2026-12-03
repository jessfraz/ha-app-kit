# Exercise the real importCargoLock crate-only layout with a local source fixture.
# Only fetching is replaced: the unpublished working tree has no Git commit yet.
{pkgs}: let
  root = ../../..;
  kitVersion = (builtins.fromTOML (builtins.readFile (root + /Cargo.toml))).workspace.package.version;
  revision = "1111111111111111111111111111111111111111";
  sourceId = "git+https://github.com/jessfraz/ha-app-kit?tag=v${kitVersion}#${revision}";
  source = pkgs.lib.fileset.toSource {
    inherit root;
    fileset = pkgs.lib.fileset.unions [
      (root + /Cargo.toml)
      (root + /Cargo.lock)
      (root + /packages/ui)
      (root + /packages/runtime)
      ../Cargo.toml
      ../brand.py
      ../bundle.py
      ../marketplace.py
      ../version-repair.json
      ../icons
      ../rust
      (pkgs.lib.fileset.fileFilter (file: file.hasExt "py") ../ha_app_kit)
    ];
  };
  lockFile = pkgs.writeText "fictional-companion-Cargo.lock" ''
    version = 4
    [[package]]
    name = "ha-app-kit-ha"
    version = "${kitVersion}"
    source = "${sourceId}"
    [[package]]
    name = "ha-app-ui"
    version = "${kitVersion}"
    source = "${sourceId}"
    [[package]]
    name = "fictional-consumer"
    version = "0.1.0"
    dependencies = ["ha-app-kit-ha", "ha-app-ui"]
  '';
  importLock = pkgs.callPackage (pkgs.path + /pkgs/build-support/rust/import-cargo-lock.nix) {
    fetchgit = _args: source;
  };
  vendor = importLock {
    inherit lockFile;
    outputHashes."ha-app-ui-${kitVersion}" = pkgs.lib.fakeHash;
  };
in
  pkgs.runCommand "ha-app-kit-companion-vendoring" {
    nativeBuildInputs = [
      pkgs.cargo
      pkgs.gitMinimal
      (pkgs.python314.withPackages (ps: [ps.pyyaml]))
    ];
  } ''
    export CARGO_HOME="$TMPDIR/cargo-home"
    export CARGO_NET_OFFLINE=true
    mkdir -p "$CARGO_HOME" consumer/src consumer/.cargo companion/translations app
    cat > consumer/Cargo.toml <<'EOF'
    [package]
    name = "fictional-consumer"
    version = "0.1.0"
    edition = "2024"
    [dependencies]
    ha-app-kit-ha = { git = "https://github.com/jessfraz/ha-app-kit", tag = "v${kitVersion}" }
    ha-app-ui = { git = "https://github.com/jessfraz/ha-app-kit", tag = "v${kitVersion}" }
    EOF
    cp ${lockFile} consumer/Cargo.lock
    touch consumer/src/lib.rs
    cp ${vendor}/.cargo/config.toml consumer/.cargo/config.toml
    substituteInPlace consumer/.cargo/config.toml \
      --replace-fail 'directory = "cargo-vendor-dir"' 'directory = "${vendor}"'
    printf '%s\n' '{"domain":"example","version":"1.2.3"}' > companion/manifest.json
    printf '%s\n' '{"issues":{"version_mismatch":{"title":"Fictional mismatch"},"other":{"title":"Keep unrelated","description":"Keep this"}}}' > companion/strings.json
    cp companion/strings.json companion/translations/en.json
    printf '%s\n' '{"title":"Texte conservé"}' > companion/translations/fr.json
    python ${vendor}/ha-app-kit-ha-${kitVersion}/bundle.py \
      --manifest-path "$PWD/consumer/Cargo.toml" \
      --integration "$PWD/companion" > receipt.json
    cmp companion/_app_kit/repairs.py ${vendor}/ha-app-kit-ha-${kitVersion}/ha_app_kit/repairs.py
    printf '%s\n' 'panel_icon: "mdi:mailbox-outline"' > app/config.yaml
    for mode in sync check; do
      python ${vendor}/ha-app-kit-ha-${kitVersion}/brand.py \
        --manifest-path "$PWD/consumer/Cargo.toml" \
        --app "$PWD/app" --integration "$PWD/companion" --"$mode"
    done
    cmp app/icon.png ${vendor}/ha-app-kit-ha-${kitVersion}/icons/png/mailbox-outline/app-icon.png
    cmp companion/brand/icon@2x.png ${vendor}/ha-app-kit-ha-${kitVersion}/icons/png/mailbox-outline/icon@2x.png
    mkdir -p consumer/custom_components
    cp -r companion consumer/custom_components/example
    cp -r app consumer/app
    printf '%s\n' 'Fictional license' > consumer/LICENSE
    component=consumer/custom_components/example
    touch "$component/__init__.py" "$component/repairs.py" "$component/untracked"
    git init -q consumer
    git -C consumer add LICENSE custom_components/example/{__init__.py,manifest.json,repairs.py,strings.json,translations,brand,ICON-LICENSE.txt}
    marketplace=${vendor}/ha-app-kit-ha-${kitVersion}/marketplace.py
    for archive_dir in first second; do
      python "$marketplace" --root "$PWD/consumer" --check-brand app --frontend-kit --output "$archive_dir"
    done
    cmp first/example.zip second/example.zip
    python "$marketplace" --root "$PWD/consumer" --output native
    python - <<'PY'
    import zipfile
    from pathlib import Path
    with zipfile.ZipFile("first/example.zip") as browser, zipfile.ZipFile("native/example.zip") as native:
        assert set(browser.namelist()) - set(native.namelist()) == {"frontend/kit.js"}
        assert browser.read("frontend/kit.js") == Path("${vendor}/ha-app-ui-${kitVersion}/src/index.js").read_bytes()
        assert {"__init__.py", "LICENSE", "repairs.py", "_app_kit/discovery.py", "_app_kit/source.json"} <= set(native.namelist())
        assert "untracked" not in browser.namelist()
        for member in native.infolist():
            assert native.read(member) == browser.read(member.filename)
            assert member.external_attr >> 16 == 0o100644
            assert member.date_time == (2020, 1, 1, 0, 0, 0)
    PY
    python - <<'PY'
    import json
    import hashlib
    from pathlib import Path
    receipt = json.loads(Path("receipt.json").read_text())
    assert receipt["kit_revision"] == "${revision}"
    assert receipt["kit_tag"] == "v${kitVersion}"
    for path, digest in receipt["translations"].items():
        data = Path("companion", path).read_bytes()
        assert hashlib.sha256(data).hexdigest() == digest
        strings = json.loads(data)
        assert strings["issues"]["version_mismatch"]["title"] == "Fictional mismatch"
        assert strings["issues"]["other"]["description"] == "Keep this"
        flow = strings["issues"]["version_mismatch"]["fix_flow"]
        assert flow["step"]["retry"]["submit"] == "Retry version check"
        assert "managed_update_unavailable" in flow["error"]
    assert Path("companion/translations/fr.json").read_text() == '{"title":"Texte conservé"}\n'
    for path in Path("companion/_app_kit").glob("*.py"):
        compile(path.read_text(), str(path), "exec")
    PY
    mkdir "$out"
    cp -R companion/_app_kit "$out/"
    cp companion/strings.json "$out/"
    cp -R companion/translations "$out/"
    cp receipt.json "$out/"
  ''

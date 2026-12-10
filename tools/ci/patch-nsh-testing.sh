#!/usr/bin/env bash
# nsh-testing 0.9.0 on crates.io does not compile for wasm32: NSH's next commit
# (longbridge/nsh 24aaed6) drops one cfg line. Delete this script with NSH 0.9.1.
set -euo pipefail

version=0.9.0
checksum=e834d0eda17583fe27dbd4aaee162104a3d513beb5887507eb2621645d5fcf1a
crate="$RUNNER_TEMP/nsh-testing-$version.crate"
dir="$RUNNER_TEMP/nsh-testing-$version"

curl -fsSL --retry 3 -o "$crate" \
  "https://static.crates.io/crates/nsh-testing/nsh-testing-$version.crate"
echo "$checksum  $crate" | sha256sum --check
tar -xzf "$crate" -C "$RUNNER_TEMP"

python3 -I - "$dir/src/screen.rs" <<'PY'
import sys

path = sys.argv[1]
fn = "    pub(crate) fn chain(&self, id: NodeId) -> Vec<NodeId> {\n"
old = '    #[cfg(not(target_arch = "wasm32"))]\n' + fn
with open(path, encoding="utf-8") as file:
    text = file.read()
if text.count(old) != 1:
    sys.exit(f"{path} is not the source this patch is for")
with open(path, "w", encoding="utf-8") as file:
    file.write(text.replace(old, fn))
PY

cat >>"${CARGO_HOME:-$HOME/.cargo}/config.toml" <<EOF

[patch.crates-io]
nsh-testing = { path = "$dir" }
EOF

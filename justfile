default:
    @just --list

nsh := "nsh"

brew-llvm := "/opt/homebrew/opt/llvm/bin"
# why: the web build calls llvm-ar and a clang that targets wasm, and Apple's tools have neither.
web-path := if path_exists(brew-llvm) == "true" { brew-llvm + ":" } else { "" }

external-warnings := '^warn (nsh-microphone|nsh-secure-storage)/native exports items without a doc comment'

nsh-version:
    #!/usr/bin/env bash
    set -euo pipefail
    version="$({{nsh}} --version)"
    case "$version" in
        "nsh 0.12."*) ;;
        *) echo "nsh 0.12 is required and `{{nsh}} --version` says: $version. Put nsh 0.12 first on PATH." >&2; exit 1 ;;
    esac

check: nsh-version
    #!/usr/bin/env bash
    set -euo pipefail
    {{nsh}} check
    log="$(mktemp)"
    trap 'rm -f "$log"' EXIT
    {{nsh}} build 2>&1 | tee "$log"
    own="$(grep -E '^warn ' "$log" | grep -vE '{{external-warnings}}' || true)"
    if [ -n "$own" ]; then
        echo "nsh build warned; fix every warning:" >&2
        echo "$own" >&2
        exit 1
    fi
    for manifest in ext/*/Cargo.toml; do
        [ -e "$manifest" ] || continue
        (cd "$(dirname "$manifest")" && cargo fmt --all -- --check && cargo clippy --all-targets -- -D warnings)
    done

test name='': nsh-version
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -n "{{name}}" ]; then exec {{nsh}} test "tests/{{name}}.test.tsx"; fi
    for manifest in ext/*/Cargo.toml; do cargo test --manifest-path "$manifest"; done
    if [ -d tools/collab-server ]; then
        cargo build --manifest-path tools/collab-server/Cargo.toml
        "${CARGO_TARGET_DIR:-tools/collab-server/target}/debug/collab-server" 8799 &
        relay=$!
        trap 'kill "$relay" 2>/dev/null || true' EXIT
        for _ in $(seq 50); do
            (exec 3<>/dev/tcp/127.0.0.1/8799) 2>/dev/null && break
            sleep 0.2
        done
    fi
    find tests ext -name '*.test.ts*' -not -path '*/target/*' -print0 | sort -z | xargs -0 {{nsh}} test
    if [ -d packages/remote-screen ]; then cd packages/remote-screen && {{nsh}} test; fi

rules:
    node scripts/rules.mjs

smoke: nsh-version
    {{nsh}} test tests/smoke/app.test.tsx
    {{nsh}} test tests/smoke/pages.test.tsx
    {{nsh}} test tests/smoke/controls.test.tsx
    just test-tsx

# why: a test's touches are sent from inside the app, Android does not count them as activity, and nothing is on screen once it sleeps.
smoke-android file='tests/smoke/pages.test.tsx': nsh-version
    #!/usr/bin/env bash
    set -euo pipefail
    adb="${ANDROID_HOME:+$ANDROID_HOME/platform-tools/}adb"
    "$adb" shell input keyevent KEYCODE_WAKEUP
    while sleep 30; do "$adb" shell input keyevent KEYCODE_SHIFT_LEFT; done >/dev/null 2>&1 &
    awake=$!
    trap 'kill "$awake" 2>/dev/null || true' EXIT
    {{nsh}} test --target android "{{file}}"

test-tsx:
    cd packages/remote-screen && {{nsh}} check && {{nsh}} build && {{nsh}} test

legacy-check:
    #!/usr/bin/env bash
    set -euo pipefail
    case "$(nsh --version)" in
        "nsh 0.9."*) ;;
        *) echo "legacy/rust-ui is frozen on nsh 0.9; no 0.9 install remains on this Mac (found: $(nsh --version))" >&2; exit 1 ;;
    esac
    cd legacy/rust-ui && cargo fmt --all -- --check && cargo clippy --all-targets -- -D warnings

legacy-test:
    #!/usr/bin/env bash
    set -euo pipefail
    cd legacy/rust-ui && cargo test --no-fail-fast

collab-server port='8787':
    cargo run --manifest-path tools/collab-server/Cargo.toml --release -- {{port}}

run-macos:
    {{nsh}} run --target macos

run-linux: nsh-version
    scripts/linux-dev-icon.sh
    {{nsh}} run --target linux

run-ios:
    {{nsh}} run --target ios

run-android:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -z "${JAVA_HOME:-}" ] && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
        export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
    fi
    {{nsh}} run --target android

run-web:
    PATH="{{web-path}}$PATH" {{nsh}} run --target web

package:
    {{nsh}} package --target macos
    {{nsh}} package --target ios-simulator
    {{nsh}} package --target android
    PATH="{{web-path}}$PATH" {{nsh}} package --target web

package-web:
    PATH="{{web-path}}$PATH" scripts/release-package.sh web

package-linux format='':
    scripts/release-package.sh linux .nsh/release {{ if format == '' { '' } else { '-- --format ' + format } }}

package-windows format='':
    scripts/release-package.sh windows .nsh/release {{ if format == '' { '' } else { '-- --format ' + format } }}

package-macos identity='':
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -n "{{identity}}" ]; then
        scripts/release-package.sh macos .nsh/release -- --sign "{{identity}}"
        export MACOS_SIGN_IDENTITY="{{identity}}"
    else
        scripts/release-package.sh macos
    fi
    app=$(ls -d .nsh/package/macos/*.app | head -n 1)
    version=$(scripts/release-version.sh)
    name=$(sed -n 's/^  "name": *"\([^"]*\)".*/\1/p' nsh.json | LC_ALL=C sed 's/[^A-Za-z0-9]/-/g')
    arch=$(uname -m | sed 's/arm64/aarch64/')
    scripts/macos-dmg.sh "$app" ".nsh/release/$name-$version-macos-$arch.dmg"

install-linux-deps:
    scripts/install-linux-deps.sh --package

notices:
    scripts/notices.sh

release-local:
    #!/usr/bin/env bash
    set -euo pipefail
    scripts/release-version.sh >/dev/null
    rm -rf .nsh/release
    mkdir -p .nsh/release
    {{nsh}} build
    scripts/notices.sh .nsh/release/THIRD_PARTY_NOTICES.md
    case "$(uname -s)" in
        Darwin) just package-macos ;;
        Linux) just package-linux ;;
        MINGW* | MSYS* | CYGWIN*) just package-windows ;;
    esac
    NOTICES=.nsh/release/THIRD_PARTY_NOTICES.md scripts/release-package.sh web
    scripts/sha256sums.sh .nsh/release

update-manifest key notes='':
    #!/usr/bin/env bash
    set -euo pipefail
    shopt -s nullglob
    version=$(sed -n 's/^  "version": *"\([^"]*\)".*/\1/p' nsh.json)
    archives=(.nsh/out/*-"$version"-*.tar.gz .nsh/out/*-"$version"-*.zip)
    if [ ${#archives[@]} -eq 0 ]; then
        echo "no update archives of $version in .nsh/out: nsh package makes them once nsh.json has \"updater\"" >&2
        exit 1
    fi
    args=(--key "{{key}}" --out .nsh/release)
    if [ -n "{{notes}}" ]; then args+=(--notes "{{notes}}"); fi
    {{nsh}} update-manifest "${args[@]}" "${archives[@]}"
    cp "${archives[@]}" .nsh/release/

new-app dir name id:
    scripts/new-app.sh {{dir}} {{name}} {{id}}

rename *args='':
    scripts/rename.sh {{args}}

status:
    cat docs/STATUS.md

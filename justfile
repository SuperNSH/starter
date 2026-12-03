default:
    @just --list

check:
    cargo fmt --all -- --check
    cargo clippy --all-targets -- -D warnings

test section='':
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -z "{{section}}" ]; then cargo test; else cargo test --test "{{section}}"; fi

rules:
    cargo test --test architecture

test-tsx:
    scripts/link-siblings.sh
    cd packages/remote-screen && nsh check && nsh build && nsh test

smoke:
    nsh test tests/smoke/app.test.tsx
    nsh test tests/smoke/pages.test.tsx
    just test-tsx

collab-server port='8787':
    cargo run --manifest-path tools/collab-server/Cargo.toml --release -- {{port}}

run-macos:
    nsh run --target macos

run-ios:
    nsh run --target ios

run-android:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -z "${JAVA_HOME:-}" ] && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
        export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
    fi
    nsh run --target android

run-web:
    nsh run --target web

package:
    nsh package --target macos
    nsh package --target ios-simulator
    nsh package --target android
    nsh package --target web

package-web:
    scripts/release-package.sh web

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
    nsh update-manifest "${args[@]}" "${archives[@]}"
    cp "${archives[@]}" .nsh/release/

new-app dir name id:
    scripts/new-app.sh {{dir}} {{name}} {{id}}

rename *args='':
    scripts/rename.sh {{args}}

status:
    cat docs/STATUS.md

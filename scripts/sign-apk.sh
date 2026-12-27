#!/bin/sh
# Signs the release build into dist/pc-link.apk. The key stays outside the repository: PCLINK_KEYS holds release.jks and password.
set -e
cd "$(dirname "$0")/.."
KEYS="${PCLINK_KEYS:-$HOME/.config/pc-link-release}"
TOOLS="$(ls -d "${ANDROID_HOME:-$HOME/Android/Sdk}"/build-tools/* | sort -V | tail -1)"
mkdir -p dist
"$TOOLS/apksigner" sign --ks "$KEYS/release.jks" --ks-key-alias pclink --ks-pass "file:$KEYS/password" --out dist/pc-link.apk phone/android/app/build/outputs/apk/release/app-release.apk
"$TOOLS/apksigner" verify --print-certs dist/pc-link.apk | head -2

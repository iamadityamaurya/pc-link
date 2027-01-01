#!/bin/sh
# Puts PC Link on this PC (Linux or Mac). No admin rights, and nothing outside your own folders.
# Run it again to update. To take it away:  curl -fsSL https://pclink.adityamaurya.dev/install.sh | sh -s remove
set -eu

main() {
  package=${PCLINK_PACKAGE:-https://github.com/iamadityamaurya/pc-link/releases/latest/download/pc-link.tgz}
  node_from=https://nodejs.org/dist/latest-v24.x
  case "$(uname -s)" in
    Linux) os=linux; home=${XDG_DATA_HOME:-$HOME/.local/share}/pc-link ;;
    Darwin) os=darwin; home="$HOME/Library/Application Support/pc-link" ;;
    *) stop "This works on Linux and Mac. On Windows, use the Windows command." ;;
  esac
  case "$(uname -m)" in
    x86_64|amd64) cpu=x64 ;;
    arm64|aarch64) cpu=arm64 ;;
    *) stop "PC Link needs a 64-bit PC." ;;
  esac
  [ "$(id -u)" != 0 ] || stop "Run this without sudo."
  main_js="$home/app/node_modules/pc-link/src/main.js"

  if [ "${1:-}" = remove ]; then
    [ -d "$home/app" ] || stop "PC Link is not installed here."
    "$home/node/bin/node" "$main_js" remove
    rm -rf "$home/app" "$home/node"
    rmdir "$home" 2>/dev/null || true
    echo "PC Link is gone. Your paired phones and settings are kept, in case you come back."
    return
  fi

  command -v tar >/dev/null || stop "Please install tar first."
  mkdir -p "$home"
  tmp=$(mktemp -d "$home/new.XXXXXX")
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' INT TERM HUP

  echo "Getting PC Link (about 60 MB)..."
  get "$node_from/SHASUMS256.txt" "$tmp/sums"
  line=$(grep "node-v[0-9.]*-$os-$cpu\.tar\.gz\$" "$tmp/sums") || stop "There is no Node.js for this PC."
  sum=${line%% *}; file=${line##* }
  if [ "$(cat "$home/node/.sum" 2>/dev/null)" != "$sum" ]; then
    get "$node_from/$file" "$tmp/node.tgz" show
    if command -v sha256sum >/dev/null; then got=$(sha256sum "$tmp/node.tgz"); else got=$(shasum -a 256 "$tmp/node.tgz"); fi
    [ "${got%% *}" = "$sum" ] || stop "The download is damaged. Please try again."
    mkdir "$tmp/node"
    tar -xzf "$tmp/node.tgz" -C "$tmp/node" --strip-components=1
    rm -rf "$tmp/node/include" "$tmp/node/share"
    echo "$sum" > "$tmp/node/.sum"
    node=$tmp/node
  else
    node=$home/node
  fi
  "$node/bin/node" -e 0 2>/dev/null || stop "This system is too old for PC Link."

  echo "Setting up..."
  get "$package" "$tmp/pc-link.tgz"
  mkdir "$tmp/app"
  PATH="$node/bin:$PATH" "$node/bin/node" "$node/lib/node_modules/npm/bin/npm-cli.js" install --prefix "$tmp/app" --cache "$tmp/cache" --no-audit --no-fund --loglevel=error "$tmp/pc-link.tgz" > "$tmp/log" 2>&1 || { cat "$tmp/log" >&2; stop "That did not work. The lines above say why."; }

  if [ -f "$main_js" ]; then "$home/node/bin/node" "$main_js" stop || true; fi
  if [ "$node" != "$home/node" ]; then rm -rf "$home/node"; mv "$tmp/node" "$home/node"; fi
  rm -rf "$home/app"; mv "$tmp/app" "$home/app"
  "$home/node/bin/node" "$main_js" setup ${PCLINK_QUIET:+--no-open}

  echo
  echo "PC Link is on, and starts with your computer. You can close this window."
  echo "Scan the code in your browser with the phone app. Later, open PC Link from your apps menu."
}
stop() { echo "$1" >&2; exit 1; }
get() { if command -v curl >/dev/null; then if [ "${3:-}" ] && [ -t 2 ]; then curl -fL --retry 2 --progress-bar -o "$2" "$1"; else curl -fsSL --retry 2 -o "$2" "$1"; fi; else wget -qO "$2" "$1"; fi || stop "Could not download $1. Are you online?"; }

main "$@"

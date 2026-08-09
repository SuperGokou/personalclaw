#!/usr/bin/env bash
# Build 菜鸡Bot.app from this checkout and install it into /Applications so it
# launches like any other Mac app (double-click the icon).
#
#   scripts/install-caiji-mac-app.sh            # build, install, launch
#   scripts/install-caiji-mac-app.sh --no-open  # build and install only
#
# Requires macOS 15+, Xcode command line tools (Swift 6.2), Node 22+, and pnpm.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="CaijiBot"
BUILT_APP="$ROOT_DIR/dist/$APP_NAME.app"
INSTALLED_APP="/Applications/$APP_NAME.app"
OPEN_AFTER=1

for arg in "$@"; do
  case "$arg" in
    --no-open) OPEN_AFTER=0 ;;
    -h | --help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "ERROR: unknown option: $arg" >&2; exit 1 ;;
  esac
done

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "ERROR: 菜鸡Bot.app can only be built on macOS." >&2
  exit 1
fi
if ! xcode-select -p >/dev/null 2>&1; then
  echo "ERROR: Xcode command line tools missing. Run: xcode-select --install" >&2
  exit 1
fi

echo "==> 1/4 Building the gateway (pnpm build)"
cd "$ROOT_DIR"
pnpm install --frozen-lockfile
pnpm build

echo "==> 2/4 Building $APP_NAME.app (native arch, this takes a few minutes)"
# Debug config keeps the build single-arch and skips the release-only clean
# checkout gate; the bundle id stays non-.debug so macOS treats it as a normal
# installed app and keeps its granted permissions across rebuilds.
BUNDLE_ID="ai.openclaw.mac" \
BUILD_CONFIG="debug" \
BUILD_ARCHS="$(uname -m)" \
  bash "$ROOT_DIR/scripts/package-mac-app.sh"

if [[ ! -d "$BUILT_APP" ]]; then
  echo "ERROR: expected $BUILT_APP after packaging" >&2
  exit 1
fi

echo "==> 3/4 Installing to $INSTALLED_APP"
if pgrep -f "$INSTALLED_APP/Contents/MacOS/" >/dev/null 2>&1; then
  echo "    stopping the running app first"
  pkill -f "$INSTALLED_APP/Contents/MacOS/" || true
  sleep 2
fi
rm -rf "$INSTALLED_APP"
cp -R "$BUILT_APP" "$INSTALLED_APP"
# Ad-hoc sign so macOS keeps a stable identity for permission grants; without
# this every rebuild re-prompts for screen recording, mic, and automation.
codesign --force --deep --sign - "$INSTALLED_APP" >/dev/null 2>&1 || \
  echo "    WARN: ad-hoc codesign failed; macOS may re-ask for permissions" >&2
xattr -dr com.apple.quarantine "$INSTALLED_APP" 2>/dev/null || true

echo "==> 4/4 Done"
echo "    菜鸡Bot 已安装到 $INSTALLED_APP"
echo "    在「应用程序」里双击菜鸡Bot 图标即可启动（也可 Spotlight 搜索 菜鸡Bot）"
if [[ "$OPEN_AFTER" == "1" ]]; then
  open "$INSTALLED_APP"
fi

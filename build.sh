#!/bin/bash
# Builds FitBal-Setup.exe. Needs Node 22+, Go 1.24+, go-winres and NSIS 3 (makensis, with its amd64 parts as on Ubuntu).
# Usage: ./build.sh [work folder]     Leaves FitBal.exe, FitBal-Setup.exe and FitBal-Setup.zip there.
#        ./build.sh <work folder> test   also makes what the tests need, in <work folder>/test
set -e
here="$(cd "$(dirname "$0")" && pwd)"; work="${1:-$here/.build}"; ver="$(tr -d '[:space:]' < "$here/server/version.txt")"
mkdir -p "$work/web" "$work/server"; cp -r "$here/web/." "$work/web/"; cp -r "$here/server/." "$work/server/"
(cd "$work/web" && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npx vite build --logLevel warn)
rm -rf "$work/server/dist"; cp -r "$work/web/dist" "$work/server/dist"
cd "$work/server"

windows() { # version, output folder, extra linker flags
  mkdir -p "$2"; echo "$1" > version.txt
  go-winres make --arch amd64 --file-version "$1.0" --product-version "$1.0"
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui $3" -o "$2/FitBal.exe" .
  (cd "$here/installer" && makensis -V2 -DVERSION="$1" -DEXE="$2/FitBal.exe" -DOUT="$2/FitBal-Setup.exe" fitbal.nsi)
}

if [ "$2" = test ]; then
  standin="-X main.releaseAPI=http://127.0.0.1:5399/release.json -X main.downloads=http://127.0.0.1:5399/"
  windows 0.0.1 "$work/test/old" "$standin"      # an old copy that asks a stand-in for GitHub
  windows 0.0.1 "$work/test/old-live" ""         # an old copy that asks the real GitHub
  windows "$ver" "$work/test/same" "$standin"
  go build -ldflags "$standin" -o "$work/test/fitbal" .   # this version for this computer
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go test -c -o "$work/test/program-tests.exe" .
  for page in main host; do (cd "$work/web" && ENTRY=$page npx vite build -c test.config.js --logLevel warn); done
  rm -rf "$work/test/pages"; cp -r "$work/web/test-pages" "$work/test/pages"
fi
windows "$ver" "$work" ""
rm -f "$work/FitBal-Setup.zip"; (cd "$work" && python3 -m zipfile -c FitBal-Setup.zip FitBal-Setup.exe)
echo "Built FitBal $ver in $work"

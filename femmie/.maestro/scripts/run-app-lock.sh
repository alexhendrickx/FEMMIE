#!/bin/sh
# Runs app-lock.yaml and plays the face for it: Maestro cannot post simulator notifications.
#   SIM=<udid> run-app-lock.sh [screenshot dir]
# A match is posted while the lock is being switched on, then held back after the relaunch until
# the flow has captured the lock screen (12-locked.png), so the lock is proven to show first.
set -e
: "${SIM:?set SIM to the simulator UDID}"
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${1:-$PWD}
mkdir -p "$OUT"
DEBUG="$OUT/.maestro-debug"
rm -rf "$DEBUG"
mkdir -p "$DEBUG"
rm -f "$OUT/11-settings-lock-on.png" "$OUT/12-locked.png"
"$HERE/sim-faceid.sh" enroll

(cd "$OUT" && maestro --device "$SIM" test --debug-output "$DEBUG" "$HERE/../app-lock.yaml") &
MAESTRO=$!

alive() { kill -0 "$MAESTRO" 2>/dev/null; }
# Maestro writes screenshots to the flow's folder or to its debug folder, depending on the version.
shot() { [ -f "$OUT/$1.png" ] || [ -n "$(find "$DEBUG" -name "$1.png" 2>/dev/null)" ]; }
while alive && ! shot 11-settings-lock-on; do "$HERE/sim-faceid.sh" match; sleep 2; done
while alive && ! shot 12-locked; do sleep 1; done
while alive; do "$HERE/sim-faceid.sh" match; sleep 2; done
STATUS=0
wait "$MAESTRO" || STATUS=$?
find "$DEBUG" -path '*takeScreenshot*' -name '*.png' -exec cp {} "$OUT/" \;
exit "$STATUS"

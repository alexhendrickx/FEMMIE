#!/bin/sh
# iOS Simulator Face ID helper for the Maestro flows (BiometricKit notifications).
# Set SIM to the simulator's UDID; without it the booted simulator is used.
#   sim-faceid.sh enroll      enrol Face ID
#   sim-faceid.sh match       a matching face (unlocks)
#   sim-faceid.sh nomatch     a non-matching face (fails)
#   sim-faceid.sh match-loop  post a match every 2 s until killed (so a prompt that appears succeeds)
set -e
n() { xcrun simctl spawn "${SIM:-booted}" notifyutil "$@"; }
case "$1" in
  enroll) n -s com.apple.BiometricKit.enrollmentChanged 1; n -p com.apple.BiometricKit.enrollmentChanged ;;
  match) n -p com.apple.BiometricKit_Sim.pearl.match ;;
  nomatch) n -p com.apple.BiometricKit_Sim.pearl.nomatch ;;
  match-loop) while true; do n -p com.apple.BiometricKit_Sim.pearl.match; sleep 2; done ;;
  *) echo "usage: $0 enroll|match|nomatch|match-loop" >&2; exit 1 ;;
esac

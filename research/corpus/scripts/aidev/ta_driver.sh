#!/bin/bash
# Runs the test-assertions pull from AIDev, each step resumable and stopping cleanly at its
# deadline; rerun the driver to continue where it stopped.
#
#   ta_pull.py   ta-sample.jsonl (seeded sha-window sample of the test files in agent commits)
#   ta_prs.py    ta-prs.jsonl (agent label, state, dates and repository of the pull requests that
#                add a test, in a seeded random order)
#
# The two take turns, so a server that stops answering leaves both a sample and its labels.
# Then, from the repo root: AIDEV_OUT=<out-dir> node research/corpus/scripts/ta-aidev.cjs
#
# Run: AIDEV_OUT=<out-dir> bash ta_driver.sh   (or pass the directory as $1)
#      MINUTES (default 90) is the total budget.
set -u
OUT="${1:-${AIDEV_OUT:?give the output directory as \$1 or AIDEV_OUT}}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="python3 -I -B -u"
START=$(date +%s)
BUDGET=$(( ${MINUTES:-90} * 60 ))
at () { echo $(( START + BUDGET * $1 / 100 )); }   # deadline at a percentage of the budget
mkdir -p "$OUT"

AIDEV_DEADLINE=$(at 25) $PY "$HERE/ta_pull.py" "$OUT" 2>> "$OUT/run-ta-pull.log"
AIDEV_DEADLINE=$(at 45) $PY "$HERE/ta_prs.py" "$OUT" 2>> "$OUT/run-ta-prs.log"
AIDEV_DEADLINE=$(at 70) $PY "$HERE/ta_pull.py" "$OUT" 2>> "$OUT/run-ta-pull.log"
AIDEV_DEADLINE=$(at 100) $PY "$HERE/ta_prs.py" "$OUT" 2>> "$OUT/run-ta-prs.log"
rm -f "$OUT/.hf-lock"

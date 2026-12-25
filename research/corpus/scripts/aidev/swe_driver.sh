#!/bin/bash
# Runs the swallowed-errors pull from AIDev, each step resumable, each stopping cleanly at its
# deadline; rerun the driver to continue where it stopped.
#
#   1. swe_pull.py         swe-sample.jsonl (seeded sha-window sample of TypeScript commit files
#                          whose patch mentions "catch")
#   2. swe_prs.py          swe-prs.jsonl (pull_request rows of the sampled PRs: agent label,
#                          state, merge time, repository), in a seeded random order
#
# Then, from the repo root: AIDEV_OUT=<out-dir> node research/corpus/scripts/swe-aidev.cjs
#
# Run: AIDEV_OUT=<out-dir> bash swe_driver.sh   (or pass the directory as $1)
#      MINUTES (default 60) is the total budget; the pull gets the first 60% of it.
#      TARGET_ROWS (default 16000) is the sample size.
set -u
OUT="${1:-${AIDEV_OUT:?give the output directory as \$1 or AIDEV_OUT}}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="python3 -I -B -u"
START=$(date +%s)
BUDGET=$(( ${MINUTES:-60} * 60 ))
at () { echo $(( START + BUDGET * $1 / 100 )); }   # deadline at a percentage of the budget
mkdir -p "$OUT"

AIDEV_DEADLINE=$(at 60) $PY "$HERE/swe_pull.py" "$OUT" 2>> "$OUT/run-swe-pull.log"
AIDEV_DEADLINE=$(at 100) $PY "$HERE/swe_prs.py" "$OUT" 2>> "$OUT/run-swe-prs.log"
rm -f "$OUT/.hf-lock"

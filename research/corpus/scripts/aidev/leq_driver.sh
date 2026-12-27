#!/bin/bash
# Runs the loose-equality pull from AIDev, each step resumable, each stopping cleanly at its
# deadline; rerun the driver to continue where it stopped.
#
#   1. leq_pull.py         leq-sample.jsonl (seeded sha-window samples of TypeScript commit files:
#                          every row of 45 windows, and the rows with a comparison of 255 more)
#   2. leq_prs.py          leq-prs.jsonl (pull_request rows of the sampled PRs: agent label,
#                          state, merge time, repository): those that add a check first, each
#                          group in a seeded random order
#
# Then, from the repo root: AIDEV_OUT=<out-dir> node research/corpus/scripts/leq-aidev.cjs
#
# Run: AIDEV_OUT=<out-dir> bash leq_driver.sh   (or pass the directory as $1)
#      MINUTES (default 90) is the total budget; the pull gets the first 75% of it.
set -u
OUT="${1:-${AIDEV_OUT:?give the output directory as \$1 or AIDEV_OUT}}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="python3 -I -B -u"
START=$(date +%s)
BUDGET=$(( ${MINUTES:-90} * 60 ))
at () { echo $(( START + BUDGET * $1 / 100 )); }   # deadline at a percentage of the budget
mkdir -p "$OUT"

AIDEV_DEADLINE=$(at 75) $PY "$HERE/leq_pull.py" "$OUT" 2>> "$OUT/run-leq-pull.log"
AIDEV_DEADLINE=$(at 100) $PY "$HERE/leq_prs.py" "$OUT" 2>> "$OUT/run-leq-prs.log"
rm -f "$OUT/.hf-lock"

#!/bin/bash
# Runs the type-vs-interface pull from AIDev in the order it was run on 13 Dec 2026, each
# step resumable, each stopping cleanly at its deadline; rerun the driver to continue where
# it stopped. On 13 Dec 2026 it was started with TARGET_ROWS=20000 (82 windows), stopped
# after 26 windows and restarted with the default below, which extends the same seeded order
# (tvi_pull.py checks that); filenames_prs.py also ran by hand during the pull, on the rows
# pulled so far, and step 3 ran by hand, once during the pull and once after it.
#
#   1. tvi_pull.py         tvi-sample.jsonl (seeded sha-window sample of TypeScript commit
#                          files whose patch mentions "interface " or "type ")
#   2. filenames_prs.py    tvi-prs.jsonl (pull_request rows of the sampled PRs: agent label,
#                          state, merge time, repository), reused unchanged with PR_SOURCES
#                          and PR_OUT
#   3. tvi_finaldiff.py    tvi-finaldiff.jsonl (optional: read-only gh, the final diff of a
#                          hash-chosen subset of PRs); it needs tvi-new-decls.jsonl, which the
#                          first tvi-aidev.cjs run writes, so the driver skips it until then
#
# Then, from the repo root: AIDEV_OUT=<out-dir> node research/corpus/scripts/tvi-aidev.cjs
# (run it, rerun the driver for step 3, and run it again)
#
# Run: AIDEV_OUT=<out-dir> bash tvi_driver.sh   (or pass the directory as $1)
#      MINUTES (default 70) is the total budget; the pull gets the first 60% of it.
#      TARGET_ROWS (default 54000, about 221 sha windows) is the sample size.
set -u
OUT="${1:-${AIDEV_OUT:?give the output directory as \$1 or AIDEV_OUT}}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="python3 -I -B -u"
START=$(date +%s)
BUDGET=$(( ${MINUTES:-70} * 60 ))
export TARGET_ROWS="${TARGET_ROWS:-54000}"
at () { echo $(( START + BUDGET * $1 / 100 )); }   # deadline at a percentage of the budget
mkdir -p "$OUT"

AIDEV_DEADLINE=$(at 60) $PY "$HERE/tvi_pull.py" "$OUT" 2>> "$OUT/run-tvi-pull.log"
AIDEV_DEADLINE=$(at 100) PR_SOURCES=tvi-sample.jsonl PR_OUT=tvi-prs.jsonl \
  $PY "$HERE/filenames_prs.py" "$OUT" 2>> "$OUT/run-tvi-prs.log"
if [ -f "$OUT/tvi-new-decls.jsonl" ]; then
  AIDEV_DEADLINE=$(at 100) $PY "$HERE/tvi_finaldiff.py" "$OUT" 2>> "$OUT/run-tvi-finaldiff.log"
fi
rm -f "$OUT/.hf-lock"

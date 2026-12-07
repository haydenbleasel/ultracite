#!/bin/bash
# Runs the filenames pull from AIDev in the order it was run on 6 Dec 2026, each step
# resumable, and then writes pull-log.json. Every step stops cleanly at its deadline; rerun
# the driver to continue where it stopped.
#
#   1. filenames_added.py                added-sample.jsonl (seeded sha-window sample), run
#      alongside filenames_renames.py candidates (both share one datasets-server request
#      lock, so requests stay serial)
#   2. filenames_prs.py                  prs.jsonl (pull_request rows of the sampled PRs)
#   3. filenames_prfiles.py              pr-files.jsonl (all rows of a seeded PR subset)
#   4. filenames_renames.py select, then filenames_prs.py for the candidates' PRs
#      (rename-prs.jsonl)
#   5. filenames_dirs.py and filenames_renames.py fetch (read-only gh), side by side. On
#      6 Dec 2026 the dirs step ran with ELIGIBILITY=github, started while pr-files was
#      still running, because pr-files reached only a few dozen PRs
#   6. filenames_log.py                  pull-log.json
#
# Run: AIDEV_OUT=<out-dir> bash filenames_driver.sh   (or pass the directory as $1)
#      MINUTES (default 110) is the total budget; the steps get fixed shares of it.
set -u
OUT="${1:-${AIDEV_OUT:?give the output directory as \$1 or AIDEV_OUT}}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="python3 -I -B -u"
START=$(date +%s)
BUDGET=$(( ${MINUTES:-110} * 60 ))
at () { echo $(( START + BUDGET * $1 / 100 )); }   # deadline at a percentage of the budget
mkdir -p "$OUT"

AIDEV_DEADLINE=$(at 40) $PY "$HERE/filenames_renames.py" "$OUT" candidates 2>> "$OUT/run-renames.log" &
P1=$!
AIDEV_DEADLINE=$(at 30) $PY "$HERE/filenames_added.py" "$OUT" 2>> "$OUT/run-added.log"
AIDEV_DEADLINE=$(at 40) $PY "$HERE/filenames_prs.py" "$OUT" 2>> "$OUT/run-prs.log"
wait $P1
AIDEV_DEADLINE=$(at 75) $PY "$HERE/filenames_prfiles.py" "$OUT" 2>> "$OUT/run-prfiles.log"
$PY "$HERE/filenames_renames.py" "$OUT" select 2>> "$OUT/run-renames.log"
AIDEV_DEADLINE=$(at 80) PR_SOURCES=rename-candidates.jsonl PR_OUT=rename-prs.jsonl \
  $PY "$HERE/filenames_prs.py" "$OUT" 2>> "$OUT/run-prs.log"
ELIGIBILITY=${ELIGIBILITY:-github} AIDEV_DEADLINE=$(at 97) $PY "$HERE/filenames_dirs.py" "$OUT" 2>> "$OUT/run-dirs.log" &
P2=$!
AIDEV_DEADLINE=$(at 97) $PY "$HERE/filenames_renames.py" "$OUT" fetch 2>> "$OUT/run-renames.log"
wait $P2
NOTES_FILE=pull-notes.json $PY "$HERE/filenames_log.py" "$OUT" > /dev/null
rm -f "$OUT/.hf-lock"

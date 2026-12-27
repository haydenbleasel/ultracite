# The confirmed bugs, reduced

One small file per confirmed or probable bug in `results/loose-equality/history-labels.json`: the faulty check, with the operand typed the way the repo declared it in the commit before the fix. `leq-history-rules.cjs` runs the rules on them to see which would have reported the line.

The code is written for this folder. It keeps the shape of the check and its types, not the surrounding code.

# bench/

Measurement infrastructure. Slow, separate from the unit suite, and never run
as part of it — a metric is not a pass/fail assertion.

```
make bench          # the whole benchmark
./bench/fetch.sh    # acquire the corpora (idempotent)
```

`bench/corpora/` is fetched, never committed. `bench/reports/` is committed —
the numbers are the deliverable.

## Relationship to `eval/`

`eval/` came first and is narrower: McGill Billboard only, tonic accuracy and
modulation P/R, a 20% held-out split by id suffix. It is kept because the
tuning already recorded in DECISIONS.md was justified against it and those
numbers must stay reproducible.

`bench/` supersedes it for anything new. The decisive difference is that RS200
carries **two independent expert analyses of every song**, which makes an
inter-analyst ceiling computable. Billboard has one annotation per song and so
has no ceiling — you cannot tell "wrong" from "at the noise floor".

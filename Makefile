# Distonic — public source, published for review.
.PHONY: install test typecheck build dev corpus eval bench-fetch keybench capabilities

install:       ## clean install from the lockfile
	npm ci

test:          ## the unit and integration suite (vitest)
	npm test

typecheck:
	npm run typecheck

build:
	npm run build

dev:
	npm run dev

corpus:        ## fetch the McGill Billboard annotations (CC0) into eval/corpus/
	@./eval/fetch_corpus.sh

eval:          ## Billboard tonic accuracy, tuning split and held-out split
	@npx vite-node eval/run.ts

bench-fetch:   ## fetch RS200 (CC-BY-4.0) and Billboard into bench/corpora/
	@./bench/fetch.sh

keybench:      ## key accuracy on RS200 + Billboard, tuning and held-out, with error classes
	@npx tsx bench/keybench.ts

capabilities:  ## the whole-corpus key-detection capability measure
	@npx tsx bench/capabilities.ts

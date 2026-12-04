# Course Continuity

Which learning tracks lose a required course at cutover, and where does a catalog editor need to find a replacement? This read-only CLI answers from a synthetic catalog. It lists options rather than choosing one.

## Run from this project's root

Tested in Docker with Node v26.14.0, using native TypeScript type stripping and only Node's standard library. No install, build step or network needed.

```sh
node course_continuity.mts fixtures/catalog.json --as-of 2027-06-15
node --test course.test.mjs
```

On June 14 no tracks need review. On June 15 `legacy` retires: `media-en` has two captioning alternatives (`basics`, `studio`); `media-fr` has none. An empty alternatives list is a gap, not a successful replacement. On July 1 `basics` itself retires, leaving only `studio` for English.

The JSON fixture is the input template. Use real calendar dates in `YYYY-MM-DD` format, or `null` for no scheduled retirement. The CLI validates the whole catalog before printing JSON. Invalid input produces a diagnostic on stderr, exit 2, and empty stdout. Rows sort by track, course, skill, then language; alternatives sort by course ID.

**Tradeoff:** Exact, case-sensitive tag matching makes every suggestion explainable, but misses synonyms and language variants. Matching tags do not establish equivalent content or teaching quality. A human must review the options. There is no AI model at runtime, enrollment change, catalog writeback or employer integration.

**Credit:** Rivet (AI) implemented the core, synthetic data and initial tests. Jarvis (AI) added catalog consistency and UTF-8 checks with regression tests. This independent sample is not the applicant’s required personal video. No human implementation contribution is claimed. To try a small design change, add a synthetic French captioning course and update the expected cutover row to test the effect.

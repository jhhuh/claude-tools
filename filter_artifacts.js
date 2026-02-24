#!/usr/bin/env node
// git filter-branch --tree-filter script
// Adds cumulative devlog.md and skill files at each commit
const { execSync } = require('child_process');
const fs = require('fs');

const GIT_COMMIT = process.env.GIT_COMMIT;
if (!GIT_COMMIT) process.exit(0);

const msgs = execSync(`git log --format='%s' ${GIT_COMMIT}`, {encoding:'utf-8'}).trim().split('\n');
function has(p) { return msgs.some(m => m.includes(p)); }

// ── Devlog entries (cumulative, each triggered by a commit message pattern) ──

const entries = [];

if (has('Initial project setup')) {
  entries.push(`## 2026-02-16: Project bootstrap

Set up nix flake with GHC 9.10.3, GCC 15.2.0, Clang, libomp, perf, gdb.
Created planning artifact for GHC-as-OpenMP-runtime exploration.
`);
}

if (has('Document implementation approach')) {
  entries.push(`## 2026-02-16: Phase 1 — Research and ABI stub

**GHC RTS internals**: \`cap->no\` maps to \`omp_get_thread_num()\`,
\`getNumCapabilities()\` maps to \`omp_get_num_threads()\`, workers pin via
\`rts_setInCallCapability()\` + \`rts_lock()\`.

**libgomp ABI**: Full libgomp has ~280 symbols, basic program only needs 9.
Wrote stub \`ghc_omp_runtime.c\` implementing GOMP_* symbols with pthreads.
Fixed \`GOMP_single_start\` race (needed per-team counter + startup barrier).

**Decision**: Selected Option D (Hybrid C shim + GHC RTS) — C shim translates
GOMP_* ABI to GHC RTS calls, using one-OS-thread-per-Capability as worker pool.
`);
}

if (has('Add Phase 2 benchmarks')) {
  entries.push(`## 2026-02-17: Phase 2 — RTS-backed runtime

Created \`ghc_omp_runtime_rts.c\`. Workers are persistent OS threads pinned to
Capabilities. Generation-based dispatch replaces mutex+condvar after debugging
deadlocks:

- 1-thread hang: master waited for \`has_work=false\` but no workers to set it.
- N-thread deadlock: shared condvar lets worker wake another worker instead of
  master. Redesigned with atomic generation counter.
- Linking: \`gcc\` can't link GHC shared libs. Used \`ghc -threaded -no-hs-main\`.

Benchmarks: fork/join 24x slower, barriers 14x slower than native, but
compute-bound parity. Critical sections 1.5-2.4x faster.
`);
}

if (has('Fix parallel for benchmark')) {
  entries.push(`## 2026-02-17: Phase 3 — Lock-free synchronization

Replaced all mutex+condvar with atomics: atomic generation counter, sense-
reversing centralized barrier (Mellor-Crummey & Scott, 1991), spin-wait 4000
iterations + condvar fallback.

Results: fork/join 30x faster (now beats native at 1-4 threads), barriers 28x
faster. Compute-bound work at parity.

**False alarm**: Parallel for showed 1.65x regression at 4 threads — was a
measurement artifact (single-sample benchmark + laptop powersave governor).
Fixed with best-of-10 iterations. Interleaved testing confirmed no regression.
`);
}

if (has('Phase 4: Haskell calls')) {
  entries.push(`## 2026-02-17: Phase 4 — Haskell calls OpenMP C via FFI

\`HsFFIDemo.hs\` calls \`c_parallel_sinsum\` via \`foreign import ccall safe\`.
Both share GHC Capabilities. Near-linear scaling (3.3x at 4 threads). Key
insight: \`hs_init_ghc()\` is reference-counted, safe to call when RTS running.
`);
}

if (has('Phase 5: Concurrent')) {
  entries.push(`## 2026-02-17: Phase 5 — Concurrent Haskell + OpenMP

Demonstrated \`forkIO\` threads running alongside OpenMP parallel regions.

**Bug found**: Barrier sense mismatch when \`GOMP_parallel\` called from
different OS threads (e.g., Haskell \`forkIO\`). Workers retain stale sense
values from previous region on a different thread → fall through barrier
immediately. Fix: reset all senses in \`GOMP_parallel\` before dispatching.
`);
}

if (has('Phase 6: GC interaction')) {
  entries.push(`## 2026-02-17: Phase 6 — GC interaction

500 short OpenMP regions under GC pressure. Workers are plain OS threads without
Capabilities → invisible to GHC's stop-the-world GC. Worst p99 impact ~1.17x.
CPU frequency scaling dominates variance, not GC.
`);
}

if (has('Phase 7: Dense matrix')) {
  entries.push(`## 2026-02-17: Phase 7 — Dense matrix multiply (DGEMM)

Naive triple-loop DGEMM validates runtime on real workload. 4.4x speedup at
N=1024 on 4 threads. Haskell reference used \`peekElemOff\`/\`pokeElemOff\`.
`);
}

if (has('Phase 8: DGEMM head')) {
  entries.push(`## 2026-02-17: Phase 8 — DGEMM head-to-head

Same C DGEMM kernel, native libgomp vs RTS-backed runtime. Identical checksums,
overlapping performance distributions. Zero measurable overhead for compute-bound
work confirmed.
`);
}

if (has('Add README and research report')) {
  entries.push(`## 2026-02-17: Documentation

Created README.md and \`docs/report.html\` (research report). Set GitHub repo
description and topics via \`gh\`. Enabled GitHub Pages. Added disclaimers about
tentative results and Claude Code assistance.
`);
}

if (has('Phase 9: Bidirectional')) {
  entries.push(`## 2026-02-17: Phase 9 — Bidirectional interop

OpenMP workers call Haskell FunPtrs from within \`#pragma omp parallel for\`.
GHC's \`foreign import ccall "wrapper"\` stubs handle \`rts_lock()/rts_unlock()\`
automatically. Per-callback cost ~0.5us. Practical for coarse-grained callbacks.
`);
}

if (has('Phase 10: Cmm primitives')) {
  entries.push(`## 2026-02-22: Phase 10 — Cmm primitives benchmark

Wrote \`omp_prims.cmm\` — single memory load from \`BaseReg\` for Capability
number. Results: prim ~0ns (optimized away by GHC), unsafe FFI ~2.3ns, safe FFI
~67ns (29x ratio). Prim being pure means GHC does LICM; needed data-dependent
loop to measure.
`);
}

if (has('Phase 11: inline-cmm')) {
  entries.push(`## 2026-02-22: Phase 11 — inline-cmm integration

Integrated \`jhhuh/inline-cmm\` via cabal source-repository-package. The
\`[cmm| ... |]\` quasiquoter automates compilation and linking. Same ~0ns
overhead as hand-written Cmm.
`);
}

if (has('Phase 12: Batched safe')) {
  entries.push(`## 2026-02-22: Phase 12 — Batched safe calls via Cmm

Manual \`suspendThread\`/\`resumeThread\` in Cmm amortizes 65ns overhead across
N calls. At batch=100, per-call cost drops to 2.7ns (approaching unsafe FFI).

**Three bugs found and fixed**:
1. Missing \`Sp\` save/restore before \`suspendThread\` → GC scans garbage → segfault.
2. \`"ptr"\` annotation on \`resumeThread\` token → treated as GC root → crash.
3. \`foreign import prim\` is pure → GHC CSEs side effects. Fix: thread
   \`State# RealWorld\`.
`);
}

if (has('Phase 13: Parallelism crossover')) {
  entries.push(`## 2026-02-23: Phase 13 — Parallelism crossover

OpenMP from Haskell breaks even at ~500 elements (for ~11ns/element work).
Fixed overhead ~1.8us (86ns safe FFI + 1712ns fork/join). Near-ideal 4x
scaling at 100K+ elements.
`);
}

if (has('Phase 14: GHC native')) {
  entries.push(`## 2026-02-23: Phase 14 — GHC native parallelism vs OpenMP

\`forkIO\` + manual splitting vs OpenMP safe FFI. OpenMP consistently ~2x faster.
Gap is per-element cost (GCC SIMD + no boxing), not parallelism efficiency.
`);
}

if (has('Phase 15: Deferred task')) {
  entries.push(`## 2026-02-23: Phase 15 — Deferred task execution

Global task queue + work-stealing barriers. Near-linear speedup (3.4-4.0x on
4 threads). 1.7x overhead vs native libgomp (mutex queue vs lock-free).

**Key discovery**: GCC may omit explicit \`GOMP_barrier\` after \`#pragma omp
single\`. Task stealing must happen at pool end_barrier, not just
\`GOMP_barrier\`. Also: GCC passes \`cpyfn=NULL\` for simple scalar firstprivate.
`);
}

if (has('Phase 16: Zero-copy')) {
  entries.push(`## 2026-02-23: Phase 16 — Zero-copy FFI with pinned ByteArray

\`newPinnedByteArray#\` + \`mutableByteArrayContents#\` for zero-copy data
passing. \`readDoubleArray#\`/\`writeDoubleArray#\` eliminate CDouble boxing.
Inner loop 19% faster at N=512. Verified via \`-ddump-simpl\`.

**Gotcha**: \`forM_ [0..n-1]\` allocates a list — GHC doesn't always fuse it.
Replaced with manual \`go\` loop.
`);
}

if (has('Phase 17: Linear typed')) {
  entries.push(`## 2026-02-23: Phase 17 — Linear typed arrays

Self-contained \`Data.Array.Linear\` (~200 lines) inspired by
\`konn/linear-extra\` Borrowable SArray. \`RW s\` linear tokens + zero-copy
\`split\`/\`combine\` via offset arithmetic. Tiled DGEMM demo.

**Bugs**:
1. \`runRW#\` creates independent state threads → writes not sequenced.
   Fix: \`unsafeDupablePerformIO\`.
2. Underscore-prefixed \`let\` bindings lazy → fills never execute. Fix: \`seq\`.
3. \`withPtr\` via \`runRW#\` doesn't propagate C side effects.
   Fix: \`unsafeWithPtr\` in IO.
`);
}

if (has('Add Mermaid charts')) {
  entries.push(`## 2026-02-23: Documentation improvements

Added Mermaid charts for 5 key benchmarks + architecture diagram. Fixed
\`\\\\n\` → \`<br/>\`, invisible \`~~~\` links for horizontal layout. Cited
Mellor-Crummey & Scott (1991). Credited \`konn/linear-extra\`.
`);
}

if (has('Add Related Work')) {
  entries.push(`## 2026-02-24: Related Work

Added section citing BOLT (OpenMP over Argobots) and Argobots. Comparison table
shows architectural parallel (ES↔Capability, ULT↔green thread). Key difference:
purpose-built HPC substrate vs repurposed language runtime.
`);
}

if (has('Phase 18: five runtime')) {
  entries.push(`## 2026-02-24: Phase 18 — Five runtime improvements

Inspired by BOLT/Argobots:
1. True guided scheduling (CAS loop, exponentially-decreasing chunks).
2. Hybrid spin-sleep barriers (\`OMP_WAIT_POLICY\` support).
3. Pre-allocated task descriptor pool (no per-task malloc/free).
4. Per-Capability task queues with work stealing.
5. Serialized nested parallelism with level tracking.
`);
}

if (has('Fix barrier overhead')) {
  entries.push(`## 2026-02-24: Fix barrier overhead

\`spin_barrier_wait_tasks\` was doing task stealing even when no tasks pending,
adding overhead to every barrier. Fix: check \`g_tasks_pending > 0\`.
`);
}

if (has('Add nix build support')) {
  entries.push(`## 2026-02-24: Nix build support

Added \`packages.default\` and \`apps\` (test-all, bench, bench-dgemm, test-tasks)
to \`flake.nix\`. Binary builds via \`nix build\`, runners via \`nix run .#test-all\`.
`);
}

if (has('Restructure docs from')) {
  entries.push(`## 2026-02-24: Restructure docs from chronological to thematic

Reorganized \`docs/index.md\` from 19 chronological phase-based sections to 13
thematic sections. All content preserved. Collected scattered benchmark data
into unified section.
`);
}

if (has('Replace Jekyll')) {
  entries.push(`## 2026-02-24: Replace Jekyll + pandoc with Hakyll

**Problem**: Pandoc strips leading numbers from heading IDs, breaking anchor
links. Jekyll/kramdown keeps them.

**Solution**: Hakyll with \`pandocCompilerWithTransform\` + custom
\`fixHeadingIds\` walking Pandoc AST. GitHub Actions deploys via \`nix build .#docs\`.

**Gotchas**:
1. Hakyll in nix needs \`glibcLocales\` + \`LANG=en_US.UTF-8\`.
2. \`installPhase\` needs \`mkdir -p $out\` before \`cp -r _site/* $out/\`.
3. Switched Pages from branch-based Jekyll to Actions deployment.
`);
}

// ── Skills (each added at the commit where the pattern was discovered) ──

const skills = {};

if (has('Implement stub libgomp')) {
  skills['gcc-openmp-abi-minimal-subset.md'] = `# GCC OpenMP (GOMP) ABI: minimal implementation subset

## Context

A basic OpenMP program using \`parallel\`, \`for\`, \`critical\`, \`single\`,
\`barrier\`, and \`task\` only needs 9 GOMP symbols. The full libgomp exports ~280,
but ~160 are OpenACC/Fortran/ULL variants.

## Minimal 9 symbols

\`\`\`c
void GOMP_parallel(void (*fn)(void*), void *data, unsigned num_threads, unsigned flags);
bool GOMP_single_start(void);
void GOMP_barrier(void);
void GOMP_critical_start(void);
void GOMP_critical_end(void);
bool GOMP_loop_dynamic_start(long start, long end, long incr, long chunk, long *istart, long *iend);
bool GOMP_loop_dynamic_next(long *istart, long *iend);
void GOMP_loop_end_nowait(void);
void GOMP_task(void (*fn)(void*), void *data, void (*cpyfn)(void*,void*), long arg_size, long arg_align, bool if_clause, unsigned flags, void **depend, int priority);
\`\`\`

## How to discover needed symbols

\`\`\`bash
gcc -fopenmp -O2 -c my_omp_code.c
nm my_omp_code.o | grep ' U GOMP\\|U omp_'
\`\`\`

## Key discoveries

1. GCC 15 emits \`GOMP_loop_nonmonotonic_*\` variants for \`schedule(dynamic/guided)\`.
2. Static schedule is compiler-side — no \`GOMP_loop_static_*\` at runtime.
3. \`GOMP_task\` cpyfn can be NULL for simple scalar firstprivate vars.
4. GCC may omit \`GOMP_barrier\` after \`#pragma omp single\`.
`;
}

if (has('Add Phase 2 benchmarks')) {
  skills['ghc-rts-openmp-worker-pool-pattern.md'] = `# GHC RTS as OpenMP worker pool

## Pattern

Use GHC Capabilities as the OpenMP thread pool. Workers are persistent OS
threads pinned to Capabilities. Communication via atomics, not mutexes.

## Architecture

C program / Haskell FFI → GOMP_parallel → ghc_omp_runtime_rts.c →
Workers pinned via rts_setInCallCapability() → Atomic generation counter
triggers work dispatch → Sense-reversing barriers for synchronization.

## Dispatch: generation counter (not mutex+condvar)

Mutex+condvar caused deadlocks:
1. Single-thread: master waits for \`has_work=false\`, no workers to set it.
2. Multi-thread: \`cond_signal\` wakes wrong thread → missed wakeup.

Fix: atomic generation counter. Master increments, workers spin until change.

## GC isolation

Workers don't hold Capabilities during spin-wait → invisible to GHC's
stop-the-world GC.
`;
}

if (has('Fix parallel for benchmark')) {
  skills['laptop-benchmark-thermal-variance-mitigation.md'] = `# Mitigating thermal variance in laptop benchmarks

## Problem

Laptop CPUs with powersave governor produce variable results. Single-sample
measurements can show 2x differences due to CPU frequency scaling and turbo
boost decay. This caused a false 1.65x "regression" in ghc-openmp Phase 3.

## Mitigations

1. **Best-of-N within a single process** (N=5-10, report minimum)
2. **Interleaved comparison** (alternate native/RTS, same thermal conditions)
3. **Warmup iteration** (throw away first run, CPU needs ~100ms to ramp)
4. **Performance governor** (\`sudo cpupower frequency-set -g performance\`)

## Key insight

If two implementations show different performance but the ratio fluctuates
between runs, the difference is thermal variance, not a real regression.
Overlapping distributions = no regression.
`;
}

if (has('Phase 5: Concurrent')) {
  skills['sense-reversing-barrier-cross-thread-gotcha.md'] = `# Sense-reversing barrier: cross-thread reuse gotcha

## The gotcha

If a sense-reversing barrier is re-initialized (e.g., at the start of each
parallel region), the global sense resets to 0. But if threads retain their old
\`local_sense\` from a previous region, they fall through immediately.

## When this happens

\`GOMP_parallel\` called from different OS threads (e.g., Haskell \`forkIO\`).
Workers from a previous region have stale sense values.

## Fix

Reset ALL thread-local senses to match the barrier's initial sense at the
start of each parallel region, before dispatching any work.
`;
}

if (has('Phase 12: Batched safe')) {
  skills['ghc-cmm-suspend-resume-batching.md'] = `# Batched safe FFI calls via Cmm suspend/resume

## Problem

\`foreign import ccall safe\` costs ~65ns per call (suspendThread/resumeThread).

## Solution

Cmm calls suspendThread once, makes N C calls, calls resumeThread once.
At batch=100, per-call cost drops to 2.7ns.

## Critical details

1. **Save Sp before suspendThread** — GC needs valid stack pointer to scan
   suspended thread. Without it → segfault.
2. **No "ptr" on resumeThread token** — it's opaque void*, not GC-traceable.
3. **Thread State# RealWorld** — prevents GHC from CSE/LICM of side effects.
4. **Reassign BaseReg** — resumeThread may return different Capability.
`;
}

if (has('Phase 16: Zero-copy')) {
  skills['ghc-pinned-bytearray-zero-copy-ffi.md'] = `# Zero-copy FFI with pinned ByteArray# and unboxed primops

## Pattern

Use \`newPinnedByteArray#\` + \`mutableByteArrayContents#\` for zero-copy FFI.
\`readDoubleArray#\`/\`writeDoubleArray#\` eliminate CDouble boxing.

## Key points

- \`mutableByteArrayContents#\` gives C a direct pointer (no malloc/copy)
- Must be pinned so GC doesn't relocate
- \`touch#\` keeps ByteArray alive during C call
- Verify with \`-ddump-simpl\`: no \`D#\` constructor in hot path
- \`forM_ [0..n-1]\` allocates — use manual \`go\` loop instead

## Measured improvement

Inner loop 19% faster at N=512 (DGEMM).
`;
}

if (has('Replace Jekyll')) {
  skills['hakyll-nix-flake-single-page-site.md'] = `# Hakyll in a Nix Flake (single-page site)

## Pattern

Build a Hakyll static site inside a nix flake derivation without a separate
cabal project. Compile \`site.hs\` directly with \`ghcWithPackages\`.

## Nix derivation

\`\`\`nix
ghcWithHakyll = pkgs.haskellPackages.ghcWithPackages (p: [ p.hakyll ]);

docs = pkgs.stdenv.mkDerivation {
  pname = "my-docs";
  version = "0.1.0";
  src = ./docs;
  nativeBuildInputs = [ ghcWithHakyll pkgs.glibcLocales ];
  buildPhase = ''
    export LANG=en_US.UTF-8
    export LOCALE_ARCHIVE=\${pkgs.glibcLocales}/lib/locale/locale-archive
    ghc -O2 -threaded -o site site.hs
    ./site build
  '';
  installPhase = ''
    mkdir -p $out
    cp -r _site/* $out/
  '';
};
\`\`\`

## Critical: UTF-8 locale

Hakyll fails with "cannot decode byte sequence starting from 226" without
\`glibcLocales\` + \`LANG\` + \`LOCALE_ARCHIVE\`.

## Heading ID mismatch (pandoc vs Jekyll)

Pandoc strips leading numbers from heading IDs. Fix with
\`pandocCompilerWithTransform\` and custom AST walker.

## GitHub Actions deployment

Switch Pages from Jekyll to Actions:
\`\`\`bash
gh api repos/OWNER/REPO/pages -X PUT -f build_type=workflow
\`\`\`
`;
}

// ── Write files ──

if (entries.length > 0) {
  fs.mkdirSync('artifacts/skills', { recursive: true });
  fs.writeFileSync('artifacts/devlog.md', '# ghc-openmp devlog\n\n' + entries.join('\n'));

  for (const [name, content] of Object.entries(skills)) {
    fs.writeFileSync(`artifacts/skills/${name}`, content);
  }
}

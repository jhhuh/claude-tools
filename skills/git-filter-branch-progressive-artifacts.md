# Rewriting git history with progressive artifact content

## Problem

A project's devlog and skill files were created retroactively. The git history
needs to be rewritten so these artifacts grow consistently through history —
each commit should only contain entries for what was known at that point.

## Approach: git filter-branch --tree-filter

Write a node script that:
1. Reads `GIT_COMMIT` env var (set by filter-branch)
2. Gets all ancestor commit messages via `git log --format=%s $GIT_COMMIT`
3. Checks which trigger patterns have been seen in ancestors
4. Writes cumulative devlog.md and appropriate skill files

```bash
FILTER_BRANCH_SQUELCH_WARNING=1 \
git filter-branch -f --tree-filter 'node /tmp/filter.js' -- --all
```

## Script structure

```javascript
const msgs = execSync(`git log --format='%s' ${process.env.GIT_COMMIT}`,
  {encoding:'utf-8'}).trim().split('\n');

function has(p) { return msgs.some(m => m.includes(p)); }

const entries = [];
if (has('Phase 3:')) entries.push(`## Phase 3 entry...`);
// ... cumulative entries

fs.mkdirSync('artifacts/skills', {recursive: true});
fs.writeFileSync('artifacts/devlog.md', header + entries.join('\n'));
```

## Key details

- `GIT_COMMIT` refers to the ORIGINAL commit hash (still valid during filter).
- `git log $GIT_COMMIT` returns all ancestors including the current commit.
- tree-filter operates on each commit's ORIGINAL tree, not the rewritten parent.
  So each commit needs the full cumulative content written independently.
- Use unique substrings for triggers (e.g., "Phase 12: Batched" not "Phase 12"
  which could match "Phase 12" inside "Phases 12-15").
- Commit hashes referenced in devlog entries will be invalidated — use
  descriptive text instead.

## After rewriting

```bash
# Clean up backup refs
git for-each-ref --format='%(refname)' refs/original/ | \
  while read ref; do git update-ref -d "$ref"; done

# Force push
git push --force origin master
```

## Performance

50 commits took ~4 seconds. tree-filter is slower than index-filter but
simpler to write since you work with actual files.

## Gotcha: untracked files

If the working directory has untracked files that the filter creates in the
tree, git may error with "would be overwritten by merge". Move untracked
files out of the way before running.

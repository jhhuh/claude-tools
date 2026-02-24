# Extracting information from Claude Code session files

## Problem

Claude Code session files (`.jsonl` in `~/.claude/projects/<project-dir>/`)
can be very large (6-27MB). Reading them directly into context blows the
context window immediately. But they contain valuable history of decisions,
dead ends, and debugging sessions.

## Session file location

```
~/.claude/projects/-<path-with-dashes>/<session-uuid>.jsonl
```

Path encoding: slashes become dashes, e.g. `/home/user/proj/foo` →
`-home-user-proj-foo`.

## JSONL format

Each line is a JSON object with a `type` field:
- `"user"` — user message (`.message.content` is string or array of `{type, text}`)
- `"assistant"` — assistant message (same content structure)
- `"system"` — system prompt
- `"progress"` — tool execution progress
- `"file-history-snapshot"` — file backup metadata

## Extraction tool

`extract_session.js` (requires only `node`, no python):

```
node extract_session.js <file.jsonl> [--summaries-only] [--user-only] [--max-chars N]
```

## Workflow

1. **List sessions**: `ls -la ~/.claude/projects/<project>/` — sort by size.
2. **Quick scan** (user messages only):
   ```
   node extract_session.js <file> --user-only --max-chars 200
   ```
3. **Full conversation** (truncated per message):
   ```
   node extract_session.js <file> --max-chars 300
   ```
4. **Pipe to file** for reading with offset/limit:
   ```
   node extract_session.js <file> > /tmp/session_extract.txt
   ```

## Key insight

`--user-only` is the fastest way to understand what happened in a session.
User messages are "chapter headings" — they reveal task flow, steering changes,
and context continuations without the noise of tool calls.

## Gotchas

- `jq` can also parse these but is slower on 27MB files and harder to filter
  content arrays.
- Session files in `tool-results/` subdirectories are JSON (not JSONL). Use
  `jq -r '.[0].text'` to extract.
- `file-history-snapshot` entries contain backup metadata, not conversation flow.

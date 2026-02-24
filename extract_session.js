#!/usr/bin/env node
// Extract conversation flow from Claude Code JSONL session files.
// Usage: node extract_session.js <file.jsonl> [--summaries-only] [--user-only] [--max-chars N]
//
// Outputs human-readable conversation with role prefixes:
//   USER: <message>     ASST: <message>     SUMMARY: <text>
//
// Tool calls and tool results are omitted to keep output compact.
// Text is truncated per-message to --max-chars (default 400).

const fs = require('fs');

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--'));
const summariesOnly = args.includes('--summaries-only');
const userOnly = args.includes('--user-only');
const maxCharsArg = args.indexOf('--max-chars');
const maxChars = maxCharsArg >= 0 ? parseInt(args[maxCharsArg + 1]) : 400;

if (!file) {
  console.error('Usage: node extract_session.js <file.jsonl> [--summaries-only] [--user-only] [--max-chars N]');
  process.exit(1);
}

const data = fs.readFileSync(file, 'utf-8');
const lines = data.split('\n').filter(l => l.trim());

for (const line of lines) {
  let obj;
  try { obj = JSON.parse(line); } catch { continue; }

  const type = obj.type;

  if (type === 'summary') {
    const text = (obj.summary || '').slice(0, 2000);
    console.log(`\n=== SUMMARY ===\n${text}\n`);
    continue;
  }

  if (summariesOnly) continue;

  function extractText(content) {
    if (!content) return '';
    if (typeof content === 'string') return content.slice(0, maxChars);
    if (Array.isArray(content)) {
      return content
        .filter(c => c && c.type === 'text')
        .map(c => (c.text || '').slice(0, maxChars))
        .join('\n');
    }
    return '';
  }

  if (type === 'user') {
    const text = extractText(obj.message?.content || obj.message);
    if (text && !text.startsWith('<local-command') && !text.startsWith('<command-name>') && !text.startsWith('<local-command-stdout>')) {
      console.log(`USER: ${text}`);
    }
  } else if (type === 'assistant' && !userOnly) {
    const text = extractText(obj.message?.content || obj.message);
    if (text) {
      console.log(`ASST: ${text}`);
    }
  }
}

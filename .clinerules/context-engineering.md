# Context Engineering & Token Hygiene Rules

## Core Principle
Keep what you learned, not everything you saw. Never let raw tool outputs, search dumps, or verbose logs accumulate in conversation history.

## Persistent Working State
Maintain two lightweight files in `.cline/`:
1. `.cline/brief.md` — Active task goal, constraints, and definition of done (keep under 300 tokens).
2. `.cline/notes.md` — Distilled, one-line factual findings (target <= 100 tokens per entry).

### Note Format (Strict)
Each note must be a single dense line containing: `[TAG] Location/Symbol — Fact or Decision`.
- Good: `[BUG] RunicCompiler.cs:214 — JERA delay queue cleared before BFS injection.`
- Good: `[FACT] ChunkShuffler.cs:88 — Pinning checks L0 OTHALA + FuelType.Crown.`
- Bad: Pasting stack traces, full functions, or multi-paragraph summaries.

## Execution Loop (Read Once -> Distill -> Move On)
1. **Minimize Raw Input:**
   - Scope searches to specific folders/extensions.
   - Read targeted line ranges instead of whole large files when line numbers are known.
   - Filter test/build commands to show only failures or the final summary (never dump full passing logs).
2. **Distill Immediately:**
   - After any search, file read, or test run that reveals a root cause, contract, or decision, immediately append 1 concise line to `.cline/notes.md`.
   - Never echo raw tool output back into your chat explanation.
3. **Prune Stale Notes:**
   - When a bug is fixed or a hypothesis is disproven, replace the old note with a single `[DONE]` line or delete obsolete scratch notes so `.cline/notes.md` stays compact.

## Context Window Guardrails (Prevent Quadratic Bloat)
- Monitor task length and context usage.
- After completing a sub-milestone OR after ~10–12 heavy tool calls (or when context exceeds ~25k tokens):
  1. Sync `.cline/brief.md` (remaining steps) and `.cline/notes.md` (key findings).
  2. Explicitly pause and recommend running `/newtask` (or `/smol`) so the next step starts with a clean window containing only the Brief + Distilled Notes.

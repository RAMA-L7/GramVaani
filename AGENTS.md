# GramVaani Agent Instructions

## Scope

This file gives instructions for AI agents that work in this repository. Follow it with the repository safety rules in `README.md`, `docs/DECISIONS_AND_ASSUMPTIONS.md`, and `research/instruments/OUTSTANDING_BLOCKER_REGISTER.md`.

## Controlled English (ASD-STE100)

This project adopts two ASD-STE100-related skills. Use the skill that matches the reader and the risk.

### `simple-english` (human-readable technical writing)

- **Skill:** `.agents/skills/simple-english/SKILL.md` (installed by `npx skills add AminBlg/SimpleEnglish`)
- **Use for:** documentation, READMEs, runbooks, procedures, error messages, release notes, incident reports, API guides, and agent instructions for human readers.
- **Mode:** Plain by default. Use Strict mode only when the user asks for STE, ASD-STE100, or compliance.

### `asd-ste100` (disambiguation for machine/agent parsing)

- **Skill:** `.agents/skills/asd-ste100/SKILL.md` (installed by `npx skills add danyuchn/asd-ste100-skill`)
- **Use for:** tool descriptions, error messages, inter-agent instructions, system prompts, status reports, and other text where a wrong reading has a real cost.
- **Mode:** Strict for procedures/tool/error/agent text; STE-flavored for explanatory prose when requested.

### Project rules

- **Do not use either skill for:** marketing copy, blog voice, or persuasive writing.
- **Keep facts explicit:** do not remove required warnings, consent/safeguarding constraints, research status, or "not authorized / not official / not submitted / experimental" labels to make text shorter.
- **Preserve technical content:** keep code, identifiers, commands, paths, quoted errors, product names, and measured evidence unchanged unless the user asks to change them.
- **When writing or rewriting in-scope docs:** use short sentences, active voice, simple tenses, condition before command, defined technical terms, and no AI slop. Keep modality/hedges where they carry meaning.
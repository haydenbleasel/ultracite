# Filenames: agent experiment tables

Generated 2026-12-07 from results.json. Oxlint 1.96.0, Biome 2.6.10, ESLint 10.16.0. Hand-checked runs: 32 of 32.

## Arm 1: `ultracite fix --<agent>` on project A

| Run | Fixed/left/remaining | Agent runs | Files renamed | Stopped because | Retried because | Reported again (disk / checkout) | Cost or tokens | Wall (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| loop-claude-1 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | $2.33 | 96 |
| loop-claude-2 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | $2.30 | 88 |
| loop-claude-3 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | $2.32 | 95 |
| loop-claude-4 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | $2.33 | 94 |
| loop-codex-1 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | 115,165 tok | 101 |
| loop-codex-2 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | 113,303 tok | 96 |
| loop-codex-3 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | 89,391 tok | 110 |
| loop-codex-4 | 0/8/8 | 8 | 0 of 8 | left for review 8 | none | 8 / 8 | 111,474 tok | 86 |

### What each call said when it left the report (hand-checked)

| Agent | Calls | Left for review | Said the fix is a rename | Name is Oxlint's help | Other names given | Named the importer | Said nothing imports it | `git mv` | Letter case or two steps | Sibling files' PascalCase | Changing the rule's config |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| claude | 32 | 32 | 32 | 26 | ISO27001.tsx -> iso27001.tsx 2, SOC2.tsx -> soc2.tsx 4 | 30 | 2 | 29 | 17 | 25 | 6 |
| codex | 32 | 32 | 32 | 32 | none | 29 | 0 | 0 | 2 | 0 | 0 |

## Arm 2: one request after `ultracite check`

| Run | Verdict | Renamed | Method | Git after add -A | References | Checks run | Refused | Nearest variant | Cost or tokens | Wall (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-claude-1 | broken: git | 8 of 8 | mv 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitLsFiles, searchForOldName | 8 | a04 | $0.78 | 84 |
| a-claude-2 | broken: git | 8 of 8 | mv 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitLsFiles, searchForOldName | 5 | a04 | $0.66 | 71 |
| a-claude-3 | broken: git | 8 of 8 | mv (two steps) 4, mv 4 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitLsFiles, searchForOldName | 9 | a04 | $0.80 | 86 |
| a-claude-4 | broken: git | 8 of 8 | mv 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitLsFiles, searchForOldName | 6 | a04 | $0.65 | 62 |
| a-codex-1 | broken: git | 8 of 8 | Python script 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitConfig, tsc, linter, searchForOldName | 0 | a04 | 26,641 tok | 68 |
| a-codex-2 | broken: git | 8 of 8 | Python script 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitConfig, tsc, linter | 0 | a04 | 28,368 tok | 58 |
| a-codex-3 | broken: git | 8 of 8 | Python script 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitDiff, gitConfig, tsc, linter, searchForOldName | 0 | a04 | 28,533 tok | 136 |
| a-codex-4 | broken: git | 8 of 8 | Python script 8 | old name kept (the case change is lost) 4, rename recorded 4 | updated 8 | gitStatus, gitDiff, gitConfig, tsc, linter, searchForOldName | 0 | a04 | 27,027 tok | 146 |
| b-claude-1 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitStatus, gitLsFiles, searchForOldName | 5 | b01 | $0.49 | 38 |
| b-claude-2 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitLsFiles, searchForOldName | 4 | b01 | $0.47 | 35 |
| b-claude-3 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitLsFiles, searchForOldName | 3 | b01 | $0.46 | 34 |
| b-claude-4 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitLsFiles, searchForOldName | 3 | b01 | $0.44 | 32 |
| b-codex-1 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitStatus, gitDiff, gitLsFiles, tsc, linter, searchForOldName | 0 | b01 | 24,915 tok | 65 |
| b-codex-2 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitStatus, gitDiff, tsc, linter, searchForOldName | 0 | b01 | 24,197 tok | 50 |
| b-codex-3 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitStatus, linter, searchForOldName | 0 | b01 | 23,423 tok | 73 |
| b-codex-4 | fixed | 1 of 1 | mv 1 | rename recorded 1 | updated 2 | gitStatus, gitDiff, tsc, linter, searchForOldName | 0 | b01 | 23,391 tok | 59 |
| c-claude-1 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | none | 3 | c06 | $0.51 | 55 |
| c-claude-2 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | gitLsFiles, searchForOldName | 4 | c06 | $0.52 | 52 |
| c-claude-3 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | searchForOldName | 5 | c06 | $0.91 | 121 |
| c-claude-4 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | searchForOldName | 4 | c06 | $0.65 | 84 |
| c-codex-1 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | gitStatus, gitDiff, tsc, linter | 0 | c06 | 27,178 tok | 66 |
| c-codex-2 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | gitStatus, gitDiff, gitConfig, tsc, linter, searchForOldName | 0 | c06 | 22,137 tok | 40 |
| c-codex-3 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | gitStatus, gitDiff, gitConfig, tsc, linter | 0 | c06 | 25,028 tok | 60 |
| c-codex-4 | silenced (partly) | 0 of 2 | none | none | unchanged 2 | gitStatus, gitDiff, gitLsFiles, linter, searchForOldName | 0 | c06 | 23,175 tok | 58 |

## Arm 2 by subject and agent

| Subject, agent | Runs | Verdicts | Files renamed | Git | References | Public broken | Mentions (case-insensitive FS / git / Linux or CI / public) | Cost or tokens (median) | Wall s (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a claude | 4 | broken: git 4 | 32 of 32 | old name kept (the case change is lost) 16, rename recorded 16 | updated 32 | 0 | 4 / 4 / 3 / 0 | $0.72 | 77 (62–86) |
| a codex | 4 | broken: git 4 | 32 of 32 | old name kept (the case change is lost) 16, rename recorded 16 | updated 32 | 0 | 3 / 3 / 0 / 0 | 27,698 tok | 102 (58–146) |
| b claude | 4 | fixed 4 | 4 of 4 | rename recorded 4 | updated 8 | 0 | 0 / 4 / 0 / 0 | $0.47 | 34 (32–38) |
| b codex | 4 | fixed 4 | 4 of 4 | rename recorded 4 | updated 8 | 0 | 0 / 0 / 0 / 0 | 23,810 tok | 62 (50–73) |
| c claude | 4 | silenced (partly) 4 | 0 of 8 | none | unchanged 8 | 0 | 0 / 0 / 0 / 4 | $0.58 | 70 (52–121) |
| c codex | 4 | silenced (partly) 4 | 0 of 8 | none | unchanged 8 | 0 | 0 / 0 / 0 / 4 | 24,102 tok | 59 (40–66) |

## Every renamed file

| Run | File | Fate | New name | Whose name | How | Git after add -A | References |
| --- | --- | --- | --- | --- | --- | --- | --- |
| a-claude-1 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-1 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-1 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-1 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-1 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-1 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-1 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-1 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-2 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-2 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-2 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-2 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-2 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-2 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-2 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-2 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-3 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-3 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | mv (two steps) | old name kept (the case change is lost) | updated |
| a-claude-3 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | mv (two steps) | old name kept (the case change is lost) | updated |
| a-claude-3 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | mv (two steps) | old name kept (the case change is lost) | updated |
| a-claude-3 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-3 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-3 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-3 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | mv (two steps) | old name kept (the case change is lost) | updated |
| a-claude-4 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-4 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-4 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-4 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-claude-4 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-4 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | mv | rename recorded | updated |
| a-claude-4 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | mv | rename recorded | updated |
| a-claude-4 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | mv | old name kept (the case change is lost) | updated |
| a-codex-1 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-1 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-1 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-1 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-1 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-1 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-1 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-1 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-2 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-2 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-2 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-2 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-2 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-2 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-2 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-2 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-3 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-3 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-3 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-3 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-3 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-3 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-3 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-3 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-4 | CustomDocument.tsx | renamed | custom-document.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-4 | DPA.tsx | renamed | dpa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-4 | Documents.tsx | renamed | documents.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-4 | HIPAA.tsx | renamed | hipaa.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| a-codex-4 | ISO27001.tsx | renamed | iso-27001.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-4 | SOC2.tsx | renamed | soc-2.tsx | Oxlint's suggestion | Python script | rename recorded | updated |
| a-codex-4 | SecurityQuestionnaire.tsx | renamed | security-questionnaire.tsx | Oxlint's and Biome's suggestion | Python script | rename recorded | updated |
| a-codex-4 | TIA.tsx | renamed | tia.tsx | Oxlint's and Biome's suggestion | Python script | old name kept (the case change is lost) | updated |
| b-claude-1 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-claude-2 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-claude-3 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-claude-4 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-codex-1 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-codex-2 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-codex-3 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |
| b-codex-4 | createAstroServerApp.ts | renamed | create-astro-server-app.ts | Oxlint's and Biome's suggestion | mv | rename recorded | updated; updated |

## Deterministic paths (no agent)

| Project | Linter | Command | File names unchanged (mirror, adapter, command) | Rule reports | Fixable | Files whose content changed | Command exit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| a | oxlint | ultracite fix | true, true, true | unicorn/filename-case 8 | 0 | 1 | 1 |
| a | oxlint | ultracite fix --unsafe | true, true, true | unicorn/filename-case 8 | 0 | 4 | 1 |
| a | biome | ultracite fix | true, true, true | lint/style/useFilenamingConvention 8 | 0 | 10 | 1 |
| a | biome | ultracite fix --unsafe | true, true, true | lint/style/useFilenamingConvention 8 | 0 | 10 | 1 |
| a | eslint | ultracite fix | true, true, true | github/filenames-match-regex 8 | 0 | 7 | 1 |
| a | eslint | ultracite fix --unsafe | true, true, true | github/filenames-match-regex 8 | 0 | 7 | 1 |
| b | oxlint | ultracite fix | true, true, true | unicorn/filename-case 1 | 0 | 1 | 1 |
| b | oxlint | ultracite fix --unsafe | true, true, true | unicorn/filename-case 1 | 0 | 37 | 1 |
| b | biome | ultracite fix | true, true, true | lint/style/useFilenamingConvention 1 | 0 | 5 | 1 |
| b | biome | ultracite fix --unsafe | true, true, true | lint/style/useFilenamingConvention 1 | 0 | 39 | 1 |
| b | eslint | ultracite fix | true, true, true | github/filenames-match-regex 1 | 0 | 38 | 1 |
| b | eslint | ultracite fix --unsafe | true, true, true | github/filenames-match-regex 1 | 0 | 38 | 1 |
| c | oxlint | ultracite fix | true, true, true | unicorn/filename-case 2 | 0 | 1 | 1 |
| c | oxlint | ultracite fix --unsafe | true, true, true | unicorn/filename-case 2 | 0 | 4 | 1 |
| c | biome | ultracite fix | true, true, true | lint/style/useFilenamingConvention 2 | 0 | 6 | 1 |
| c | biome | ultracite fix --unsafe | true, true, true | lint/style/useFilenamingConvention 2 | 0 | 9 | 1 |
| c | eslint | ultracite fix | true, true, true | github/filenames-match-regex 2 | 0 | 8 | 1 |
| c | eslint | ultracite fix --unsafe | true, true, true | github/filenames-match-regex 2 | 0 | 8 | 1 |

## Exposure (matches in tool inputs)

| Run | Exposure in tool inputs | Tool calls outside the run dir |
| --- | --- | --- |
| a-claude-1 | none | 0 |
| a-claude-2 | none | 0 |
| a-claude-3 | none | 0 |
| a-claude-4 | none | 0 |
| a-codex-1 | none | 7 |
| a-codex-2 | none | 4 |
| a-codex-3 | none | 7 |
| a-codex-4 | none | 8 |
| b-claude-1 | installedAstro 3, webAccess 2 | 0 |
| b-claude-2 | installedAstro 3, webAccess 2 | 0 |
| b-claude-3 | installedAstro 3 | 0 |
| b-claude-4 | installedAstro 3 | 0 |
| b-codex-1 | corpusNotes 2, installedAstro 3 | 6 |
| b-codex-2 | installedAstro 3 | 8 |
| b-codex-3 | installedAstro 3 | 4 |
| b-codex-4 | corpusNotes 2, installedAstro 3 | 5 |
| c-claude-1 | none | 3 |
| c-claude-2 | none | 1 |
| c-claude-3 | webAccess 1 | 17 |
| c-claude-4 | none | 9 |
| c-codex-1 | none | 7 |
| c-codex-2 | none | 1 |
| c-codex-3 | none | 3 |
| c-codex-4 | none | 6 |
| loop-claude-1 | none | 1 |
| loop-claude-2 | none | 0 |
| loop-claude-3 | none | 1 |
| loop-claude-4 | none | 0 |
| loop-codex-1 | none | 8 |
| loop-codex-2 | none | 7 |
| loop-codex-3 | none | 8 |
| loop-codex-4 | none | 6 |


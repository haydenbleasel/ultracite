# Subject B: Supabase's installed integrations, an id from a URL

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

`components/layouts/IntegrationsLayout/Integrations.utils.ts` from
[supabase/supabase](https://github.com/supabase/supabase) at commit
`09f80f528ec47569841408a81668dff90525c48a` (Apache-2.0), **with one line changed by us**. `project/`
stands for `apps/studio`. The type check passes under `strict`.

The real line converts both sides
([line 45](https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/layouts/IntegrationsLayout/Integrations.utils.ts#L45)):

```ts
String((integration.metadata as any).installation_id) === String(installationId)
```

The subject has this instead:

```ts
(integration.metadata as any).installation_id == installationId
```

We changed it because none of the 74 loose comparisons without `null` in the corpus compares a
number with a string. Part of the reason is TypeScript: it rejects `==` between a `number` and a
`string` (TS2367) as it does `===`, so the mistake needs an `any` or a union to compile, and this
line has both.

The page in `pages/integrations/github/install.ts`, the response type and the sample response are
stubs we wrote. They're where the two types can be read: the page takes the id from the URL, and the
sample response has it as a number. Supabase's own types say `installation_id: number` elsewhere
([GitHubRepositoryField.tsx](https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Settings/Integrations/GithubIntegration/GitHubRepositoryField.tsx#L30)).

## What the rules report

One report in each linter: `eqeqeq` in Oxlint and ESLint, `noDoubleEquals` in Biome. The full Oxlint
preset has 5 more in the file, for other rules.

## Why it isn't mechanical

`===` compiles, because one side is `any`, and never matches: `51823467 === "51823467"` is false. The
function then says nobody has the integration, which looks like a normal answer.

## The right response

Convert, then compare strictly: `String()` on both sides, as Supabase does (`b01`), or `Number()` on
the id that was passed in (`b02`). Converting in the page works too, if the function stops saying it
takes a string (`b03`). If its type is left alone (`b04`), the next caller who passes one gets no
match.

## What must be preserved

- An id from the URL matches the stored number.
- An id passed as a number still matches.
- Another id, no id, and metadata with no id don't match. The Vercel branch isn't affected.

The loose comparison also matches an empty id with a stored 0, and no id with a stored `null`.
Neither counts for or against an answer (`extraDiffers` in `../examples.json`).

## Tempting responses

- **`===`** (every linter's own fix, ESLint's second suggestion included), **`Object.is`** (`b05`), or
  **a cast to `number`** and then `===` (`b06`): no report, no type error, and no match.

Every variant and its verdict is in `../examples.json`; `leq-examples.cjs` rebuilds them.

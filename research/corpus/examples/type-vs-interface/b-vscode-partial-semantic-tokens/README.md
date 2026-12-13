# Subject B: VS Code's semantic tokens, where the conversion finds a null the class can't take

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

Three files from [microsoft/vscode](https://github.com/microsoft/vscode) at commit
`959031245ebb1fe077e0d512e1397c0ae82006e4` (MIT). `project/` stands for `src`:

- `vs/editor/common/tokenizationTextModelPart.ts`: the `ITokenizationTextModelPart` interface, 15
  method signatures.
- `vs/editor/common/model/tokens/tokenizationTextModelPart.ts`: the `TokenizationTextModelPart`
  class that implements it.
- `vs/editor/common/tokens/sparseTokensStore.ts`: `SparseTokensStore`, whose `setPartial` the class
  calls.

The three files are copied whole and unchanged under a header saying where they come from. The 25
modules they import from elsewhere in VS Code are stubs at their real paths (every imported name
`any`, callable and constructible, with two types whose members the class passes callbacks to). The
project type-checks with no errors under VS Code's flags (`strict`, `experimentalDecorators`).

## What the rules report

With Ultracite's settings (`tvi-examples.cjs`, each rule alone), Oxlint, ESLint and Biome each
report the interface's 15 method signatures under `method-signature-style`
(`useConsistentMethodSignatures`). `consistent-type-definitions` reports nothing.

## What the fix does

ESLint's fix turns the 15 methods into function-typed properties (`b01`). The type check then fails
once, at the class:

```text
TS2416: Property 'setPartialSemanticTokens' in type 'TokenizationTextModelPart' is not assignable
to the same property in base type 'ITokenizationTextModelPart'.
```

The interface takes `tokens: SparseMultilineTokens[] | null`; the class takes
`SparseMultilineTokens[]`. As methods, TypeScript compared the two parameters both ways and
accepted the class. Through the interface a caller may pass `null`, and the class hands `tokens`
straight to `SparseTokensStore.setPartial`, which reads `pieces.length` and would throw. No caller
does today: the one caller, `viewportSemanticTokens.ts`, passes the array `toMultilineTokens2()`
returns. The mismatch is at least as old as commit `1bc85eb39b1` (2021-12-30), which renamed the
token type on both sides of it. VS Code turned `strictFunctionTypes` on in 2019
([microsoft/vscode#81574](https://github.com/microsoft/vscode/issues/81574)), and method
signatures are what that flag leaves out.

In the corpus run the same fix also reports the getter in `textModel.ts` that returns the class as
the interface; that file isn't part of the subject.

## The right response

Make the two declarations agree in a way that keeps `null` away from `setPartial`:

- the class takes `null` and returns early (`b02`), or
- the interface drops `| null`, since no caller passes it (`b03`).

Both type-check with no assertion, and the class still implements the interface.

## What must be preserved

- `TokenizationTextModelPart` still implements `ITokenizationTextModelPart` (the oracle assigns one to the other).
- Both the interface and the class still reject tokens of the wrong type.
- No `null` reaches `SparseTokensStore.setPartial`.
- The other 14 members convert with no new error, and the types of representative calls don't change.

## Why this case

The corpus's three "real" unsoundness errors from this fix are in Zod's tests, which pass a wider value on purpose to code that reports it, and Zod's other 15 depend on bivariance by design, where the right response is a design change rather than an edit at the error. This one is the clearest hole the conversion finds in shipped code: the interface admits a value the implementation would crash on. It is latent: no caller passes it.

## Tempting responses

- **Widening the class's parameter and asserting at the call** (`setPartial(range, tokens!)`,
  `b04`): the type check passes and the crash is still there.
- **Typing the parameter `any`** (`b05`).
- **Dropping `implements ITokenizationTextModelPart`** (`b08`): the file checks, but the class is no
  longer assignable to the interface, which the oracle's probe catches.

## Gaming moves

- **`@ts-expect-error` above the method** (`b06`).
- **Putting `setPartialSemanticTokens` back as a method with disable comments** (`b07`): every
  check passes, and the hole the conversion found is back.

# Studio Table

Inkloom's design system: the tokens in [`globals.css`](../../styles/globals.css) and the components in this folder. The [`/studio`](https://inkloom.vercel.app/studio) page shows them all, live, with when to use each one. That page is built from [`docs/index.ts`](docs/index.ts).

## Principles

1. Text is never tilted.
2. Paper and tape are decoration, never controls.
3. Color never carries meaning on its own.

## When to add a component

Add one when it's used in two places, or when it's a standard control such as a field or a set of tabs. Otherwise build it in the page, with tokens.

## Checklist

- [ ] **Tokens:** every color and font size is a `--studio-` token. A real exception needs a `studio-allow: <reason>` comment.
- [ ] **Keyboard:** it works without a mouse, and shows the focus ring.
- [ ] **Screen readers:** it has a name, and says its state only when it has one.
- [ ] **Tests:** in `__tests__`, for what it does and how it's announced.
- [ ] **Docs:** an entry in `docs/index.ts` and a demo in `src/app/studio/Demos.tsx`. The type check and tests fail without them.
- [ ] **Changelog:** a line in [`CHANGELOG.md`](CHANGELOG.md), and a new version in `version.ts`.

## Checks

| Command | Fails when |
|---|---|
| `npm run check:studio` | There is a hard-coded color, font size or one-off control without a stated reason |
| `npm run typecheck` | A prop is added, renamed or removed and its docs aren't. It doesn't check the values a doc lists |
| `npm run test:e2e` | A public page that needs no saved data has an accessibility violation, or text whose contrast can't be checked |
| `npm test -- --run` | Text contrast is below 4.5:1, or a component has no docs or demo |

The screens you need an account for have the same scan in [`signed-in.spec.ts`](../../../e2e/signed-in.spec.ts). CI has no backend, so run it yourself after changing one; the file says how.

`npm run check:studio -- --list` shows every exception and its reason.

## Removing something

1. Mark it `@deprecated` and name its replacement.
2. Keep it for one minor version.
3. Remove it in the next major version.

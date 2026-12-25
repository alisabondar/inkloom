# Studio Table changelog

Versions follow [semantic versioning](https://semver.org). **Major:** a component, prop or token is removed or renamed. **Minor:** something is added. **Patch:** a fix.

## 1.1.0

**Added**

- `PaintTin` takes `numbered`, which numbers its colors for a paint-by-number key.

## 1.0.0

The first release. Every screen in Inkloom uses it.

**Added**

- `Field`, `Textarea` and `Select`, with one style for labels, hints and errors.
- `Alert`, for the result of a form.
- `TextButton`, for small actions that look like links.
- `OptionGroup` and `OptionCard`, for choices with a picture or a sentence.
- `Tabs` and `TabPanel`, with arrow keys, Home and End.
- `TAPE_COLORS`, the four default tape colors.
- A `danger` variant for `Button`.
- Tokens for color roles, type, spacing and elevation.

**Changed**

- `Button` with `href` takes link props and passes them on. It used to drop click handlers silently.
- `Chip` has three forms: a toggle with `active`, a plain button without it, and a link with `href`.
- `PaintTin` without `onSelect` is one labelled picture. Its colors used to be buttons that did nothing.
- `Chip` changes color under the pointer. Only the home page's chips did.
- Every component uses the type scale, so some text is up to 2px larger or smaller.

**Fixed**

- `Chip` no longer announces "not pressed" for actions that can't be on.
- Cards in an `OptionGroup` row line up when one has more text than the others.
- An active `Chip` stands out in Windows high contrast mode. It used to look like the others.

**Removed**

- The wobble filter drawn by `StudioBackground`. Nothing used it.

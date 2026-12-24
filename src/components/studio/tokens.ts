/** The live value of `--studio-<name>`, for canvas and code that can't use `var()`. Browser only. */
export const studioToken = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--studio-${name}`).trim();

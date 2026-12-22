import type { AnchorHTMLAttributes, ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

/** Looks inside unions, so a prop that only one form of a component takes still counts. */
type KeysOf<P> = P extends unknown ? keyof P : never;
type Everywhere = 'className' | 'style' | 'children' | 'id' | 'ref' | 'aria-label';

/** The HTML attributes a component passes straight through. They don't need docs. */
export type ButtonAttributes = keyof ButtonHTMLAttributes<HTMLButtonElement> | Exclude<keyof AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;
export type InputAttributes = keyof InputHTMLAttributes<HTMLInputElement>;
export type TextareaAttributes = keyof TextareaHTMLAttributes<HTMLTextAreaElement>;
export type SelectAttributes = keyof SelectHTMLAttributes<HTMLSelectElement>;
export type ElementAttributes = keyof HTMLAttributes<HTMLDivElement>;

export interface PropDoc { type: string; note?: string }

/** Every prop of its own is required here, so adding, renaming or removing one fails the type check. */
type PropDocs<P, Native extends PropertyKey> =
  & { [K in Exclude<KeysOf<P>, Native | Everywhere>]: PropDoc }
  & { [K in Extract<KeysOf<P>, Native | Everywhere>]?: PropDoc };

export interface ComponentDoc<P = never, Native extends PropertyKey = never> {
  /** Shown as "new in 1.0" or "changed in 1.0". */
  status?: 'new' | 'changed';
  useFor: string;
  notFor: string;
  /** Keyboard and screen reader behavior. */
  access: string;
  example: string;
  props: PropDocs<P, Native>;
}

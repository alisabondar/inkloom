import type {
  AlertProps, ButtonProps, ChipProps, CopyButtonProps, FieldProps, HandNoteProps, LayerCardProps, OptionCardProps, OptionGroupProps,
  PaintTinProps, PaperProps, PencilSliderProps, SelectProps, SnapSliderProps, StepperProps, StudioBackgroundProps, TabPanelProps,
  TabsProps, TapeProps, TextareaProps, TextButtonProps,
} from '..';
import type { FieldText } from '../Field';
import type { ButtonAttributes, ComponentDoc, ElementAttributes, InputAttributes, PropDoc, SelectAttributes, TextareaAttributes } from './types';

// Shared by several entries. TypeScript doesn't look for leftover props in a spread, so they're checked here.
const FIELD_TEXT = {
  label: { type: 'string', note: 'Always visible' },
  hint: { type: 'string', note: 'Hidden while there is an error' },
  error: { type: 'string' },
  optional: { type: 'boolean', note: 'Adds "(optional)" to the label' },
  announceError: { type: 'boolean', note: 'Reads the error out at once. Leave off when the form moves focus to the field' },
} satisfies Record<keyof FieldText, PropDoc>;

const SLIDER = {
  label: { type: 'string' },
  value: { type: 'number' },
  onChange: { type: '(value) => void' },
  color: { type: 'string', note: 'The paint splat. Teal by default' },
} satisfies { [K in keyof SnapSliderProps & keyof PencilSliderProps]?: PropDoc };

/** One entry per component, in the order /studio shows them. */
export const DOCS: Record<string, ComponentDoc> = {
  Button: {
    status: 'changed',
    useFor: 'One clear action. Ink for the main one on a page.',
    notFor: 'Moving between views; use Tabs.',
    access: 'Enter or Space. With href it is a real link, so it can’t be disabled.',
    example: '<Button variant="danger" size="sm">Delete</Button>',
    props: {
      variant: { type: 'ink | mint | paper | danger', note: 'Danger is new, for deleting things' },
      size: { type: 'sm | md' },
      href: { type: 'string', note: 'Renders a link, which takes link props' },
    },
  } satisfies ComponentDoc<ButtonProps, ButtonAttributes>,

  TextButton: {
    status: 'new',
    useFor: 'Small actions beside a button or inside a sentence.',
    notFor: 'Going to another page; use a link.',
    access: 'Enter or Space, like any button.',
    example: '<TextButton onClick={back}>← change medium</TextButton>',
    props: { tone: { type: 'teal | muted | inherit', note: 'Inherit takes the font and color of its sentence' } },
  } satisfies ComponentDoc<TextButtonProps, ButtonAttributes>,

  Chip: {
    status: 'changed',
    useFor: 'Small toggles, quick additions and filters.',
    notFor: 'A main action; use Button.',
    access: 'Only a toggle announces pressed or not pressed. A filter link announces the current one.',
    example: '<Chip active={on} onClick={toggle}>Line art</Chip>',
    props: {
      active: { type: 'boolean', note: 'Leave out for a plain action' },
      href: { type: 'string', note: 'Renders a filter link' },
    },
  } satisfies ComponentDoc<ChipProps, ButtonAttributes>,

  Field: {
    status: 'new',
    useFor: 'Any single-line answer or file.',
    notFor: 'Longer writing; use Textarea.',
    access: 'The hint or error is read out with the label.',
    example: '<Field label="Email" name="email" error={error} />',
    props: FIELD_TEXT,
  } satisfies ComponentDoc<FieldProps, InputAttributes>,

  Textarea: {
    status: 'new',
    useFor: 'A sentence or more in the person’s own words.',
    notFor: 'Short answers; use Field.',
    access: 'Works like Field. It can be made taller, never wider.',
    example: '<Textarea label="Your idea" display maxLength={1000} />',
    props: { ...FIELD_TEXT, display: { type: 'boolean', note: 'Large display type, for the one question a page is about' } },
  } satisfies ComponentDoc<TextareaProps, TextareaAttributes>,

  Select: {
    status: 'new',
    useFor: 'One choice from a long or plain list.',
    notFor: 'A few choices that need a picture or a sentence; use OptionGroup.',
    access: 'The browser’s own menu, so it works the way people expect on their device.',
    example: '<Select label="Favorite medium" name="medium">{options}</Select>',
    props: FIELD_TEXT,
  } satisfies ComponentDoc<SelectProps, SelectAttributes>,

  Alert: {
    status: 'new',
    useFor: 'The result of a whole form.',
    notFor: 'A problem with one field; use its error.',
    access: 'Errors interrupt. Success messages wait their turn.',
    example: '<Alert tone="danger">Wrong email or password.</Alert>',
    props: { tone: { type: 'danger | success' } },
  } satisfies ComponentDoc<AlertProps, ElementAttributes>,

  Tabs: {
    status: 'new',
    useFor: 'Two to four views of the same thing.',
    notFor: 'Filtering a list; use Chip links.',
    access: 'One tab stop. Arrow keys, Home and End move between tabs.',
    example: '<Tabs id="view" label="Workspace view" tabs={views} value={view} onChange={setView} />',
    props: {
      label: { type: 'string', note: 'Names the group' },
      tabs: { type: '{ id, label }[]' },
      value: { type: 'string' },
      onChange: { type: '(id) => void' },
      id: { type: 'string', note: 'Unique on the page' },
    },
  } satisfies ComponentDoc<TabsProps>,

  TabPanel: {
    status: 'new',
    useFor: 'What a tab shows. It can sit anywhere on the page.',
    notFor: 'Content that should show without a tab.',
    access: 'Named by its tab. The open panel is a tab stop, so the keyboard can scroll it.',
    example: '<TabPanel tabs="view" id="sheet" value={view}>…</TabPanel>',
    props: {
      tabs: { type: 'string', note: 'The id given to Tabs' },
      value: { type: 'string', note: 'The same value Tabs gets' },
      id: { type: 'string', note: 'The tab it belongs to' },
    },
  } satisfies ComponentDoc<TabPanelProps>,

  OptionGroup: {
    status: 'new',
    useFor: 'Choices that need a picture or a sentence.',
    notFor: 'More than about eight options; use Select.',
    access: 'As a radio group, arrow keys choose. As toggles they don’t, so a choice that overwrites something is never made by accident.',
    example: '<OptionGroup label="Medium" kind="radio" options={mediums} value={medium} onChange={setMedium} />',
    props: {
      label: { type: 'string', note: 'Names the group' },
      kind: { type: 'radio | toggle' },
      options: { type: '{ id, title, description, image, children }[]', note: 'The same as OptionCard' },
      value: { type: 'string | null' },
      onChange: { type: '(id) => void' },
      layout: { type: 'text | compact | picture' },
    },
  } satisfies ComponentDoc<OptionGroupProps>,

  OptionCard: {
    status: 'new',
    useFor: 'One card among things that can’t be chosen yet, such as a concept that is still painting.',
    notFor: 'A plain set of choices; use OptionGroup.',
    access: 'A toggle button. Enter or Space chooses it.',
    example: '<OptionCard title="Concept 1" layout="picture" image={image} selected={on} onSelect={choose} />',
    props: {
      title: { type: 'string' },
      description: { type: 'string' },
      image: { type: 'ReactNode' },
      children: { type: 'ReactNode', note: 'Anything else on the card' },
      layout: { type: 'text | compact | picture' },
      selected: { type: 'boolean' },
      onSelect: { type: '() => void' },
    },
  } satisfies ComponentDoc<OptionCardProps>,

  SnapSlider: {
    useFor: 'A setting people judge by eye.',
    notFor: 'Exact numbers; use Stepper.',
    access: 'Arrow keys. Reads the stop’s name, not a number.',
    example: '<SnapSlider label="Line detail" stops={STOPS} value={detail} onChange={setDetail} />',
    props: {
      ...SLIDER,
      stops: { type: '{ value, label }[]' },
      value: { type: 'number', note: 'Shows the nearest stop' },
    },
  } satisfies ComponentDoc<SnapSliderProps>,

  PencilSlider: {
    useFor: 'A smooth range with no named stops.',
    notFor: 'Settings with named steps; use SnapSlider.',
    access: 'Arrow keys, Home and End. Reads valueLabel when there is one.',
    example: '<PencilSlider label="Line weight" min={1} max={10} value={weight} onChange={setWeight} />',
    props: {
      ...SLIDER,
      valueLabel: { type: 'string', note: 'Words in place of the number' },
      min: { type: 'number' },
      max: { type: 'number' },
      step: { type: 'number' },
    },
  } satisfies ComponentDoc<PencilSliderProps>,

  Stepper: {
    useFor: 'Small exact counts: tones, grid, size.',
    notFor: 'A setting judged by eye; use SnapSlider.',
    access: 'Arrow keys step. The new value is announced.',
    example: '<Stepper label="Grid" options={[0, 2, 3, 4]} value={grid} onChange={setGrid} />',
    props: {
      label: { type: 'string' },
      options: { type: 'number[]', note: 'The allowed values, in order' },
      value: { type: 'number' },
      onChange: { type: '(value) => void' },
      format: { type: '(value) => string', note: 'For example, 3 becomes 3×3' },
    },
  } satisfies ComponentDoc<StepperProps>,

  LayerCard: {
    useFor: 'Showing and hiding a layer of the template.',
    notFor: 'Choosing one of several; use OptionGroup.',
    access: 'A toggle button. The tick and the preview are skipped by screen readers.',
    example: '<LayerCard label="Line art" thumbnail={thumb} active={on} onToggle={toggle} />',
    props: {
      label: { type: 'string' },
      thumbnail: { type: 'string | ReactNode', note: 'An image address or an element' },
      active: { type: 'boolean' },
      onToggle: { type: '() => void' },
    },
  } satisfies ComponentDoc<LayerCardProps>,

  PaintTin: {
    status: 'changed',
    useFor: 'Showing a palette at a glance.',
    notFor: 'The only place a color is named; add a list.',
    access: 'One picture, named by its colors, unless onSelect makes them buttons.',
    example: '<PaintTin colors={palette} label="6 paints · matched" />',
    props: {
      colors: { type: '{ hex, name }[]' },
      label: { type: 'string' },
      onSelect: { type: '(hex) => void', note: 'Turns the colors into buttons' },
      numbered: { type: 'boolean', note: 'Numbers the colors, for a key' },
    },
  } satisfies ComponentDoc<PaintTinProps>,

  CopyButton: {
    useFor: 'Copying a code or a list with one click.',
    notFor: 'Downloads or prints; use Button.',
    access: 'Says “Copied” to screen readers, and shows it in place.',
    example: '<CopyButton text="DMC 762" label="Copy DMC 762" />',
    props: {
      text: { type: 'string', note: 'What goes on the clipboard' },
      label: { type: 'string', note: 'Says what is copied' },
    },
  } satisfies ComponentDoc<CopyButtonProps>,

  Paper: {
    useFor: 'Grouping content that belongs together.',
    notFor: 'Paper inside paper.',
    access: 'Decoration only. Use as="section" with a heading when it is a section.',
    example: '<Paper tape as="section">…</Paper>',
    props: {
      tape: { type: 'boolean', note: 'Two strips along the top' },
      tooth: { type: 'boolean', note: 'The paper texture. On by default' },
      rotate: { type: 'number', note: 'Degrees. Keep it at 0 when there is text' },
      as: { type: 'div | section | article' },
    },
  } satisfies ComponentDoc<PaperProps>,

  Tape: {
    useFor: 'Holding a sheet or picture in place, as decoration.',
    notFor: 'Marking something as important or selected.',
    access: 'Skipped by screen readers.',
    example: '<Tape size="sm" color={TAPE_COLORS[0]} angle={5} />',
    props: {
      color: { type: 'string', note: 'A CSS color or token. TAPE_COLORS has four' },
      angle: { type: 'number' },
      size: { type: 'sm | md' },
    },
  } satisfies ComponentDoc<TapeProps>,

  HandNote: {
    useFor: 'A short, friendly aside in handwriting.',
    notFor: 'Instructions, errors or anything people must read.',
    access: 'Read as ordinary text, and always level.',
    example: '<HandNote>take your pick</HandNote>',
    props: { color: { type: 'string', note: 'Coral by default' } },
  } satisfies ComponentDoc<HandNoteProps>,

  StudioBackground: {
    useFor: 'The desk under every page. The site layout already adds it.',
    notFor: 'Anything inside a page; it would draw the desk twice.',
    access: 'The window light lets clicks through and is skipped by screen readers.',
    example: '<StudioBackground light>{page}</StudioBackground>',
    props: { light: { type: 'boolean', note: 'Soft window light across the desk' } },
  } satisfies ComponentDoc<StudioBackgroundProps>,
};

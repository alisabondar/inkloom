'use client';

import Image from 'next/image';
import { useId, useState, type ReactNode } from 'react';
import {
  Alert, Button, Chip, CopyButton, Field, HandNote, LayerCard, OptionCard, OptionGroup, PaintTin, Paper, PencilSlider, Select, SnapSlider,
  Stepper, StudioBackground, TabPanel, Tabs, Tape, TAPE_COLORS, Textarea, TextButton,
} from '@/components/studio';
import landscape from '../../../public/landscape-painting.png';
import meadow from '../../../public/meadow.png';
import styles from './studio-page.module.css';

// studio-allow-start: sample palette data, not styling
const PALETTE = [
  { hex: '#f1ece5', name: 'Titanium white' },
  { hex: '#b0af4d', name: 'Naples yellow' },
  { hex: '#99b1c5', name: 'Sky blue' },
  { hex: '#6f9295', name: 'Neutral grey' },
  { hex: '#63783f', name: 'Olive green' },
  { hex: '#ceccb5', name: 'Ivory' },
];
// studio-allow-end

const Row = ({ children }: { children: ReactNode }) => <div className={styles.row}>{children}</div>;

function ButtonDemo() {
  return (
    <>
      <Row><Button>Use this concept →</Button><Button variant="mint">Generate 4 concepts</Button><Button variant="paper">Print pack</Button></Row>
      <Row><Button size="sm">Join free</Button><Button variant="danger" size="sm">Delete</Button><Button size="sm" disabled>Saving…</Button></Row>
    </>
  );
}

function TextButtonDemo() {
  return (
    <>
      <Row><TextButton>← change medium</TextButton><TextButton tone="muted">Sign out</TextButton></Row>
      <p>To keep your work, <TextButton tone="inherit">create your own account</TextButton>.</p>
    </>
  );
}

function ChipDemo() {
  const [on, setOn] = useState(true);
  const [added, setAdded] = useState(0);
  return (
    <>
      <Row>
        <Chip active={on} onClick={() => setOn(!on)}>Line art</Chip>
        <Chip onClick={() => setAdded(added + 1)}>+ simple bold shapes{added ? ` (${added})` : ''}</Chip>
      </Row>
      <Row><Chip href="#c-chip" active>All mediums</Chip><Chip href="#c-chip">Watercolor</Chip></Row>
    </>
  );
}

function FieldDemo() {
  return (
    <>
      <Field label="New password" type="password" autoComplete="off" hint="At least 8 characters" />
      <Field label="Email" type="email" autoComplete="off" defaultValue="ada@example" error="Enter a full email address" />
      <Field label="Reference photo" type="file" accept="image/*" optional />
    </>
  );
}

function TextareaDemo() {
  return (
    <>
      <Textarea label="Your idea" display defaultValue="A mountain valley with a winding river" />
      <Textarea label="Notes" optional hint="Only you can see these" />
    </>
  );
}

function SelectDemo() {
  return (
    <Select label="Favorite medium" defaultValue="watercolor" hint="New templates start with this one">
      <option value="">No favorite</option>
      <option value="pencil">Pencil</option>
      <option value="watercolor">Watercolor</option>
      <option value="embroidery">Embroidery</option>
    </Select>
  );
}

function AlertDemo() {
  return <><Alert tone="danger">Wrong email or password.</Alert><Alert tone="success">Profile saved.</Alert></>;
}

function TabSet({ label, tabs }: { label: string; tabs: { id: string; label: string; text: string }[] }) {
  const id = useId();
  const [value, setValue] = useState(tabs[0].id);
  return (
    <div>
      <Tabs id={id} label={label} tabs={tabs} value={value} onChange={setValue} />
      {tabs.map((tab) => <TabPanel key={tab.id} tabs={id} id={tab.id} value={value} className={styles.panel}>{tab.text}</TabPanel>)}
    </div>
  );
}

const TabsDemo = () => (
  <TabSet label="Workspace view" tabs={[
    { id: 'sheet', label: 'Sheet', text: 'The template sheet goes here.' },
    { id: 'plan', label: 'Plan', text: 'Materials and steps go here.' },
  ]} />
);

const TabPanelDemo = () => (
  <TabSet label="Print pack" tabs={[
    { id: 'lines', label: 'Line art', text: 'Only the open panel is on the page.' },
    { id: 'values', label: 'Values', text: 'The others are empty until their tab is chosen.' },
    { id: 'steps', label: 'Steps', text: 'Each panel is named by its tab.' },
  ]} />
);

function OptionGroupDemo() {
  const [medium, setMedium] = useState<string | null>('watercolor');
  const [start, setStart] = useState<string | null>('balanced');
  return (
    <>
      <OptionGroup
        label="Medium"
        kind="radio"
        value={medium}
        onChange={setMedium}
        options={[
          { id: 'watercolor', title: 'Watercolor', description: 'Transparent washes, light to dark.' },
          { id: 'embroidery', title: 'Embroidery', description: 'Hoop-ready outline with matched threads.' },
        ]}
      />
      <OptionGroup
        label="Starting point"
        kind="toggle"
        layout="compact"
        value={start}
        onChange={setStart}
        options={[
          { id: 'simple', title: 'Simple', description: 'main shapes' },
          { id: 'balanced', title: 'Balanced', description: 'shapes + key details' },
          { id: 'detailed', title: 'Detailed', description: 'fine detail' },
        ]}
      />
    </>
  );
}

function OptionCardDemo() {
  const [chosen, setChosen] = useState(1);
  return (
    <div className={styles.pictures}>
      {[landscape, meadow].map((picture, index) => (
        <OptionCard
          key={picture.src}
          title={`Concept ${index + 1}`}
          layout="picture"
          image={<Image src={picture} alt="" sizes="240px" />}
          selected={chosen === index + 1}
          onSelect={() => setChosen(index + 1)}
        />
      ))}
    </div>
  );
}

function SnapSliderDemo() {
  const [detail, setDetail] = useState(0.55);
  const stops = [{ value: 0.15, label: 'Very few' }, { value: 0.3, label: 'Few' }, { value: 0.55, label: 'Some' }, { value: 0.8, label: 'Many' }, { value: 0.95, label: 'All' }];
  return <SnapSlider label="Line detail" stops={stops} value={detail} onChange={setDetail} />;
}

function PencilSliderDemo() {
  const [weight, setWeight] = useState(4);
  return <PencilSlider label="Line weight" min={1} max={10} value={weight} onChange={setWeight} />;
}

function StepperDemo() {
  const [grid, setGrid] = useState(2);
  const [tones, setTones] = useState(5);
  return (
    <>
      <Stepper label="Grid" options={[0, 2, 3, 4]} value={grid} onChange={setGrid} format={(n) => (n ? `${n}×${n}` : 'Off')} />
      <Stepper label="Shading" options={[2, 3, 4, 5]} value={tones} onChange={setTones} format={(n) => `${n} tones`} />
    </>
  );
}

function LayerCardDemo() {
  const [lines, setLines] = useState(true);
  const [color, setColor] = useState(false);
  return (
    <div>
      <LayerCard label="Line art" active={lines} onToggle={() => setLines(!lines)} />
      <LayerCard label="Color ref" active={color} onToggle={() => setColor(!color)} thumbnail={<Image src={landscape} alt="" sizes="44px" />} />
    </div>
  );
}

const PaintTinDemo = () => (
  <Row>
    <PaintTin colors={PALETTE} label={`${PALETTE.length} paints · matched`} />
    <PaintTin colors={PALETTE} label="numbered" numbered />
  </Row>
);

const CopyButtonDemo = () => <Row><span>DMC 762</span><CopyButton text="DMC 762" label="Copy DMC 762" /></Row>;

const PaperDemo = () => <div className={styles.taped}><Paper tape><p>A sheet of paper, taped to the desk.</p></Paper></div>;

const TapeDemo = () => (
  <div className={styles.tapes}>
    <Tape />
    {TAPE_COLORS.map((color) => <Tape key={color} color={color} size="sm" />)}
  </div>
);

const HandNoteDemo = () => <Row><HandNote>take your pick</HandNote><HandNote color="var(--studio-teal)">saved ✓</HandNote></Row>;

const StudioBackgroundDemo = () => <StudioBackground light className={styles.miniDesk}><p>The desk, with window light.</p></StudioBackground>;

/** A live example for each entry in the component docs. A test checks that none is missing. */
export const DEMOS: Record<string, () => ReactNode> = {
  Button: ButtonDemo,
  TextButton: TextButtonDemo,
  Chip: ChipDemo,
  Field: FieldDemo,
  Textarea: TextareaDemo,
  Select: SelectDemo,
  Alert: AlertDemo,
  Tabs: TabsDemo,
  TabPanel: TabPanelDemo,
  OptionGroup: OptionGroupDemo,
  OptionCard: OptionCardDemo,
  SnapSlider: SnapSliderDemo,
  PencilSlider: PencilSliderDemo,
  Stepper: StepperDemo,
  LayerCard: LayerCardDemo,
  PaintTin: PaintTinDemo,
  CopyButton: CopyButtonDemo,
  Paper: PaperDemo,
  Tape: TapeDemo,
  HandNote: HandNoteDemo,
  StudioBackground: StudioBackgroundDemo,
};

/** The page is rendered on the server, which can name a demo but not reach inside DEMOS. */
export function Demo({ name }: { name: string }) {
  const Live = DEMOS[name];
  return <Live />;
}

'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MEDIUMS, type Medium } from '@/lib/plan';
import { startConceptsAction, type StartConceptsState } from '@/app/actions/generations';
import { useReferencePhotoAction } from '@/app/actions/uploads';
import { Alert, Button, Chip, Field, HandNote, OptionGroup, Paper, Textarea, TextButton } from '@/components/studio';
import { StepIndicator } from './StepIndicator';
import styles from './create.module.css';

const DETAILS = ['at golden hour', 'soft morning light', 'simple bold shapes', 'muted earthy palette', 'close-up view', 'wide landscape'];
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export function conceptsUrl(state: StartConceptsState) {
  return `/create/concepts?batch=${encodeURIComponent(state.batchId ?? '')}&ids=${(state.generationIds ?? []).map(encodeURIComponent).join(',')}`;
}

export interface CreateFlowProps { initialMedium?: Medium | null; initialIdea?: string; initialTitle?: string }

export function CreateFlow({ initialMedium = null, initialIdea = '', initialTitle = '' }: CreateFlowProps) {
  const router = useRouter();
  const [medium, setMedium] = useState<Medium | null>(initialMedium);
  const [step, setStep] = useState<1 | 2>(initialMedium && initialIdea ? 2 : 1);
  const [idea, setIdea] = useState(initialIdea);
  const [title, setTitle] = useState(initialTitle);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const [conceptsState, startConcepts, conceptsPending] = useActionState(startConceptsAction, {} as StartConceptsState);
  const [photoState, dispatchPhoto, photoPending] = useActionState(useReferencePhotoAction, {} as StartConceptsState);
  const pending = conceptsPending || photoPending;

  useEffect(() => {
    const done = conceptsState.ok ? conceptsState : photoState.ok ? photoState : null;
    if (done?.batchId) router.push(conceptsUrl(done));
  }, [conceptsState, photoState, router]);

  // The preview is an object URL for the picked file; each new pick revokes the previous one.
  const previewUrl = useRef<string | null>(null);
  function showPreview(file: File | null) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = file ? URL.createObjectURL(file) : null;
    setPreview(previewUrl.current);
  }
  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  const serverState = photoState.error || photoState.fieldErrors ? photoState : conceptsState;
  const errors = { ...(serverState.fieldErrors ?? {}), ...localErrors };

  function choosePhoto(file: File | null) {
    const next = { ...localErrors };
    delete next.photo;
    if (file && !PHOTO_TYPES.includes(file.type)) next.photo = 'Use a JPG, PNG, WebP or GIF image';
    else if (file && file.size > MAX_PHOTO_BYTES) next.photo = 'Photos must be 8 MB or smaller';
    setLocalErrors(next);
    const accepted = next.photo ? null : file;
    setPhoto(accepted);
    showPreview(accepted);
  }

  function baseForm() {
    const form = new FormData();
    form.set('medium', medium ?? '');
    form.set('idea', idea.trim());
    if (title.trim()) form.set('title', title.trim());
    return form;
  }

  function generate() {
    if (idea.trim().length < 3) {
      setLocalErrors({ ...localErrors, idea: 'Describe your idea in a few words (at least 3 characters)' });
      return;
    }
    const form = baseForm();
    startTransition(() => startConcepts(form));
  }

  function submitPhoto() {
    if (!photo) return;
    const form = baseForm();
    form.set('photo', photo);
    startTransition(() => dispatchPhoto(form));
  }

  const selected = MEDIUMS.find((m) => m.id === medium);

  return (
    <>
      <HandNote>let&apos;s make something</HandNote>
      <h1 className={styles.title}>{step === 1 ? 'What will you make it with?' : 'Describe your idea'}</h1>
      <StepIndicator current={step} />

      {step === 1 ? (
        <section aria-label="Choose a medium">
          <p className={styles.sub}>Pick a medium. We&apos;ll shape the concept and the template around it.</p>
          <OptionGroup
            label="Medium"
            kind="radio"
            value={medium}
            onChange={(id) => setMedium(id as Medium)}
            options={MEDIUMS.map((m) => ({
              id: m.id,
              title: m.label,
              description: m.description,
              children: (
                <span className={styles.outputs}>
                  {m.outputs.map((o) => <span key={o} className={styles.output}>{o.replace(/-/g, ' ')}</span>)}
                </span>
              ),
            }))}
          />
          <div className={styles.actions}>
            <Button disabled={!medium} onClick={() => setStep(2)}>Next: describe it →</Button>
          </div>
        </section>
      ) : (
        <section aria-label="Describe your idea" className={styles.composer}>
          <Paper tape style={{ padding: '26px 24px', position: 'relative' }}>
            <div className={styles.field}>
              <Textarea
                id="create-idea"
                label="Your idea"
                display
                value={idea}
                maxLength={1000}
                placeholder="A mountain valley with a winding river…"
                error={errors.idea}
                announceError
                onChange={(e) => {
                  setIdea(e.target.value);
                  if (localErrors.idea) setLocalErrors(({ idea: _drop, ...rest }) => rest);
                }}
              />
              <div className={styles.chips} aria-label="Add detail">
                {DETAILS.map((d) => (
                  <Chip key={d} onClick={() => setIdea((prev) => (prev.trim() ? `${prev.trim().replace(/[.,]$/, '')}, ${d}` : d))}>
                    + {d}
                  </Chip>
                ))}
              </div>
            </div>
            <div className={styles.field}>
              <Field id="create-title" label="Title" optional value={title} maxLength={120} error={errors.title} announceError onChange={(e) => setTitle(e.target.value)} />
            </div>
            {errors.medium && <Alert tone="danger">{errors.medium}</Alert>}
            {serverState.error && <Alert tone="danger">{serverState.error}</Alert>}
            <div className={styles.actions}>
              <Button variant="mint" onClick={generate} disabled={pending || !medium}>
                {conceptsPending ? 'Starting…' : 'Generate 4 concepts'}
              </Button>
              {photo && (
                <Button variant="paper" onClick={submitPhoto} disabled={pending || !medium}>
                  {photoPending ? 'Uploading…' : 'Use my photo as the concept'}
                </Button>
              )}
              <TextButton onClick={() => setStep(1)}>← {selected ? `${selected.label} · change medium` : 'Choose a medium'}</TextButton>
            </div>
          </Paper>

          <Paper style={{ padding: '22px 20px', position: 'relative' }}>
            <div className={styles.photoBox}>
              <HandNote>use your own photo, or let us paint it</HandNote>
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              {preview && <img src={preview} alt="Selected reference photo" className={styles.photoPreview} />}
              <Field
                id="create-photo"
                type="file"
                label="Reference photo"
                optional
                hint="JPG, PNG, WebP or GIF, up to 8 MB."
                error={errors.photo}
                announceError
                accept={PHOTO_TYPES.join(',')}
                onChange={(e) => choosePhoto(e.target.files?.[0] ?? null)}
              />
            </div>
          </Paper>
        </section>
      )}
    </>
  );
}

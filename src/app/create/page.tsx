import type { Metadata } from 'next';
import { getServerClient } from '@/lib/supabase/server';
import { MEDIUMS, type Medium } from '@/lib/plan';
import { StudioBackground } from '@/components/studio';
import { CreateFlow } from './CreateFlow';
import { SignInCard } from './SignInCard';
import { createUrl } from './createUrl';
import styles from './create.module.css';

export const metadata: Metadata = { title: 'Create' };

type Search = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function CreatePage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const { user } = await getServerClient();
  const mediumParam = first(params.medium);
  const medium = MEDIUMS.some((m) => m.id === mediumParam) ? (mediumParam as Medium) : null;
  const idea = first(params.idea)?.slice(0, 1000) ?? '';
  const title = first(params.title)?.slice(0, 120) ?? '';

  return (
    <StudioBackground light>
      <main className={styles.page}>
        <div className={styles.inner}>
          {user ? (
            <CreateFlow
              initialMedium={medium}
              initialIdea={idea}
              initialTitle={title}
            />
          ) : (
            // Keep what they typed on the home page through sign-in, sign-up or guest.
            <SignInCard next={createUrl({ medium, idea, title })} />
          )}
        </div>
      </main>
    </StudioBackground>
  );
}

import { guestSignInAction } from '@/app/actions/auth';
import { Agreement } from './Agreement';
import { Button } from '@/components/studio';
import { isDemoEnabled } from '@/lib/supabase/demo';

/** "Try it as a guest": shown only when the guest demo is on. */
export function GuestSignIn({ next = '/create', note = 'No sign-up needed. Your work is private, and you lose access to it when you sign out. We delete it 30 days after your last visit.' }: { next?: string; note?: string }) {
  if (!isDemoEnabled()) return null;
  return (
    <form action={guestSignInAction} style={{ marginTop: 14 }}>
      <input type="hidden" name="next" value={next} />
      <Button type="submit" variant="paper">Try it as a guest</Button>
      {note && <p style={{ margin: '8px 0 0', fontSize: 'var(--studio-text-sm)', color: 'var(--studio-muted)' }}>{note}</p>}
      <Agreement by="continuing as a guest" />
    </form>
  );
}

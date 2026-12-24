import Link from 'next/link';
import { getCurrentProfile } from '@/lib/db/queries';
import { getServerClient } from '@/lib/supabase/server';
import { signOutAction } from '@/app/actions/auth';
import { Button, TextButton } from '@/components/studio';
import { NavLinks } from './NavLinks';
import styles from './site.module.css';

export async function SiteHeader() {
  const { user } = await getServerClient();
  const profile = user ? await getCurrentProfile() : null;
  const initial = (profile?.first_name || profile?.username || user?.email || '?').charAt(0).toUpperCase();

  return (
    <header className={styles.header} data-studio-texture="fade">
      <Link href="/" className={styles.logo}>Inkloom</Link>
      <NavLinks signedIn={Boolean(user)} />
      <div className={styles.spacer} />
      {user ? (
        <div className={styles.account}>
          <form action={signOutAction}>
            <TextButton type="submit" tone="muted" className={styles.signOut}>Sign out</TextButton>
          </form>
          <Link href="/settings" className={styles.avatar} aria-label="Account settings">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : initial}
          </Link>
        </div>
      ) : (
        <div className={styles.account}>
          <Link href="/signin" className={styles.navLink}>Sign in</Link>
          <Button href="/signup" size="sm">Join free</Button>
        </div>
      )}
    </header>
  );
}

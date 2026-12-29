import Link from 'next/link';
import type { Metadata } from 'next';
import { Contact, LegalPage } from '@/components/site/LegalPage';
import styles from '../pages.module.css';

export const metadata: Metadata = { title: 'Privacy', description: 'What Inkloom keeps about you, who handles it and how to delete it.' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p>
        Inkloom is a personal project run by Alisa Bondar (“we”). We keep what we need to save your work and run the site.
        We don’t show ads, use analytics or tracking, or sell your data, and we don’t train AI on what you add.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li><strong>Your account:</strong> your first name, email address and password, plus a username, favorite medium and profile picture if you add them. Our login service stores the password in scrambled form, so we can’t read it.</li>
        <li><strong>Your work:</strong> your ideas, titles, concepts, templates and settings.</li>
        <li><strong>Your photos:</strong> the picture itself. Before storing it, we remove hidden details your camera saved, such as where and when it was taken.</li>
        <li><strong>If you’re a guest:</strong> a random ID, saved with your ideas and used to share out the hourly limit. We don’t ask for your name or email.</li>
        <li><strong>Technical records:</strong> the services that run Inkloom record things like your IP address, browser and the pages you open, to deliver the site and keep it safe.</li>
      </ul>

      <h2>Who handles it</h2>
      <ul>
        <li><strong>Supabase</strong> runs our accounts, database and file storage, and sends account emails.</li>
        <li><strong>Vercel</strong> hosts the website.</li>
        <li><strong>Cloudflare</strong> runs the AI. It receives your idea and the style you chose, but not your name, email or photos. It may scan requests for abuse, and says it doesn’t train AI on them. Don’t put personal details in an idea.</li>
      </ul>
      <p>These companies may handle your data outside your country. We’d also share data if the law required it.</p>

      <h2>What other people can see</h2>
      <p>
        Your work is private unless you make a template public. Then anyone can see its title, idea, settings and picture,
        along with your username. If the picture is your own photo, they can download it too, so check what it shows, such as faces
        or a street sign. We may look at private work if we need to fix a problem, check a report or follow the law.
      </p>

      <h2>Cookies</h2>
      <p>
        We only use cookies the site needs. Two keep you signed in, and guests get a third that holds the random ID for the
        hourly limit. Each lasts up to 30 days.
      </p>

      <h2>How long we keep it, and how to delete it</h2>
      <ul>
        <li><strong>With an account:</strong> we keep your work until you delete it. Deleting a template doesn’t delete the idea, concepts or photo behind it. Deleting your account does, along with everything else you’ve saved.</li>
        <li><strong>As a guest:</strong> you lose access when you sign out. We automatically delete your guest account and everything in it about 30 days after your last visit. To have it deleted sooner, contact us before you sign out.</li>
      </ul>
      <p>
        In <Link href="/settings" className={styles.link}>Settings</Link> you can correct your details, download your data or delete
        your account. Depending on where you live, you may have other rights, such as objecting to how we use your data or
        complaining to your data protection authority. Contact us and we’ll help.
      </p>
      <p>
        If you’re in the UK or EU, our legal reasons for using your data are to provide the service you asked for, and our
        legitimate interest in keeping it working and safe.
      </p>

      <h2>Children</h2>
      <p>Inkloom is for people aged 18 or older. If you think a child has made an account, tell us and we’ll delete it.</p>

      <h2>Changes and contact</h2>
      <p>If this changes, we’ll update this page and its date. For anything about your data, <Contact />. Issues are public, so leave out anything private and we’ll find another way to talk. See also our <Link href="/terms" className={styles.link}>Terms</Link>.</p>
    </LegalPage>
  );
}

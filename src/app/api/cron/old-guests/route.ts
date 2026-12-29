import { NextResponse } from 'next/server';
import { deleteOldGuests } from '@/lib/guests';
import { getAdminClient } from '@/lib/supabase/admin';

export const maxDuration = 120;

// Vercel calls this once a day (see vercel.json) and sends CRON_SECRET. Nobody else may.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  }
  const result = await deleteOldGuests(getAdminClient());
  console.log('Old guests:', result);
  // An error status marks the run as failed in Vercel. Whoever is left is tried again tomorrow.
  return NextResponse.json(result, { status: result.failed ? 500 : 200 });
}

import type { CandidateProfile, JobSearchQuery, JobSource } from '@rolecraft/shared';
import { NextResponse } from 'next/server';
import { searchPublicJobs } from '@/lib/server/jobs';

export const dynamic = 'force-dynamic';

function parseSearchParams(url: string): JobSearchQuery {
  const { searchParams } = new URL(url);
  const q = searchParams.get('q') ?? undefined;
  const stackRaw = searchParams.get('stack') ?? '';
  const stack = stackRaw
    ? stackRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const remoteOnly = searchParams.get('remoteOnly') === 'true';
  const source = (searchParams.get('source') || 'all') as JobSource | 'all';
  const limitRaw = searchParams.get('limit');
  const limit = limitRaw ? Number(limitRaw) : undefined;

  return { q, stack, remoteOnly, source, limit };
}

export async function GET(req: Request) {
  try {
    const query = parseSearchParams(req.url);
    const result = await searchPublicJobs(query);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Job search failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as JobSearchQuery & {
      profile?: CandidateProfile | null;
    };
    const result = await searchPublicJobs(
      {
        q: body.q,
        stack: body.stack,
        remoteOnly: body.remoteOnly,
        source: body.source,
        limit: body.limit,
      },
      body.profile
    );
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Job search failed' },
      { status: 500 }
    );
  }
}

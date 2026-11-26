import { NextResponse } from 'next/server';
import type { HealthResponse } from '@rolecraft/shared';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<HealthResponse>> {
  return NextResponse.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
    timestamp: new Date().toISOString(),
  });
}

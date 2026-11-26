import type { TailorResumeRequest } from '@rolecraft/shared';
import { NextResponse } from 'next/server';
import { generateTailoredVersion } from '@/lib/server/tailor';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as TailorResumeRequest;
    if (
      !body.jobTitle?.trim() ||
      !body.company?.trim() ||
      !body.jobDescription ||
      body.jobDescription.trim().length < 20
    ) {
      return NextResponse.json(
        {
          message:
            'Provide jobTitle, company, and a jobDescription of at least 20 characters.',
        },
        { status: 400 }
      );
    }

    const tailored = await generateTailoredVersion(body);
    return NextResponse.json(tailored);
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : 'Failed to tailor resume.',
      },
      { status: 400 }
    );
  }
}

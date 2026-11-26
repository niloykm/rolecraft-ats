import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import {
  buildAtsLatex,
  buildAtsMarkdown,
  buildAtsPlainText,
  scoreJobAlignment,
  type BulletRewrite,
  type CandidateProfile,
  type TailoredVersion,
  type TailorResumeRequest,
  type VerifiedProject,
} from '@rolecraft/shared';
import { StorageService } from '../storage/storage.service';

interface GeminiTailoringPayload {
  tailoredSummary?: string;
  bulletRewrites?: BulletRewrite[];
  coverLetter?: string;
  interviewPrep?: string[];
  groundingNotes?: string[];
}

@Injectable()
export class ResumesService {
  constructor(private readonly storage: StorageService) {}

  getVersions(): TailoredVersion[] {
    return this.storage.getVersions();
  }

  deleteVersion(id: string): { deleted: boolean; id: string } {
    const removed = this.storage.deleteVersion(id);
    if (!removed) {
      throw new NotFoundException(`Tailored version "${id}" was not found.`);
    }
    return { deleted: true, id };
  }

  async tailor(dto: TailorResumeRequest): Promise<TailoredVersion> {
    const profile = dto.profile ?? this.storage.getProfile();
    if (!profile) {
      throw new BadRequestException(
        'No candidate profile ingested yet. Load your resume or GitHub profile first.'
      );
    }

    const candidateCorpus = this.buildCandidateCorpus(profile);
    const jobText = `${dto.jobTitle}\n${dto.company}\n${dto.jobDescription}`;
    const alignment = scoreJobAlignment(profile.skills, candidateCorpus, jobText);

    const rankedProjects = this.rankProjects(profile.projects, jobText);
    const rankedSkills = this.rankSkills(profile.skills, alignment.matchedSkills);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

    let mode: 'gemini' | 'deterministic' = 'deterministic';
    let modelUsed: string | undefined;
    let payload: GeminiTailoringPayload | null = null;
    const groundingNotes: string[] = [];

    if (apiKey) {
      try {
        payload = await this.runGeminiTailoring(
          apiKey,
          modelName,
          profile,
          dto,
          alignment.matchedSkills,
          alignment.missingSkills,
          rankedProjects
        );
        mode = 'gemini';
        modelUsed = modelName;
      } catch (error) {
        groundingNotes.push(
          `Gemini fallback triggered (${
            error instanceof Error ? error.message : 'API error'
          }); used deterministic grounded engine.`
        );
      }
    } else {
      groundingNotes.push(
        'GEMINI_API_KEY is not configured; generated via deterministic grounded ATS engine.'
      );
    }

    const fallback = this.buildDeterministicTailoring(
      profile,
      dto,
      alignment.matchedSkills,
      alignment.adjacentSkills,
      alignment.missingSkills,
      rankedProjects
    );

    const tailoredSummary = payload?.tailoredSummary?.trim() || fallback.tailoredSummary;
    const bulletRewrites =
      payload?.bulletRewrites && payload.bulletRewrites.length > 0
        ? payload.bulletRewrites
        : fallback.bulletRewrites;
    const coverLetter = payload?.coverLetter?.trim() || fallback.coverLetter;
    const interviewPrep =
      payload?.interviewPrep && payload.interviewPrep.length > 0
        ? payload.interviewPrep
        : fallback.interviewPrep;

    const combinedGroundingNotes = Array.from(
      new Set([
        ...groundingNotes,
        ...(payload?.groundingNotes ?? []),
        ...fallback.groundingNotes,
      ])
    );

    const buildInput = {
      profile,
      tailoredSummary,
      rankedProjects,
      rankedSkills,
      bulletRewrites,
    };

    const version: TailoredVersion = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      jobTitle: dto.jobTitle.trim(),
      company: dto.company.trim(),
      location: dto.location?.trim() || undefined,
      jobUrl: dto.jobUrl?.trim() || undefined,
      source: dto.source ?? 'manual',
      mode,
      modelUsed,
      fitScore: alignment.fitScore,
      atsReadinessScore: alignment.atsReadinessScore,
      matchedSkills: alignment.matchedSkills,
      missingSkills: alignment.missingSkills,
      adjacentSkills: alignment.adjacentSkills,
      tailoredSummary,
      selectedSkills: rankedSkills,
      bulletRewrites,
      tailoredMarkdown: buildAtsMarkdown(buildInput),
      tailoredLatex: buildAtsLatex(buildInput),
      tailoredPlainText: buildAtsPlainText(buildInput),
      coverLetter,
      interviewPrep,
      groundingNotes: combinedGroundingNotes,
    };

    return this.storage.addVersion(version);
  }

  private buildCandidateCorpus(profile: CandidateProfile): string {
    return [
      profile.summary,
      profile.skills.join(', '),
      ...profile.experiences.flatMap((exp) => [exp.role, exp.company, ...exp.bullets]),
      ...profile.projects.flatMap((proj) => [
        proj.name,
        proj.description,
        proj.technologies.join(', '),
        ...proj.highlights,
        proj.readmeExcerpt ?? '',
      ]),
    ]
      .filter(Boolean)
      .join('\n');
  }

  private rankProjects(
    projects: VerifiedProject[],
    jobText: string
  ): VerifiedProject[] {
    const jobAlignment = scoreJobAlignment([], '', jobText);
    const desiredSkills = new Set(
      jobAlignment.jobSkills.map((skill) => skill.toLowerCase())
    );
    const lowerJob = jobText.toLowerCase();

    return [...projects].sort((a, b) => {
      const scoreProject = (proj: VerifiedProject): number => {
        let score = 0;
        for (const tech of proj.technologies) {
          if (desiredSkills.has(tech.toLowerCase())) score += 4;
          else if (lowerJob.includes(tech.toLowerCase())) score += 2;
        }
        if (proj.source === 'merged') score += 3;
        if (proj.stars) score += Math.min(3, proj.stars);
        if (proj.highlights.length > 0) score += 1;
        return score;
      };
      return scoreProject(b) - scoreProject(a);
    });
  }

  private rankSkills(allSkills: string[], matchedSkills: string[]): string[] {
    const matchedSet = new Set(matchedSkills.map((s) => s.toLowerCase()));
    const prioritized = allSkills.filter((skill) =>
      matchedSet.has(skill.toLowerCase())
    );
    const remaining = allSkills.filter(
      (skill) => !matchedSet.has(skill.toLowerCase())
    );
    return [...prioritized, ...remaining];
  }

  private async runGeminiTailoring(
    apiKey: string,
    model: string,
    profile: CandidateProfile,
    dto: TailorResumeRequest,
    matchedSkills: string[],
    missingSkills: string[],
    rankedProjects: VerifiedProject[]
  ): Promise<GeminiTailoringPayload> {
    const ai = new GoogleGenAI({ apiKey });

    const groundedEvidence = {
      fullName: profile.fullName,
      summary: profile.summary,
      skills: profile.skills,
      experiences: profile.experiences,
      projects: rankedProjects.slice(0, 6).map((p) => ({
        name: p.name,
        url: p.url,
        description: p.description,
        highlights: p.highlights,
        technologies: p.technologies,
      })),
      education: profile.education,
    };

    const prompt = [
      'You are an honest, ATS-focused engineering career advisor.',
      'STRICT GROUNDING RULES:',
      '1. ONLY use facts, employers, degrees, projects, technologies, and metrics that explicitly exist in VERIFIED_EVIDENCE.',
      '2. NEVER invent fake employers, job titles, degrees, dates, percentages, revenue numbers, or unverified skills.',
      '3. When rewriting bullets, preserve original meaning and only emphasize verified technologies that align with TARGET_JOB.',
      '',
      `TARGET_JOB Title: ${dto.jobTitle}`,
      `TARGET_JOB Company: ${dto.company}`,
      `Matched Skills: ${matchedSkills.join(', ') || 'None'}`,
      `Missing Skills (do not claim): ${missingSkills.join(', ') || 'None'}`,
      `TARGET_JOB Description:\n${dto.jobDescription.slice(0, 4000)}`,
      '',
      `VERIFIED_EVIDENCE:\n${JSON.stringify(groundedEvidence, null, 2)}`,
      '',
      'Return a single valid JSON object matching this schema:',
      '{',
      '  "tailoredSummary": "2-3 sentence ATS-clean summary grounded strictly in verified experience/projects",',
      '  "bulletRewrites": [{ "sourceLabel": "Company or Project name", "original": "exact original bullet", "tailored": "ATS-aligned grounded rewrite", "matchedKeywords": ["Skill1"] }],',
      '  "coverLetter": "Concise 3-paragraph cover letter citing real projects and honest fit",',
      '  "interviewPrep": ["4-6 actionable interview talking points grounded in verified projects + addressing missing skills honestly"],',
      '  "groundingNotes": ["Short verification notes confirming what verified evidence was highlighted"]',
      '}',
    ].join('\n');

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    const parsed = JSON.parse(text) as Partial<GeminiTailoringPayload>;
    const sanitizedBullets: BulletRewrite[] = Array.isArray(parsed.bulletRewrites)
      ? parsed.bulletRewrites
          .filter(
            (item): item is BulletRewrite =>
              Boolean(item) &&
              typeof item.original === 'string' &&
              typeof item.tailored === 'string' &&
              item.original.trim().length > 0 &&
              item.tailored.trim().length > 0
          )
          .map((item) => ({
            sourceLabel:
              typeof item.sourceLabel === 'string' && item.sourceLabel.trim()
                ? item.sourceLabel.trim()
                : 'Verified Experience',
            original: item.original.trim(),
            tailored: item.tailored.trim(),
            matchedKeywords: Array.isArray(item.matchedKeywords)
              ? item.matchedKeywords.filter((k): k is string => typeof k === 'string')
              : [],
          }))
      : [];

    const sanitizedPrep = Array.isArray(parsed.interviewPrep)
      ? parsed.interviewPrep.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      : [];

    const sanitizedNotes = Array.isArray(parsed.groundingNotes)
      ? parsed.groundingNotes.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      : [];

    return {
      tailoredSummary:
        typeof parsed.tailoredSummary === 'string' ? parsed.tailoredSummary.trim() : undefined,
      bulletRewrites: sanitizedBullets,
      coverLetter:
        typeof parsed.coverLetter === 'string' ? parsed.coverLetter.trim() : undefined,
      interviewPrep: sanitizedPrep,
      groundingNotes: sanitizedNotes,
    };
  }

  private buildDeterministicTailoring(
    profile: CandidateProfile,
    dto: TailorResumeRequest,
    matchedSkills: string[],
    adjacentSkills: string[],
    missingSkills: string[],
    rankedProjects: VerifiedProject[]
  ): {
    tailoredSummary: string;
    bulletRewrites: BulletRewrite[];
    coverLetter: string;
    interviewPrep: string[];
    groundingNotes: string[];
  } {
    const topMatched = matchedSkills.slice(0, 6);
    const topProjects = rankedProjects.slice(0, 3);
    const projectNames = topProjects.map((p) => p.name).join(', ');

    const summaryParts: string[] = [];
    if (profile.summary) {
      summaryParts.push(profile.summary.replace(/\.+$/, '') + '.');
    } else {
      summaryParts.push(
        `Software developer applying for ${dto.jobTitle} at ${dto.company}.`
      );
    }

    if (topMatched.length > 0) {
      summaryParts.push(
        `Verified hands-on experience across ${topMatched.join(', ')}${
          projectNames ? `, demonstrated in ${projectNames}` : ''
        }.`
      );
    } else if (projectNames) {
      summaryParts.push(`Public engineering portfolio includes ${projectNames}.`);
    }

    const tailoredSummary = summaryParts.join(' ');

    const bulletRewrites: BulletRewrite[] = [];
    for (const exp of profile.experiences) {
      for (const bullet of exp.bullets.slice(0, 3)) {
        const overlapping = matchedSkills.filter((skill) =>
          bullet.toLowerCase().includes(skill.toLowerCase())
        );
        const emphasized = overlapping.length > 0 ? overlapping : topMatched.slice(0, 2);
        bulletRewrites.push({
          sourceLabel: `${exp.role} (${exp.company})`,
          original: bullet,
          tailored:
            overlapping.length > 0
              ? bullet
              : `${bullet.replace(/\.+$/, '')} — aligned with ${dto.jobTitle} workflows.`,
          matchedKeywords: emphasized,
        });
      }
    }

    for (const proj of topProjects) {
      const candidateBullet = proj.highlights[0] || proj.description;
      if (!candidateBullet) continue;
      const projMatches = proj.technologies.filter((t) =>
        matchedSkills.some((m) => m.toLowerCase() === t.toLowerCase())
      );
      const techSuffix =
        projMatches.length > 0
          ? ` (Verified stack: ${projMatches.join(', ')})`
          : proj.technologies.length > 0
            ? ` (Stack: ${proj.technologies.slice(0, 4).join(', ')})`
            : '';
      bulletRewrites.push({
        sourceLabel: `Project: ${proj.name}`,
        original: candidateBullet,
        tailored: candidateBullet.includes(techSuffix.trim())
          ? candidateBullet
          : `${candidateBullet.replace(/\.+$/, '')}${techSuffix}.`,
        matchedKeywords:
          projMatches.length > 0 ? projMatches : proj.technologies.slice(0, 3),
      });
    }

    const coverLetter = [
      `Dear ${dto.company} Hiring Team,`,
      '',
      `I am writing to apply for the ${dto.jobTitle} position at ${dto.company}. ${
        topMatched.length > 0
          ? `My verified engineering background aligns directly with your stack requirements in ${topMatched.join(
              ', '
            )}.`
          : `My verified software engineering work brings hands-on full-stack delivery experience to this role.`
      }`,
      topProjects.length > 0
        ? `Across recent builds such as ${topProjects
            .map((p) => `${p.name} (${p.technologies.slice(0, 3).join(', ') || 'Software'})`)
            .join(' and ')}, I have focused on clean TypeScript/application architecture, reliable data modeling, and maintainable codebases.`
        : `I prioritize clean, maintainable architecture, strong type safety, and practical product delivery.`,
      adjacentSkills.length > 0 || missingSkills.length > 0
        ? `Where your role calls for ${[...adjacentSkills, ...missingSkills]
            .slice(0, 3)
            .join(', ')}, I bring transferable fundamentals and ramp quickly on unfamiliar tooling. Thank you for reviewing my application.`
        : `Thank you for your time and consideration.`,
      '',
      `Sincerely,`,
      profile.fullName,
    ].join('\n');

    const interviewPrep: string[] = [];
    for (const proj of topProjects) {
      interviewPrep.push(
        `Walk through ${proj.name}: explain architecture decisions around ${
          proj.technologies.slice(0, 4).join(', ') || 'implementation'
        } and trade-offs you made.`
      );
    }
    if (matchedSkills.length > 0) {
      interviewPrep.push(
        `Prepare concrete production/code examples demonstrating ${matchedSkills
          .slice(0, 5)
          .join(', ')}.`
      );
    }
    if (adjacentSkills.length > 0) {
      interviewPrep.push(
        `Bridge adjacent technologies (${adjacentSkills.join(
          ', '
        )}) by connecting them to your verified experience.`
      );
    }
    if (missingSkills.length > 0) {
      interviewPrep.push(
        `Honest gap prep: review fundamentals and documentation for ${missingSkills
          .slice(0, 4)
          .join(', ')} prior to technical screens.`
      );
    }

    const groundingNotes = [
      `Grounded strictly in ${profile.projects.length} verified project(s) and ${profile.experiences.length} experience entry(s).`,
      `Excluded ${missingSkills.length} unverified job skill(s) from resume claims to maintain 100% factual accuracy.`,
    ];

    return {
      tailoredSummary,
      bulletRewrites: bulletRewrites.slice(0, 8),
      coverLetter,
      interviewPrep,
      groundingNotes,
    };
  }
}

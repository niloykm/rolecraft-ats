import { BadRequestException, Injectable } from '@nestjs/common';
import {
  extractSkillsFromText,
  normalizeSkillName,
  type CandidateProfile,
  type IngestProfileRequest,
  type IngestProfileResponse,
  type VerifiedEducation,
  type VerifiedExperience,
  type VerifiedProject,
} from '@rolecraft/shared';
import { StorageService } from '../storage/storage.service';

interface GitHubUser {
  login: string;
  name?: string | null;
  bio?: string | null;
  location?: string | null;
  blog?: string | null;
  email?: string | null;
  html_url: string;
}

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  homepage?: string | null;
  description?: string | null;
  language?: string | null;
  topics?: string[];
  stargazers_count: number;
  fork: boolean;
  updated_at: string;
}

interface ParsedResume {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  links: string[];
  githubUsername?: string;
  summary: string;
  skills: string[];
  experiences: VerifiedExperience[];
  projects: VerifiedProject[];
  education: VerifiedEducation[];
}

@Injectable()
export class ProfileService {
  constructor(private readonly storage: StorageService) {}

  getProfile(): CandidateProfile | null {
    return this.storage.getProfile();
  }

  async ingest(dto: IngestProfileRequest): Promise<IngestProfileResponse> {
    const resumeText = dto.resumeText?.trim() ?? '';
    const normalizedUsername = this.extractGitHubUsername(dto.githubUsername);
    const repoUrls = (dto.repoUrls ?? []).map((u) => u.trim()).filter(Boolean);

    if (!resumeText && !normalizedUsername && repoUrls.length === 0) {
      throw new BadRequestException(
        'Provide resume text, a GitHub username, or repository URLs to ingest.'
      );
    }

    const warnings: string[] = [];
    const parsed = resumeText ? this.parseResumeText(resumeText) : this.emptyParsedResume();

    const effectiveUsername = normalizedUsername || parsed.githubUsername;

    let ghUser: GitHubUser | null = null;
    const ghProjects: VerifiedProject[] = [];
    const ghSkills = new Set<string>();

    if (effectiveUsername) {
      const ghResult = await this.fetchGitHubProfileAndRepos(effectiveUsername);
      ghUser = ghResult.user;
      warnings.push(...ghResult.warnings);
      ghProjects.push(...ghResult.projects);
      for (const skill of ghResult.skills) {
        ghSkills.add(skill);
      }
    }

    if (repoUrls.length > 0) {
      const explicitRepos = await this.fetchExplicitRepos(repoUrls, ghProjects);
      warnings.push(...explicitRepos.warnings);
      ghProjects.push(...explicitRepos.projects);
      for (const skill of explicitRepos.skills) {
        ghSkills.add(skill);
      }
    }

    const mergedProjects = this.mergeProjects(parsed.projects, ghProjects);
    const mergedSkills = this.mergeSkills(
      parsed.skills,
      Array.from(ghSkills),
      mergedProjects
    );

    const links = new Set<string>(parsed.links);
    if (ghUser?.html_url) links.add(ghUser.html_url);
    if (ghUser?.blog) {
      const blogUrl = ghUser.blog.startsWith('http')
        ? ghUser.blog
        : `https://${ghUser.blog}`;
      links.add(blogUrl);
    }

    const fullName =
      dto.fullName?.trim() ||
      parsed.fullName ||
      ghUser?.name?.trim() ||
      effectiveUsername ||
      'Candidate';

    const email = dto.email?.trim() || parsed.email || ghUser?.email?.trim() || undefined;
    const location = parsed.location || ghUser?.location?.trim() || undefined;

    const summary =
      parsed.summary ||
      ghUser?.bio?.trim() ||
      (mergedProjects.length > 0
        ? `Software developer with verified public work across ${mergedSkills
            .slice(0, 8)
            .join(', ')}.`
        : '');

    const profile: CandidateProfile = {
      id: 'primary-candidate',
      fullName,
      email,
      phone: parsed.phone,
      location,
      githubUsername: effectiveUsername,
      githubUrl:
        ghUser?.html_url ||
        (effectiveUsername ? `https://github.com/${effectiveUsername}` : undefined),
      links: Array.from(links),
      summary,
      skills: mergedSkills,
      experiences: parsed.experiences,
      projects: mergedProjects,
      education: parsed.education,
      rawResumeText: resumeText || undefined,
      updatedAt: new Date().toISOString(),
    };

    this.storage.saveProfile(profile);
    return { profile, warnings };
  }

  private emptyParsedResume(): ParsedResume {
    return {
      links: [],
      summary: '',
      skills: [],
      experiences: [],
      projects: [],
      education: [],
    };
  }

  private extractGitHubUsername(raw?: string): string | undefined {
    const trimmed = raw?.trim();
    if (!trimmed) return undefined;
    const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9-]+)(?:\/|$)/i);
    if (urlMatch?.[1]) {
      return urlMatch[1];
    }
    return trimmed.replace(/^@/, '');
  }

  private parseGitHubRepoSlug(url: string): { owner: string; repo: string } | null {
    const match = url.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/|$)/i);
    if (!match?.[1] || !match[2]) return null;
    return { owner: match[1], repo: match[2] };
  }

  private githubHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'rolecraft-ats',
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  private async fetchGitHubProfileAndRepos(username: string): Promise<{
    user: GitHubUser | null;
    projects: VerifiedProject[];
    skills: string[];
    warnings: string[];
  }> {
    const warnings: string[] = [];
    const skills = new Set<string>();
    const headers = this.githubHeaders();

    let user: GitHubUser | null = null;
    try {
      const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (userRes.ok) {
        user = (await userRes.json()) as GitHubUser;
      } else if (userRes.status === 404) {
        warnings.push(`GitHub user "${username}" was not found (HTTP 404).`);
        return { user: null, projects: [], skills: [], warnings };
      } else {
        warnings.push(`GitHub user lookup returned HTTP ${userRes.status}.`);
      }
    } catch (error) {
      warnings.push(
        `Unable to reach GitHub user endpoint: ${error instanceof Error ? error.message : 'network error'}`
      );
      return { user: null, projects: [], skills: [], warnings };
    }

    let repos: GitHubRepo[] = [];
    try {
      const reposRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=20`,
        {
          headers,
          signal: AbortSignal.timeout(6000),
        }
      );
      if (reposRes.ok) {
        repos = (await reposRes.json()) as GitHubRepo[];
      } else {
        warnings.push(`GitHub repositories lookup returned HTTP ${reposRes.status}.`);
      }
    } catch (error) {
      warnings.push(
        `Unable to fetch GitHub repositories: ${error instanceof Error ? error.message : 'network error'}`
      );
    }

    const nonForks = repos.filter((repo) => !repo.fork);
    const candidateRepos = (nonForks.length > 0 ? nonForks : repos).slice(0, 12);

    const readmeEntries = await Promise.allSettled(
      candidateRepos.slice(0, 6).map(async (repo) => {
        const excerpt = await this.fetchRepoReadmeExcerpt(repo.full_name);
        return { id: repo.id, excerpt };
      })
    );

    const readmeMap = new Map<number, string>();
    for (const entry of readmeEntries) {
      if (entry.status === 'fulfilled' && entry.value.excerpt) {
        readmeMap.set(entry.value.id, entry.value.excerpt);
      }
    }

    const projects: VerifiedProject[] = candidateRepos.map((repo) => {
      const readmeExcerpt = readmeMap.get(repo.id);
      const combinedText = [
        repo.name,
        repo.description ?? '',
        repo.language ?? '',
        ...(repo.topics ?? []),
        readmeExcerpt ?? '',
      ].join(' ');

      const extracted = extractSkillsFromText(combinedText);
      const repoLang = repo.language ? normalizeSkillName(repo.language) : '';
      const techSet = new Set<string>(extracted);
      if (repoLang) techSet.add(repoLang);
      for (const topic of repo.topics ?? []) {
        const normalizedTopic = normalizeSkillName(topic);
        if (normalizedTopic && normalizedTopic.length <= 28) {
          techSet.add(normalizedTopic);
        }
      }

      for (const skill of extracted) {
        skills.add(skill);
      }
      if (repoLang) skills.add(repoLang);

      const highlights: string[] = [];
      if (repo.description) {
        highlights.push(repo.description);
      }
      if (readmeExcerpt) {
        const firstSentence = readmeExcerpt
          .split(/(?<=[.!?])\s+/)
          .find((sentence) => sentence.trim().length >= 24);
        if (firstSentence && firstSentence !== repo.description) {
          highlights.push(firstSentence.trim());
        }
      }

      return {
        id: `gh-${repo.id}`,
        name: repo.name,
        source: 'github',
        url: repo.html_url,
        description:
          repo.description?.trim() ||
          readmeExcerpt?.slice(0, 180) ||
          `Public ${repo.language || 'software'} repository on GitHub.`,
        highlights,
        technologies: Array.from(techSet).slice(0, 10),
        stars: repo.stargazers_count,
        language: repo.language ?? undefined,
        updatedAt: repo.updated_at,
        readmeExcerpt,
      };
    });

    return {
      user,
      projects,
      skills: Array.from(skills),
      warnings,
    };
  }

  private async fetchExplicitRepos(
    repoUrls: string[],
    existing: VerifiedProject[]
  ): Promise<{ projects: VerifiedProject[]; skills: string[]; warnings: string[] }> {
    const existingUrls = new Set(existing.map((p) => p.url?.toLowerCase()));
    const projects: VerifiedProject[] = [];
    const skills = new Set<string>();
    const warnings: string[] = [];
    const headers = this.githubHeaders();

    for (const url of repoUrls.slice(0, 8)) {
      const slug = this.parseGitHubRepoSlug(url);
      if (!slug) {
        warnings.push(`Skipped unrecognized repository URL: ${url}`);
        continue;
      }
      const canonicalUrl = `https://github.com/${slug.owner}/${slug.repo}`.toLowerCase();
      if (existingUrls.has(canonicalUrl)) continue;

      try {
        const res = await fetch(
          `https://api.github.com/repos/${slug.owner}/${slug.repo}`,
          { headers, signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) {
          warnings.push(`Could not fetch repository ${slug.owner}/${slug.repo} (HTTP ${res.status}).`);
          continue;
        }
        const repo = (await res.json()) as GitHubRepo;
        const readmeExcerpt = await this.fetchRepoReadmeExcerpt(repo.full_name);
        const combinedText = [
          repo.name,
          repo.description ?? '',
          repo.language ?? '',
          ...(repo.topics ?? []),
          readmeExcerpt ?? '',
        ].join(' ');
        const extracted = extractSkillsFromText(combinedText);
        const techSet = new Set<string>(extracted);
        if (repo.language) {
          const lang = normalizeSkillName(repo.language);
          if (lang) {
            techSet.add(lang);
            skills.add(lang);
          }
        }
        for (const s of extracted) skills.add(s);

        projects.push({
          id: `gh-${repo.id}`,
          name: repo.name,
          source: 'github',
          url: repo.html_url,
          description:
            repo.description?.trim() ||
            readmeExcerpt?.slice(0, 180) ||
            'Public GitHub repository.',
          highlights: repo.description ? [repo.description] : [],
          technologies: Array.from(techSet).slice(0, 10),
          stars: repo.stargazers_count,
          language: repo.language ?? undefined,
          updatedAt: repo.updated_at,
          readmeExcerpt,
        });
        existingUrls.add(canonicalUrl);
      } catch (error) {
        warnings.push(
          `Error fetching ${slug.owner}/${slug.repo}: ${error instanceof Error ? error.message : 'network error'}`
        );
      }
    }

    return { projects, skills: Array.from(skills), warnings };
  }

  private async fetchRepoReadmeExcerpt(fullName: string): Promise<string | undefined> {
    try {
      const headers = {
        ...this.githubHeaders(),
        Accept: 'application/vnd.github.raw+json',
      };
      const res = await fetch(`https://api.github.com/repos/${fullName}/readme`, {
        headers,
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return undefined;
      const raw = await res.text();
      const cleaned = raw
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/^[#>\s*-]+/gm, '')
        .replace(/[#*`~_]{1,}/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return cleaned ? cleaned.slice(0, 380) : undefined;
    } catch {
      return undefined;
    }
  }

  private preprocessLatexIfPresent(raw: string): string {
    const looksLikeLatex =
      /\\documentclass|\\begin\{document\}|\\section\*?\{|\\resumeItem|\\textbf\{/i.test(
        raw
      );
    if (!looksLikeLatex) return raw;

    let text = raw
      .replace(/%.*$/gm, '')
      .replace(/\\documentclass[\s\S]*?\\begin\{document\}/g, '')
      .replace(/\\end\{document\}/g, '');

    text = text
      .replace(/\\href\{([^}]*)\}\{([^}]*)\}/g, '$2 ($1)')
      .replace(/\\url\{([^}]*)\}/g, '$1')
      .replace(/\\section\*?\{([^}]*)\}/g, '\n## $1\n')
      .replace(/\\subsection\*?\{([^}]*)\}/g, '\n### $1\n')
      .replace(
        /\\resumeSubheading\s*\{([^}]*)\}\s*\{([^}]*)\}\s*\{([^}]*)\}\s*\{([^}]*)\}/g,
        '\n$1 — $3 | $2 | $4\n'
      )
      .replace(
        /\\resumeProjectHeading\s*\{([^}]*)\}\s*\{([^}]*)\}/g,
        '\n$1 | $2\n'
      )
      .replace(/\\resumeItem\{([^}]*)\}/g, '- $1')
      .replace(/\\item\b/g, '- ')
      .replace(/\\textbf\{([^}]*)\}/g, '$1')
      .replace(/\\textit\{([^}]*)\}/g, '$1')
      .replace(/\\emph\{([^}]*)\}/g, '$1')
      .replace(/\\small\b|\\large\b|\\Large\b|\\LARGE\b|\\Huge\b|\\scshape\b/gi, '')
      .replace(/\\\\/g, '\n')
      .replace(/\\&/g, '&')
      .replace(/\\%/g, '%')
      .replace(/\\_/g, '_')
      .replace(/\\\$/g, '$')
      .replace(/\\#/g, '#')
      .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, ' ')
      .replace(/[{}]/g, '');

    return text;
  }

  private parseResumeText(raw: string): ParsedResume {
    const normalized = this.preprocessLatexIfPresent(raw).replace(/\r\n/g, '\n');
    const lines = normalized
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const emailMatch = normalized.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    const phoneMatch = normalized.match(/(?:\+?\d[\d\s\-()]{7,18}\d)/);
    const urlMatches = normalized.match(/https?:\/\/[^\s)>,]+/g) ?? [];
    const githubMatch = normalized.match(/github\.com\/([A-Za-z0-9-]+)/i);

    let fullName: string | undefined;
    for (const line of lines.slice(0, 6)) {
      const cleaned = line.replace(/^#+\s*/, '').trim();
      if (
        cleaned &&
        !cleaned.includes('@') &&
        !/https?:\/\//i.test(cleaned) &&
        cleaned.length <= 60 &&
        !/^(summary|experience|projects|skills|education|technical skills)/i.test(
          cleaned
        )
      ) {
        fullName = cleaned.split(/[|•]/)[0]?.trim();
        break;
      }
    }

    type SectionKey =
      | 'header'
      | 'summary'
      | 'experience'
      | 'projects'
      | 'skills'
      | 'education';

    const sections: Record<SectionKey, string[]> = {
      header: [],
      summary: [],
      experience: [],
      projects: [],
      skills: [],
      education: [],
    };

    let currentSection: SectionKey = 'header';
    for (const line of lines) {
      const headingCandidate = line.replace(/^#+\s*/, '').replace(/:$/, '').trim();
      const lower = headingCandidate.toLowerCase();

      if (
        headingCandidate.length <= 40 &&
        /^(summary|professional summary|profile|about|objective)$/.test(lower)
      ) {
        currentSection = 'summary';
        continue;
      }
      if (
        headingCandidate.length <= 40 &&
        /^(experience|work experience|professional experience|employment)$/.test(lower)
      ) {
        currentSection = 'experience';
        continue;
      }
      if (
        headingCandidate.length <= 40 &&
        /^(projects|selected projects|key projects|personal projects)$/.test(lower)
      ) {
        currentSection = 'projects';
        continue;
      }
      if (
        headingCandidate.length <= 45 &&
        /^(skills|technical skills|core competencies|tech stack|technologies)$/.test(lower)
      ) {
        currentSection = 'skills';
        continue;
      }
      if (
        headingCandidate.length <= 40 &&
        /^(education|academic background|academics)$/.test(lower)
      ) {
        currentSection = 'education';
        continue;
      }

      sections[currentSection].push(line);
    }

    const summary = sections.summary.join(' ').trim();
    const experiences = this.parseExperienceLines(sections.experience);
    const projects = this.parseProjectLines(sections.projects);
    const education = this.parseEducationLines(sections.education);

    const explicitSkillsText = sections.skills.join(', ');
    const extractedAllSkills = extractSkillsFromText(normalized);
    const explicitTokens = explicitSkillsText
      .split(/[,;|•\n]/)
      .map((s) => s.replace(/^[-*]\s*/, '').replace(/^[^:]+:\s*/, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 36)
      .map((s) => normalizeSkillName(s));

    const skillSet = new Set<string>([...extractedAllSkills, ...explicitTokens]);

    return {
      fullName,
      email: emailMatch?.[0],
      phone: phoneMatch?.[0]?.trim(),
      links: Array.from(new Set(urlMatches)),
      githubUsername: githubMatch?.[1],
      summary,
      skills: Array.from(skillSet).filter(Boolean),
      experiences,
      projects,
      education,
    };
  }

  private parseExperienceLines(lines: string[]): VerifiedExperience[] {
    const items: VerifiedExperience[] = [];
    let current: VerifiedExperience | null = null;

    for (const line of lines) {
      const isBullet = /^[-*•]\s+/.test(line);
      if (isBullet) {
        const bulletText = line.replace(/^[-*•]\s+/, '').trim();
        if (!current) {
          current = {
            id: `exp-${items.length + 1}`,
            role: 'Software Developer',
            company: 'Verified Experience',
            period: '',
            bullets: [],
          };
          items.push(current);
        }
        if (bulletText) current.bullets.push(bulletText);
        continue;
      }

      const cleaned = line.replace(/^#+\s*/, '').trim();
      const parts = cleaned.split(/\s*[—|–]\s*|\s+\|\s+/).map((p) => p.trim());
      current = {
        id: `exp-${items.length + 1}`,
        role: parts[0] || cleaned,
        company: parts[1] || 'Company',
        period: parts[2] || '',
        location: parts[3],
        bullets: [],
      };
      items.push(current);
    }

    return items.filter((item) => item.role || item.bullets.length > 0);
  }

  private parseProjectLines(lines: string[]): VerifiedProject[] {
    const items: VerifiedProject[] = [];
    let current: VerifiedProject | null = null;

    for (const line of lines) {
      const isBullet = /^[-*•]\s+/.test(line);
      if (isBullet) {
        const bulletText = line.replace(/^[-*•]\s+/, '').trim();
        if (!current) {
          current = {
            id: `res-proj-${items.length + 1}`,
            name: `Project ${items.length + 1}`,
            source: 'resume',
            description: bulletText,
            highlights: [],
            technologies: extractSkillsFromText(bulletText),
          };
          items.push(current);
        }
        if (bulletText) {
          current.highlights.push(bulletText);
          if (!current.description) current.description = bulletText;
          for (const skill of extractSkillsFromText(bulletText)) {
            if (!current.technologies.includes(skill)) {
              current.technologies.push(skill);
            }
          }
        }
        continue;
      }

      const cleaned = line.replace(/^#+\s*/, '').trim();
      const urlMatch = cleaned.match(/https?:\/\/[^\s)]+/);
      const withoutUrl = cleaned.replace(/\(https?:\/\/[^\s)]+\)/g, '').trim();
      const parts = withoutUrl.split(/\s*\|\s*|\s+—\s+/).map((p) => p.trim());
      const name = parts[0]?.replace(/^\[([^\]]+)\].*$/, '$1') || withoutUrl;
      const techLine = parts.slice(1).join(', ');
      const extractedTech = extractSkillsFromText(`${name} ${techLine}`);

      current = {
        id: `res-proj-${items.length + 1}`,
        name,
        source: 'resume',
        url: urlMatch?.[0],
        description: techLine || name,
        highlights: [],
        technologies: extractedTech,
      };
      items.push(current);
    }

    return items.map((proj) => ({
      ...proj,
      description: proj.highlights[0] || proj.description,
    }));
  }

  private parseEducationLines(lines: string[]): VerifiedEducation[] {
    const items: VerifiedEducation[] = [];
    for (const line of lines) {
      if (/^[-*•]\s+/.test(line) && items.length > 0) {
        const last = items[items.length - 1];
        if (last) {
          const detail = line.replace(/^[-*•]\s+/, '').trim();
          last.details = last.details ? `${last.details}; ${detail}` : detail;
        }
        continue;
      }
      const cleaned = line.replace(/^[-*•#]+\s*/, '').trim();
      const parts = cleaned.split(/\s*[|,—]\s*/).map((p) => p.trim());
      items.push({
        id: `edu-${items.length + 1}`,
        degree: parts[0] || cleaned,
        institution: parts[1] || '',
        period: parts[2] || '',
      });
    }
    return items;
  }

  private mergeProjects(
    resumeProjects: VerifiedProject[],
    githubProjects: VerifiedProject[]
  ): VerifiedProject[] {
    const merged: VerifiedProject[] = [...resumeProjects];
    const indexByName = new Map<string, number>();

    merged.forEach((proj, idx) => {
      indexByName.set(proj.name.toLowerCase().replace(/[^a-z0-9]/g, ''), idx);
    });

    for (const gh of githubProjects) {
      const key = gh.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const existingIdx = indexByName.get(key);
      if (existingIdx !== undefined) {
        const existing = merged[existingIdx];
        if (existing) {
          const combinedTech = Array.from(
            new Set([...existing.technologies, ...gh.technologies])
          );
          const combinedHighlights = Array.from(
            new Set([...existing.highlights, ...gh.highlights])
          );
          merged[existingIdx] = {
            ...existing,
            source: 'merged',
            url: existing.url || gh.url,
            stars: gh.stars,
            language: gh.language,
            updatedAt: gh.updatedAt,
            readmeExcerpt: gh.readmeExcerpt,
            technologies: combinedTech,
            highlights: combinedHighlights,
            description: existing.description || gh.description,
          };
        }
      } else {
        indexByName.set(key, merged.length);
        merged.push(gh);
      }
    }

    return merged;
  }

  private mergeSkills(
    resumeSkills: string[],
    githubSkills: string[],
    projects: VerifiedProject[]
  ): string[] {
    const all = new Set<string>();
    for (const s of [...resumeSkills, ...githubSkills]) {
      const normalized = normalizeSkillName(s);
      if (normalized) all.add(normalized);
    }
    for (const proj of projects) {
      for (const tech of proj.technologies) {
        const normalized = normalizeSkillName(tech);
        if (normalized) all.add(normalized);
      }
    }
    return Array.from(all);
  }
}

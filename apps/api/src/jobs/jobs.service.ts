import { Injectable } from '@nestjs/common';
import {
  extractSkillsFromText,
  normalizeSkillName,
  scoreJobAlignment,
  type CandidateProfile,
  type JobListing,
  type JobSearchQuery,
  type JobSearchResponse,
  type JobSource,
} from '@rolecraft/shared';
import { StorageService } from '../storage/storage.service';

interface RawNormalizedJob {
  id: string;
  source: JobSource;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  postedAt: string;
  salary?: string;
  tags: string[];
  description: string;
}

interface CacheEntry {
  fetchedAt: number;
  jobs: RawNormalizedJob[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class JobsService {
  private readonly cache = new Map<JobSource, CacheEntry>();

  constructor(private readonly storage: StorageService) {}

  async search(query: JobSearchQuery): Promise<JobSearchResponse> {
    const requestedSource = query.source ?? 'all';
    const sources: JobSource[] =
      requestedSource === 'all'
        ? ['remotive', 'arbeitnow', 'himalayas']
        : requestedSource === 'manual'
          ? []
          : [requestedSource];

    const warnings: string[] = [];
    const results = await Promise.allSettled(
      sources.map((src) => this.fetchSourceWithCache(src))
    );

    const rawJobs: RawNormalizedJob[] = [];
    results.forEach((result, index) => {
      const src = sources[index];
      if (result.status === 'fulfilled') {
        rawJobs.push(...result.value);
      } else if (src) {
        warnings.push(
          `Source ${src} unavailable: ${
            result.reason instanceof Error ? result.reason.message : 'fetch failed'
          }`
        );
      }
    });

    const q = (query.q ?? '').trim().toLowerCase();
    const stackFilters = (query.stack ?? [])
      .map((s) => s.trim())
      .filter(Boolean);
    const remoteOnly = Boolean(query.remoteOnly);
    const limit = Math.min(60, Math.max(1, query.limit ?? 30));

    const filtered = rawJobs.filter((job) => {
      if (remoteOnly && !job.remote) return false;
      const haystack = `${job.title} ${job.company} ${job.location} ${job.tags.join(
        ' '
      )} ${job.description}`.toLowerCase();

      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        const matchesAllTerms = terms.every((term) => haystack.includes(term));
        if (!matchesAllTerms) return false;
      }

      if (stackFilters.length > 0) {
        const extracted = extractSkillsFromText(haystack).map((s) =>
          s.toLowerCase()
        );
        const matchesStack = stackFilters.some((stackTerm) => {
          const normalized = normalizeSkillName(stackTerm).toLowerCase();
          return (
            extracted.includes(normalized) ||
            haystack.includes(stackTerm.toLowerCase())
          );
        });
        if (!matchesStack) return false;
      }

      return true;
    });

    const profile = this.storage.getProfile();
    const corpus = profile ? this.buildCandidateCorpus(profile) : '';

    const scored: JobListing[] = filtered.map((job) => {
      const fullJobText = `${job.title}\n${job.tags.join(', ')}\n${job.description}`;
      const extractedSkills = extractSkillsFromText(fullJobText);

      if (!profile) {
        return {
          ...job,
          extractedSkills,
          matchScore: 0,
          matchedSkills: [],
          missingSkills: extractedSkills,
          adjacentSkills: [],
        };
      }

      const alignment = scoreJobAlignment(profile.skills, corpus, fullJobText);
      return {
        ...job,
        extractedSkills,
        matchScore: alignment.fitScore,
        matchedSkills: alignment.matchedSkills,
        missingSkills: alignment.missingSkills,
        adjacentSkills: alignment.adjacentSkills,
      };
    });

    scored.sort((a, b) => {
      if (profile && b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
    });

    return {
      jobs: scored.slice(0, limit),
      total: scored.length,
      sourcesQueried: sources,
      warnings,
      profileLoaded: Boolean(profile),
    };
  }

  private buildCandidateCorpus(profile: CandidateProfile): string {
    const parts = [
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
    ];
    return parts.filter(Boolean).join('\n');
  }

  private async fetchSourceWithCache(source: JobSource): Promise<RawNormalizedJob[]> {
    const cached = this.cache.get(source);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached.jobs;
    }

    let jobs: RawNormalizedJob[] = [];
    if (source === 'remotive') jobs = await this.fetchRemotive();
    else if (source === 'arbeitnow') jobs = await this.fetchArbeitnow();
    else if (source === 'himalayas') jobs = await this.fetchHimalayas();

    this.cache.set(source, { fetchedAt: Date.now(), jobs });
    return jobs;
  }

  private async fetchRemotive(): Promise<RawNormalizedJob[]> {
    const url =
      process.env.REMOTIVE_API_URL?.trim() ||
      'https://remotive.com/api/remote-jobs?limit=60';
    const res = await fetch(url, {
      headers: { 'User-Agent': 'rolecraft-ats' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      jobs?: Array<{
        id?: number | string;
        url?: string;
        title?: string;
        company_name?: string;
        tags?: string[];
        publication_date?: string;
        candidate_required_location?: string;
        salary?: string;
        description?: string;
      }>;
    };

    return (data.jobs ?? []).slice(0, 60).map((item, idx) => ({
      id: `remotive-${item.id ?? idx}`,
      source: 'remotive',
      title: item.title?.trim() || 'Untitled Role',
      company: item.company_name?.trim() || 'Company',
      location: item.candidate_required_location?.trim() || 'Remote',
      remote: true,
      url: item.url || 'https://remotive.com',
      postedAt: this.normalizeIsoDate(item.publication_date),
      salary: item.salary?.trim() || undefined,
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
      description: this.stripHtml(item.description ?? ''),
    }));
  }

  private async fetchArbeitnow(): Promise<RawNormalizedJob[]> {
    const url =
      process.env.ARBEITNOW_API_URL?.trim() ||
      'https://www.arbeitnow.com/api/job-board-api';
    const res = await fetch(url, {
      headers: { 'User-Agent': 'rolecraft-ats' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      data?: Array<{
        slug?: string;
        company_name?: string;
        title?: string;
        description?: string;
        remote?: boolean;
        url?: string;
        tags?: string[];
        location?: string;
        created_at?: number | string;
      }>;
    };

    return (data.data ?? []).slice(0, 60).map((item, idx) => ({
      id: `arbeitnow-${item.slug ?? idx}`,
      source: 'arbeitnow',
      title: item.title?.trim() || 'Untitled Role',
      company: item.company_name?.trim() || 'Company',
      location: item.location?.trim() || (item.remote ? 'Remote' : 'Unspecified'),
      remote: Boolean(item.remote),
      url: item.url || 'https://www.arbeitnow.com',
      postedAt: this.normalizeIsoDate(item.created_at),
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
      description: this.stripHtml(item.description ?? ''),
    }));
  }

  private async fetchHimalayas(): Promise<RawNormalizedJob[]> {
    const baseUrl =
      process.env.HIMALAYAS_API_URL?.trim() || 'https://himalayas.app/jobs/api';
    const url = baseUrl.includes('?') ? baseUrl : `${baseUrl}?limit=40`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'rolecraft-ats' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      jobs?: Array<{
        guid?: string;
        title?: string;
        excerpt?: string;
        description?: string;
        companyName?: string;
        minSalary?: number | null;
        maxSalary?: number | null;
        currency?: string | null;
        locationRestrictions?: string[];
        categories?: string[];
        pubDate?: number | string;
        applicationLink?: string;
      }>;
    };

    return (data.jobs ?? []).slice(0, 40).map((item, idx) => {
      const locations = Array.isArray(item.locationRestrictions)
        ? item.locationRestrictions.filter(Boolean)
        : [];
      const salary =
        item.minSalary && item.maxSalary
          ? `${item.currency || 'USD'} ${item.minSalary.toLocaleString()}–${item.maxSalary.toLocaleString()}`
          : undefined;

      return {
        id: `himalayas-${idx}-${encodeURIComponent(item.guid ?? item.title ?? String(idx)).slice(0, 24)}`,
        source: 'himalayas',
        title: item.title?.trim() || 'Untitled Role',
        company: item.companyName?.trim() || 'Company',
        location: locations.length > 0 ? locations.join(', ') : 'Remote (Worldwide)',
        remote: true,
        url: item.applicationLink || item.guid || 'https://himalayas.app',
        postedAt: this.normalizeIsoDate(item.pubDate),
        salary,
        tags: Array.isArray(item.categories) ? item.categories.slice(0, 8) : [],
        description: this.stripHtml(item.description || item.excerpt || ''),
      };
    });
  }

  private normalizeIsoDate(value?: number | string): string {
    if (!value) return new Date().toISOString();
    if (typeof value === 'number') {
      const ms = value < 1e12 ? value * 1000 : value;
      return new Date(ms).toISOString();
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }

  private stripHtml(raw: string): string {
    if (!raw) return '';
    return raw
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 3500);
  }
}

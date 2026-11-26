import type {
  CandidateProfile,
  HealthResponse,
  IngestProfileRequest,
  IngestProfileResponse,
  JobListing,
  JobSearchQuery,
  JobSearchResponse,
  TailoredVersion,
  TailorResumeRequest,
} from '@rolecraft/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '';

const PROFILE_STORAGE_KEY = 'rolecraft.profile';
const VERSIONS_STORAGE_KEY = 'rolecraft.versions';
const PENDING_JOB_KEY = 'rolecraft.pending_job';

function readLocalProfile(): CandidateProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CandidateProfile) : null;
  } catch {
    return null;
  }
}

function writeLocalProfile(profile: CandidateProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // ignore storage quota errors
  }
}

function readLocalVersions(): TailoredVersion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VERSIONS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as TailoredVersion[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVersions(versions: TailoredVersion[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      VERSIONS_STORAGE_KEY,
      JSON.stringify(versions.slice(0, 50))
    );
  } catch {
    // ignore storage quota errors
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(', ');
      } else if (typeof errBody.message === 'string') {
        message = errBody.message;
      }
    } catch {
      // keep fallback error message
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export async function fetchProfile(): Promise<CandidateProfile | null> {
  try {
    const data = await requestJson<{ profile: CandidateProfile | null }>('/api/profile');
    if (data.profile) {
      writeLocalProfile(data.profile);
      return data.profile;
    }
  } catch {
    // fall back to localStorage below
  }
  return readLocalProfile();
}

export async function ingestProfile(
  payload: IngestProfileRequest
): Promise<IngestProfileResponse> {
  const result = await requestJson<IngestProfileResponse>('/api/profile/ingest', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  writeLocalProfile(result.profile);
  return result;
}

export async function searchJobs(query: JobSearchQuery): Promise<JobSearchResponse> {
  if (!API_BASE) {
    return requestJson<JobSearchResponse>('/api/jobs/search', {
      method: 'POST',
      body: JSON.stringify({
        ...query,
        profile: readLocalProfile(),
      }),
    });
  }

  const params = new URLSearchParams();
  if (query.q?.trim()) params.set('q', query.q.trim());
  if (query.stack && query.stack.length > 0) {
    params.set('stack', query.stack.join(','));
  }
  if (query.remoteOnly) params.set('remoteOnly', 'true');
  if (query.source && query.source !== 'all') params.set('source', query.source);
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return requestJson<JobSearchResponse>(`/api/jobs/search${qs ? `?${qs}` : ''}`);
}

export async function tailorResume(
  payload: TailorResumeRequest
): Promise<TailoredVersion> {
  const localProfile = readLocalProfile();
  const body: TailorResumeRequest = {
    ...payload,
    profile: payload.profile ?? localProfile ?? undefined,
  };

  const version = await requestJson<TailoredVersion>('/api/resumes/tailor', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const existing = readLocalVersions().filter((v) => v.id !== version.id);
  writeLocalVersions([version, ...existing]);
  return version;
}

export async function fetchSavedVersions(): Promise<TailoredVersion[]> {
  const local = readLocalVersions();
  try {
    const data = await requestJson<{ versions: TailoredVersion[] }>(
      '/api/resumes/versions'
    );
    const mergedMap = new Map<string, TailoredVersion>();
    for (const v of data.versions) mergedMap.set(v.id, v);
    for (const v of local) {
      if (!mergedMap.has(v.id)) mergedMap.set(v.id, v);
    }
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    writeLocalVersions(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function deleteSavedVersion(id: string): Promise<void> {
  writeLocalVersions(readLocalVersions().filter((v) => v.id !== id));
  try {
    await requestJson<{ deleted: boolean; id: string }>(
      `/api/resumes/versions/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  } catch {
    // ignore if serverless cold-started and didn't have this id in /tmp
  }
}

export interface PendingTailorJob {
  jobId?: string;
  jobTitle: string;
  company: string;
  location?: string;
  jobUrl?: string;
  jobDescription: string;
  source?: JobListing['source'];
}

export function savePendingJobForTailor(job: PendingTailorJob): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(PENDING_JOB_KEY, JSON.stringify(job));
}

export function readPendingJobForTailor(): PendingTailorJob | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(PENDING_JOB_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingTailorJob;
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

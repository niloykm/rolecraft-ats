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

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000';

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
  const data = await requestJson<{ profile: CandidateProfile | null }>('/api/profile');
  return data.profile;
}

export async function ingestProfile(
  payload: IngestProfileRequest
): Promise<IngestProfileResponse> {
  return requestJson<IngestProfileResponse>('/api/profile/ingest', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function searchJobs(query: JobSearchQuery): Promise<JobSearchResponse> {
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
  return requestJson<TailoredVersion>('/api/resumes/tailor', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSavedVersions(): Promise<TailoredVersion[]> {
  const data = await requestJson<{ versions: TailoredVersion[] }>(
    '/api/resumes/versions'
  );
  return data.versions;
}

export async function deleteSavedVersion(id: string): Promise<void> {
  await requestJson<{ deleted: boolean; id: string }>(
    `/api/resumes/versions/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

const PENDING_JOB_KEY = 'rolecraft.pending_job';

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

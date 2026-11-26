export type JobSource = 'remotive' | 'arbeitnow' | 'himalayas' | 'manual';

export interface VerifiedProject {
  id: string;
  name: string;
  source: 'github' | 'resume' | 'merged';
  url?: string;
  description: string;
  highlights: string[];
  technologies: string[];
  stars?: number;
  language?: string;
  updatedAt?: string;
  readmeExcerpt?: string;
}

export interface VerifiedExperience {
  id: string;
  role: string;
  company: string;
  period: string;
  location?: string;
  bullets: string[];
}

export interface VerifiedEducation {
  id: string;
  degree: string;
  institution: string;
  period: string;
  details?: string;
}

export interface CandidateProfile {
  id: string;
  fullName: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  githubUsername?: string;
  githubUrl?: string;
  links: string[];
  summary: string;
  skills: string[];
  experiences: VerifiedExperience[];
  projects: VerifiedProject[];
  education: VerifiedEducation[];
  rawResumeText?: string;
  updatedAt: string;
}

export interface IngestProfileRequest {
  resumeText?: string;
  githubUsername?: string;
  repoUrls?: string[];
  fullName?: string;
  email?: string;
}

export interface IngestProfileResponse {
  profile: CandidateProfile;
  warnings: string[];
}

export interface JobListing {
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
  extractedSkills: string[];
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  adjacentSkills: string[];
}

export interface JobSearchQuery {
  q?: string;
  stack?: string[];
  remoteOnly?: boolean;
  source?: JobSource | 'all';
  limit?: number;
}

export interface JobSearchResponse {
  jobs: JobListing[];
  total: number;
  sourcesQueried: JobSource[];
  warnings: string[];
  profileLoaded: boolean;
}

export interface TailorResumeRequest {
  jobId?: string;
  jobTitle: string;
  company: string;
  location?: string;
  jobUrl?: string;
  jobDescription: string;
  source?: JobSource;
  profile?: CandidateProfile;
}

export interface BulletRewrite {
  sourceLabel: string;
  original: string;
  tailored: string;
  matchedKeywords: string[];
}

export interface TailoredVersion {
  id: string;
  createdAt: string;
  jobTitle: string;
  company: string;
  location?: string;
  jobUrl?: string;
  source: JobSource;
  mode: 'gemini' | 'deterministic';
  modelUsed?: string;
  fitScore: number;
  atsReadinessScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  adjacentSkills: string[];
  tailoredSummary: string;
  selectedSkills: string[];
  bulletRewrites: BulletRewrite[];
  tailoredMarkdown: string;
  tailoredLatex: string;
  tailoredPlainText: string;
  coverLetter: string;
  interviewPrep: string[];
  groundingNotes: string[];
}

export interface HealthResponse {
  status: 'ok';
  geminiConfigured: boolean;
  geminiModel: string;
  githubTokenConfigured: boolean;
  timestamp: string;
}

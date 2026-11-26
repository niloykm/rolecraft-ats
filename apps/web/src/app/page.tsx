'use client';

import type { CandidateProfile, VerifiedProject } from '@rolecraft/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderGit2,
  Github,
  GraduationCap,
  Loader2,
  Star,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Accordion } from '@/components/motion/Accordion';
import { Reveal } from '@/components/motion/Reveal';
import { SegmentedTabs } from '@/components/motion/SegmentedTabs';
import { fetchProfile, ingestProfile } from '@/lib/api';

type EvidenceTab = 'projects' | 'experience' | 'education';

export default function EvidencePage() {
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [githubUsername, setGithubUsername] = useState('niloykm');
  const [repoUrlsText, setRepoUrlsText] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [fullNameOverride, setFullNameOverride] = useState('');
  const [emailOverride, setEmailOverride] = useState('');

  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EvidenceTab>('projects');

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          setProfile(loaded);
          if (loaded.githubUsername) setGithubUsername(loaded.githubUsername);
          if (loaded.rawResumeText) setResumeText(loaded.rawResumeText);
        }
      })
      .catch(() => {
        // handled cleanly if API is still starting
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function runIngest(overrideUsername?: string) {
    setError(null);
    setStatusMessage(null);
    setWarnings([]);
    setSubmitting(true);

    try {
      const repoUrls = repoUrlsText
        .split(/[\n,]+/)
        .map((line) => line.trim())
        .filter(Boolean);

      const response = await ingestProfile({
        githubUsername: (overrideUsername ?? githubUsername).trim() || undefined,
        resumeText: resumeText.trim() || undefined,
        repoUrls: repoUrls.length > 0 ? repoUrls : undefined,
        fullName: fullNameOverride.trim() || undefined,
        email: emailOverride.trim() || undefined,
      });

      setProfile(response.profile);
      setWarnings(response.warnings);
      setStatusMessage(
        `Ingested ${response.profile.skills.length} verified skills and ${response.profile.projects.length} projects.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest profile');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void runIngest();
  }

  function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setResumeText(reader.result);
        setStatusMessage(`Loaded "${file.name}" into resume editor. Submit to ingest.`);
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
            Step 1 — Verified Career Evidence Graph
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Ingest Resume &amp; GitHub Evidence
          </h1>
          <p className="text-sm text-[var(--text-secondary)] sm:text-base">
            Parse your real resume and public GitHub repositories into a verified store.
            Tailored resumes cite only documented projects, skills, and metrics.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setGithubUsername('niloykm');
              void runIngest('niloykm');
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50 disabled:opacity-60"
          >
            <Github className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Load niloykm GitHub</span>
          </button>

          {profile && (
            <Link
              href="/jobs"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <span>Discover Matching Jobs</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xs"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Source Inputs
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Supports plain text, Markdown, and LaTeX (<code className="font-mono">.tex</code>) resumes plus public GitHub metadata.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="github-username"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                GitHub Username or Profile URL
              </label>
              <div className="relative">
                <Github className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="github-username"
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="niloykm"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="resume-text"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Resume Content (Text / Markdown / LaTeX)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload File</span>
                  <input
                    type="file"
                    accept=".txt,.md,.tex,.latex"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <textarea
                id="resume-text"
                rows={9}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume sections (Summary, Experience, Projects, Technical Skills, Education) or upload a .tex / .md / .txt file..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="repo-urls"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Specific Repository URLs (optional)
              </label>
              <textarea
                id="repo-urls"
                rows={2}
                value={repoUrlsText}
                onChange={(e) => setRepoUrlsText(e.target.value)}
                placeholder="https://github.com/niloykm/NexusOps"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
              />
            </div>

            <Accordion
              title="Optional Contact Overrides"
              subtitle="Override parsed candidate name or email"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="override-name"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Full Name
                  </label>
                  <input
                    id="override-name"
                    type="text"
                    value={fullNameOverride}
                    onChange={(e) => setFullNameOverride(e.target.value)}
                    placeholder="Optional override"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="override-email"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Email
                  </label>
                  <input
                    id="override-email"
                    type="email"
                    value={emailOverride}
                    onChange={(e) => setEmailOverride(e.target.value)}
                    placeholder="Optional override"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </Accordion>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {statusMessage && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--success)]/25 bg-[var(--success-bg)] p-3 text-xs text-[var(--success)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-[var(--warning)]/25 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning)]">
                {warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Building Evidence Graph...</span>
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  <span>Ingest Evidence</span>
                </>
              )}
            </button>
          </form>
        </Reveal>

        <div className="lg:col-span-7">
          {loadingProfile ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              Loading stored candidate profile...
            </div>
          ) : !profile ? (
            <Reveal>
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  No Career Evidence Graph Ingested Yet
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Enter a GitHub username (such as <code className="font-mono">niloykm</code>) or paste/upload your resume on the left. RoleCraft ATS extracts verified projects, repository stacks, and experience bullets without inventing unverified claims.
                </p>
              </div>
            </Reveal>
          ) : (
            <div className="space-y-5">
              <Reveal>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xs">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                        {profile.fullName}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                        {profile.email && <span>{profile.email}</span>}
                        {profile.location && <span>{profile.location}</span>}
                        {profile.githubUrl && (
                          <a
                            href={profile.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            <Github className="h-3.5 w-3.5" />
                            <span>@{profile.githubUsername}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5">
                        <div className="tabular-nums font-mono text-base font-bold text-[var(--text-primary)]">
                          {profile.skills.length}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">Skills</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5">
                        <div className="tabular-nums font-mono text-base font-bold text-[var(--text-primary)]">
                          {profile.projects.length}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">Projects</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5">
                        <div className="tabular-nums font-mono text-base font-bold text-[var(--text-primary)]">
                          {profile.experiences.length}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">Roles</div>
                      </div>
                    </div>
                  </div>

                  {profile.summary && (
                    <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-sm text-[var(--text-secondary)]">
                      {profile.summary}
                    </p>
                  )}

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Verified Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </Reveal>

              <div className="flex items-center justify-between gap-3">
                <SegmentedTabs
                  layoutId="evidence-section-tabs"
                  ariaLabel="Verified evidence categories"
                  value={activeTab}
                  onChange={setActiveTab}
                  options={[
                    {
                      value: 'projects',
                      label: 'Projects',
                      count: profile.projects.length,
                    },
                    {
                      value: 'experience',
                      label: 'Experience',
                      count: profile.experiences.length,
                    },
                    {
                      value: 'education',
                      label: 'Education',
                      count: profile.education.length,
                    },
                  ]}
                />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                  {activeTab === 'projects' &&
                    (profile.projects.length === 0 ? (
                      <EmptyEvidenceCard label="No projects parsed yet." />
                    ) : (
                      profile.projects.map((project) => (
                        <ProjectCard key={project.id} project={project} />
                      ))
                    ))}

                  {activeTab === 'experience' &&
                    (profile.experiences.length === 0 ? (
                      <EmptyEvidenceCard label="No work experience entries in current profile. Paste or upload your resume to include work history." />
                    ) : (
                      profile.experiences.map((exp) => (
                        <div
                          key={exp.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-[var(--accent-primary)]" />
                              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {exp.role} — {exp.company}
                              </h3>
                            </div>
                            {exp.period && (
                              <span className="tabular-nums font-mono text-xs text-[var(--text-muted)]">
                                {exp.period}
                              </span>
                            )}
                          </div>
                          {exp.bullets.length > 0 && (
                            <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
                              {exp.bullets.map((bullet, idx) => (
                                <li key={`${exp.id}-b-${idx}`}>{bullet}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))
                    ))}

                  {activeTab === 'education' &&
                    (profile.education.length === 0 ? (
                      <EmptyEvidenceCard label="No education entries in current profile. Paste or upload your resume to include academic records." />
                    ) : (
                      profile.education.map((edu) => (
                        <div
                          key={edu.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <GraduationCap className="h-4 w-4 text-[var(--accent-primary)]" />
                              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {edu.degree}
                              </h3>
                            </div>
                            {edu.period && (
                              <span className="tabular-nums font-mono text-xs text-[var(--text-muted)]">
                                {edu.period}
                              </span>
                            )}
                          </div>
                          {edu.institution && (
                            <p className="mt-1 text-sm text-[var(--text-secondary)]">
                              {edu.institution}
                            </p>
                          )}
                          {edu.details && (
                            <p className="mt-1 text-xs text-[var(--text-muted)]">
                              {edu.details}
                            </p>
                          )}
                        </div>
                      ))
                    ))}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: VerifiedProject }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderGit2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {project.name}
          </h3>
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {project.source}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          {typeof project.stars === 'number' && (
            <span className="tabular-nums inline-flex items-center gap-1 font-mono">
              <Star className="h-3.5 w-3.5" />
              {project.stars}
            </span>
          )}
          {project.url && (
            <a
              href={project.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
            >
              <span>Repo</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <p className="mt-2 text-sm text-[var(--text-secondary)]">{project.description}</p>

      {project.technologies.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {project.technologies.map((tech) => (
            <span
              key={tech}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]"
            >
              {tech}
            </span>
          ))}
        </div>
      )}

      {(project.highlights.length > 0 || project.readmeExcerpt) && (
        <div className="mt-3">
          <Accordion title="Highlights & README Evidence">
            <div className="space-y-2 text-xs">
              {project.highlights.length > 0 && (
                <ul className="list-disc space-y-1 pl-4">
                  {project.highlights.map((item, idx) => (
                    <li key={`${project.id}-h-${idx}`}>{item}</li>
                  ))}
                </ul>
              )}
              {project.readmeExcerpt && (
                <p className="rounded-lg bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {project.readmeExcerpt}
                </p>
              )}
            </div>
          </Accordion>
        </div>
      )}
    </div>
  );
}

function EmptyEvidenceCard({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
      {label}
    </div>
  );
}

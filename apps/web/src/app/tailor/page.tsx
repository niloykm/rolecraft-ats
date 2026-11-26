'use client';

import type { CandidateProfile, TailoredVersion } from '@rolecraft/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileCheck2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Accordion } from '@/components/motion/Accordion';
import { Reveal } from '@/components/motion/Reveal';
import { SegmentedTabs } from '@/components/motion/SegmentedTabs';
import {
  downloadTextFile,
  fetchProfile,
  readPendingJobForTailor,
  tailorResume,
} from '@/lib/api';

type OutputTab = 'resume' | 'bullets' | 'cover' | 'prep';
type ResumeFormat = 'markdown' | 'latex' | 'text';

const SAMPLE_ROLE = {
  jobTitle: 'Full-Stack Software Engineer (Next.js / NestJS)',
  company: 'Product Engineering Team',
  location: 'Remote',
  jobDescription:
    'We are looking for a Full-Stack Software Engineer experienced with TypeScript, Next.js (App Router), React, Tailwind CSS, NestJS, Node.js, PostgreSQL, MongoDB, Docker, and CI/CD pipelines. You will design clean REST APIs, build responsive accessible web interfaces, maintain strict TypeScript contracts across frontend and backend, and ship tested production features.',
};

export default function TailorPage() {
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [source, setSource] = useState<'remotive' | 'arbeitnow' | 'himalayas' | 'manual'>('manual');
  const [jobDescription, setJobDescription] = useState('');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TailoredVersion | null>(null);

  const [activeTab, setActiveTab] = useState<OutputTab>('resume');
  const [resumeFormat, setResumeFormat] = useState<ResumeFormat>('markdown');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch(() => {
        // ignore startup check
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    const pending = readPendingJobForTailor();
    if (pending) {
      setJobTitle(pending.jobTitle);
      setCompany(pending.company);
      setLocation(pending.location || '');
      setJobUrl(pending.jobUrl || '');
      setJobDescription(pending.jobDescription);
      setSource(pending.source || 'manual');
    }

    return () => {
      active = false;
    };
  }, []);

  async function handleGenerate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setGenerating(true);

    try {
      const tailored = await tailorResume({
        jobTitle: jobTitle.trim(),
        company: company.trim(),
        location: location.trim() || undefined,
        jobUrl: jobUrl.trim() || undefined,
        jobDescription: jobDescription.trim(),
        source,
      });
      setResult(tailored);
      setActiveTab('resume');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to tailor resume');
    } finally {
      setGenerating(false);
    }
  }

  function handleLoadSampleRole() {
    setJobTitle(SAMPLE_ROLE.jobTitle);
    setCompany(SAMPLE_ROLE.company);
    setLocation(SAMPLE_ROLE.location);
    setJobUrl('');
    setSource('manual');
    setJobDescription(SAMPLE_ROLE.jobDescription);
  }

  async function copyContent(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // clipboard blocked
    }
  }

  const activeResumeContent = result
    ? resumeFormat === 'markdown'
      ? result.tailoredMarkdown
      : resumeFormat === 'latex'
        ? result.tailoredLatex
        : result.tailoredPlainText
    : '';

  const activeFileExt =
    resumeFormat === 'markdown' ? 'md' : resumeFormat === 'latex' ? 'tex' : 'txt';

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
            Step 3 — ATS &amp; HR Alignment Studio
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Tailor Grounded Resume &amp; Application Kit
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Generate single-column ATS resumes (Markdown, LaTeX, Plain Text), grounded bullet rewrites, cover letters, and interview prep strictly from your verified profile.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSampleRole}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>Load Sample Full-Stack JD</span>
        </button>
      </section>

      {!loadingProfile && !profile && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-[var(--warning)]">
            No candidate profile ingested yet. Load your resume or GitHub repositories before generating a tailored resume.
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            Go to Evidence Page
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <form
            onSubmit={handleGenerate}
            className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Target Role Details
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="tailor-title"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Job Title
              </label>
              <input
                id="tailor-title"
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Full-Stack Software Engineer"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="tailor-company"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Company
                </label>
                <input
                  id="tailor-company"
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company Name"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tailor-location"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Location
                </label>
                <input
                  id="tailor-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Remote"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tailor-jd"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Job Description
              </label>
              <textarea
                id="tailor-jd"
                rows={10}
                required
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job description to match against your verified skills and repositories..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm leading-relaxed text-[var(--text-primary)]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={generating || !profile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Aligning &amp; Generating ATS Package...</span>
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4" />
                  <span>Generate Tailored ATS Package</span>
                </>
              )}
            </button>
          </form>
        </Reveal>

        <div className="min-w-0 lg:col-span-7">
          {!result ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Ready to Tailor
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Fill in or select a job from the Jobs tab, then generate your tailored package. Every run computes an honest fit score, separates verified skills from missing requirements, and exports clean single-column Markdown, LaTeX, and Plain Text resumes.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <Reveal>
                <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                      <p className="text-xs text-[var(--text-muted)]">Honest Fit Score</p>
                      <p className="tabular-nums mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
                        {result.fitScore}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                      <p className="text-xs text-[var(--text-muted)]">ATS Readiness</p>
                      <p className="tabular-nums mt-1 font-mono text-2xl font-bold text-[var(--accent-primary)]">
                        {result.atsReadinessScore}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                      <p className="text-xs text-[var(--text-muted)]">Generation Mode</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
                        {result.mode === 'gemini'
                          ? `Gemini (${result.modelUsed || 'AI'})`
                          : 'Deterministic Grounded'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <SkillGroup
                      title="Matched Skills"
                      items={result.matchedSkills}
                      tone="success"
                      emptyText="No direct dictionary match"
                    />
                    <SkillGroup
                      title="Adjacent / Transferable"
                      items={result.adjacentSkills}
                      tone="warning"
                      emptyText="None detected"
                    />
                    <SkillGroup
                      title="Missing (Not Claimed)"
                      items={result.missingSkills}
                      tone="neutral"
                      emptyText="No gaps detected"
                    />
                  </div>

                  <Accordion title="Grounding & Verification Audit">
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                      {result.groundingNotes.map((note, idx) => (
                        <li key={`note-${idx}`}>{note}</li>
                      ))}
                    </ul>
                  </Accordion>
                </div>
              </Reveal>

              <SegmentedTabs
                layoutId="tailor-output-tabs"
                ariaLabel="Tailored output sections"
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  { value: 'resume', label: 'ATS Resume' },
                  {
                    value: 'bullets',
                    label: 'Bullet Rewrites',
                    count: result.bulletRewrites.length,
                  },
                  { value: 'cover', label: 'Cover Letter' },
                  {
                    value: 'prep',
                    label: 'Interview Prep',
                    count: result.interviewPrep.length,
                  },
                ]}
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                >
                  {activeTab === 'resume' && (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <SegmentedTabs
                          layoutId="resume-format-tabs"
                          ariaLabel="Resume export format"
                          value={resumeFormat}
                          onChange={setResumeFormat}
                          options={[
                            { value: 'markdown', label: 'Markdown' },
                            { value: 'latex', label: 'LaTeX' },
                            { value: 'text', label: 'Plain Text' },
                          ]}
                        />

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyContent('resume', activeResumeContent)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                          >
                            {copiedKey === 'resume' ? (
                              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedKey === 'resume' ? 'Copied' : 'Copy'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile(
                                `${result.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-resume.${activeFileExt}`,
                                activeResumeContent
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download .{activeFileExt}</span>
                          </button>
                        </div>
                      </div>

                      <pre className="max-h-[540px] overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                        {activeResumeContent}
                      </pre>
                    </div>
                  )}

                  {activeTab === 'bullets' && (
                    <div className="space-y-3">
                      {result.bulletRewrites.length === 0 ? (
                        <p className="text-sm text-[var(--text-muted)]">
                          No bullet points available to rewrite. Add project or experience highlights on the Evidence page.
                        </p>
                      ) : (
                        result.bulletRewrites.map((item, idx) => (
                          <div
                            key={`rewrite-${idx}`}
                            className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                                {item.sourceLabel}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {item.matchedKeywords.map((kw) => (
                                  <span
                                    key={`${idx}-${kw}`}
                                    className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-primary)]"
                                  >
                                    {kw}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-[var(--text-muted)]">
                              <strong>Original:</strong> {item.original}
                            </p>
                            <p className="text-sm text-[var(--text-primary)]">
                              <strong>Tailored:</strong> {item.tailored}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTab === 'cover' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => copyContent('cover', result.coverLetter)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                        >
                          {copiedKey === 'cover' ? (
                            <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedKey === 'cover' ? 'Copied' : 'Copy Letter'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${result.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cover-letter.txt`,
                              result.coverLetter
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download .txt</span>
                        </button>
                      </div>

                      <div className="whitespace-pre-line rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
                        {result.coverLetter}
                      </div>
                    </div>
                  )}

                  {activeTab === 'prep' && (
                    <ol className="list-decimal space-y-2.5 pl-5 text-sm text-[var(--text-secondary)]">
                      {result.interviewPrep.map((note, idx) => (
                        <li key={`prep-${idx}`}>{note}</li>
                      ))}
                    </ol>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SkillGroup({
  title,
  items,
  tone,
  emptyText,
}: {
  title: string;
  items: string[];
  tone: 'success' | 'warning' | 'neutral';
  emptyText: string;
}) {
  const pillStyle =
    tone === 'success'
      ? 'border-[var(--success)]/25 bg-[var(--success-bg)] text-[var(--success)]'
      : tone === 'warning'
        ? 'border-[var(--warning)]/25 bg-[var(--warning-bg)] text-[var(--warning)]'
        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]';

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <p className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
        {title}{' '}
        <span className="tabular-nums font-mono text-[var(--text-muted)]">
          ({items.length})
        </span>
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className={`rounded border px-2 py-0.5 font-mono text-[11px] ${pillStyle}`}
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

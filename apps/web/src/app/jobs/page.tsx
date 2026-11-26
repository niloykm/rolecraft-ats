'use client';

import type { JobListing, JobSearchResponse, JobSource } from '@rolecraft/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Accordion } from '@/components/motion/Accordion';
import { Reveal } from '@/components/motion/Reveal';
import { SegmentedTabs } from '@/components/motion/SegmentedTabs';
import { savePendingJobForTailor, searchJobs } from '@/lib/api';

type JobsMode = 'boards' | 'paste';
type SourceFilter = 'all' | 'remotive' | 'arbeitnow' | 'himalayas';

const STACK_CHIPS = [
  'Next.js',
  'NestJS',
  'TypeScript',
  'React',
  'Node.js',
  'PostgreSQL',
  'Full-Stack',
  'Frontend',
];

export default function JobsPage() {
  const router = useRouter();
  const [mode, setMode] = useState<JobsMode>('boards');

  const [query, setQuery] = useState('TypeScript');
  const [selectedStacks, setSelectedStacks] = useState<string[]>([]);
  const [source, setSource] = useState<SourceFilter>('all');
  const [remoteOnly, setRemoteOnly] = useState(false);

  const [results, setResults] = useState<JobSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [manualTitle, setManualTitle] = useState('');
  const [manualCompany, setManualCompany] = useState('');
  const [manualLocation, setManualLocation] = useState('Remote');
  const [manualUrl, setManualUrl] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  async function runSearch(
    nextQuery = query,
    nextStacks = selectedStacks,
    nextSource = source,
    nextRemoteOnly = remoteOnly
  ) {
    setLoading(true);
    setError(null);
    try {
      const data = await searchJobs({
        q: nextQuery,
        stack: nextStacks,
        source: nextSource as JobSource | 'all',
        remoteOnly: nextRemoteOnly,
        limit: 30,
      });
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch public jobs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch('TypeScript', [], 'all', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    void runSearch(query, selectedStacks, source, remoteOnly);
  }

  function toggleStackChip(chip: string) {
    const updated = selectedStacks.includes(chip)
      ? selectedStacks.filter((item) => item !== chip)
      : [...selectedStacks, chip];
    setSelectedStacks(updated);
    void runSearch(query, updated, source, remoteOnly);
  }

  function handleTailorJob(job: JobListing) {
    savePendingJobForTailor({
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      jobUrl: job.url,
      jobDescription: job.description,
      source: job.source,
    });
    router.push('/tailor');
  }

  function handleManualSubmit(event: FormEvent) {
    event.preventDefault();
    setManualError(null);
    if (!manualTitle.trim() || !manualCompany.trim() || manualDescription.trim().length < 20) {
      setManualError(
        'Enter a job title, company name, and a job description of at least 20 characters.'
      );
      return;
    }

    savePendingJobForTailor({
      jobTitle: manualTitle.trim(),
      company: manualCompany.trim(),
      location: manualLocation.trim() || undefined,
      jobUrl: manualUrl.trim() || undefined,
      jobDescription: manualDescription.trim(),
      source: 'manual',
    });
    router.push('/tailor');
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
            Step 2 — Real-World Job Discovery &amp; Alignment
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Live Public Job Feeds &amp; Custom Roles
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Pull real public listings from Remotive, Arbeitnow, and Himalayas scored against your verified skills, or paste any job description directly.
          </p>
        </div>

        <SegmentedTabs
          layoutId="jobs-mode-tabs"
          ariaLabel="Job input mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'boards', label: 'Live Public Boards' },
            { value: 'paste', label: 'Paste Any Job Description' },
          ]}
        />
      </section>

      <AnimatePresence mode="wait">
        {mode === 'boards' ? (
          <motion.div
            key="boards"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter by role, stack, or keyword (e.g. TypeScript, Next.js, NestJS)..."
                    aria-label="Job search query"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !remoteOnly;
                    setRemoteOnly(next);
                    void runSearch(query, selectedStacks, source, next);
                  }}
                  aria-pressed={remoteOnly}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium ${
                    remoteOnly
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Globe className="h-4 w-4" />
                  <span>Remote Only</span>
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <SlidersHorizontal className="h-4 w-4" />
                  )}
                  <span>Search Jobs</span>
                </button>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-[var(--text-muted)]">
                    Stack:
                  </span>
                  {STACK_CHIPS.map((chip) => {
                    const active = selectedStacks.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleStackChip(chip)}
                        className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                          active
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>

                <div className="shrink-0">
                  <SegmentedTabs
                    layoutId="jobs-source-tabs"
                    ariaLabel="Job feed source"
                    value={source}
                    onChange={(nextSource) => {
                      setSource(nextSource);
                      void runSearch(query, selectedStacks, nextSource, remoteOnly);
                    }}
                    options={[
                      { value: 'all', label: 'All Feeds' },
                      { value: 'remotive', label: 'Remotive' },
                      { value: 'arbeitnow', label: 'Arbeitnow' },
                      { value: 'himalayas', label: 'Himalayas' },
                    ]}
                  />
                </div>
              </div>
            </form>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {results && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <p className="tabular-nums">
                  Showing <strong className="text-[var(--text-primary)]">{results.jobs.length}</strong> of{' '}
                  <strong className="text-[var(--text-primary)]">{results.total}</strong> matching public roles
                  {results.profileLoaded
                    ? ' — sorted by honest skill alignment.'
                    : ' — ingest your profile on the Evidence page to compute fit scores.'}
                </p>
                {results.warnings.length > 0 && (
                  <p className="text-[var(--warning)]">{results.warnings.join(' | ')}</p>
                )}
              </div>
            )}

            {loading ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
                Fetching public listings from Remotive, Arbeitnow, and Himalayas...
              </div>
            ) : results && results.jobs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No live feed listings matched those filters.
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Clear the keyword or stack filter, or switch to &ldquo;Paste Any Job Description&rdquo; to tailor to a specific posting.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {results?.jobs.map((job, idx) => (
                  <Reveal key={job.id} delay={Math.min(idx * 0.04, 0.2)}>
                    <JobCard
                      job={job}
                      profileLoaded={results.profileLoaded}
                      onTailor={() => handleTailorJob(job)}
                    />
                  </Reveal>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="paste"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <form
              onSubmit={handleManualSubmit}
              className="mx-auto max-w-3xl space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
            >
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Paste Any Exact Job Description
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Use any posting from Greenhouse, Lever, Ashby, company career pages, or direct engineering referrals.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-title"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Job Title
                  </label>
                  <input
                    id="manual-title"
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Full-Stack Engineer (Next.js / NestJS)"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-company"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Company
                  </label>
                  <input
                    id="manual-company"
                    type="text"
                    required
                    value={manualCompany}
                    onChange={(e) => setManualCompany(e.target.value)}
                    placeholder="Engineering Team / Company Name"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-location"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Location / Remote
                  </label>
                  <input
                    id="manual-location"
                    type="text"
                    value={manualLocation}
                    onChange={(e) => setManualLocation(e.target.value)}
                    placeholder="Remote"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-url"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Posting URL (optional)
                  </label>
                  <input
                    id="manual-url"
                    type="url"
                    value={manualUrl}
                    onChange={(e) => setManualUrl(e.target.value)}
                    placeholder="https://boards.greenhouse.io/..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-description"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Full Job Description
                </label>
                <textarea
                  id="manual-description"
                  rows={10}
                  required
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  placeholder="Paste responsibilities, requirements, and tech stack..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)]"
                />
              </div>

              {manualError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <span>Open in ATS Tailor Studio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function JobCard({
  job,
  profileLoaded,
  onTailor,
}: {
  job: JobListing;
  profileLoaded: boolean;
  onTailor: () => void;
}) {
  const scoreBadgeClass =
    job.matchScore >= 65
      ? 'border-[var(--success)]/30 bg-[var(--success-bg)] text-[var(--success)]'
      : job.matchScore >= 35
        ? 'border-[var(--warning)]/30 bg-[var(--warning-bg)] text-[var(--warning)]'
        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]';

  return (
    <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] uppercase text-[var(--text-secondary)]">
              {job.source}
            </span>
            {job.remote && (
              <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-primary)]">
                Remote
              </span>
            )}
            <span className="tabular-nums font-mono text-[11px] text-[var(--text-muted)]">
              {new Date(job.postedAt).toLocaleDateString()}
            </span>
          </div>

          <h2 className="text-base font-bold text-[var(--text-primary)]">{job.title}</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">{job.company}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              {job.location}
            </span>
            {job.salary && <span className="tabular-nums font-mono">{job.salary}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profileLoaded ? (
            <span
              className={`tabular-nums rounded-lg border px-3 py-1 font-mono text-xs font-semibold ${scoreBadgeClass}`}
            >
              {job.matchScore}% fit
            </span>
          ) : (
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs text-[var(--text-muted)]">
              No profile scored
            </span>
          )}

          <button
            type="button"
            onClick={onTailor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            <span>Tailor Resume</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.matchedSkills.map((skill) => (
          <span
            key={`m-${skill}`}
            className="rounded-md border border-[var(--success)]/25 bg-[var(--success-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--success)]"
          >
            {skill}
          </span>
        ))}
        {job.adjacentSkills.slice(0, 4).map((skill) => (
          <span
            key={`a-${skill}`}
            className="rounded-md border border-[var(--warning)]/25 bg-[var(--warning-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--warning)]"
          >
            ~{skill}
          </span>
        ))}
        {job.missingSkills.slice(0, 5).map((skill) => (
          <span
            key={`x-${skill}`}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
          >
            {skill}
          </span>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <Accordion title="Inspect Role Description">
            <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
              {job.description.slice(0, 1400)}
              {job.description.length > 1400 ? '...' : ''}
            </p>
          </Accordion>
        </div>
        <a
          href={job.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <span>Original Posting</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}

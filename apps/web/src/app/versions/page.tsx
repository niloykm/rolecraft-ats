'use client';

import type { TailoredVersion } from '@rolecraft/shared';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Accordion } from '@/components/motion/Accordion';
import { Reveal } from '@/components/motion/Reveal';
import {
  deleteSavedVersion,
  downloadTextFile,
  fetchSavedVersions,
} from '@/lib/api';

export default function VersionsPage() {
  const [versions, setVersions] = useState<TailoredVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchSavedVersions()
      .then((list) => {
        if (active) setVersions(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load saved versions'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    try {
      await deleteSavedVersion(id);
      setVersions((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete version');
    }
  }

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard blocked
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
            Step 4 — Application Archive
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Saved Tailored Resume Versions
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Review, export, and track tailored ATS resumes and cover letters saved per job application.
          </p>
        </div>

        <Link
          href="/tailor"
          className="inline-flex items-center justify-center self-start rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
        >
          New Tailored Version
        </Link>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          Loading saved application versions...
        </div>
      ) : versions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No saved tailored resumes yet.
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Generate a tailored resume in the Tailor Studio to archive it here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {versions.map((version, idx) => (
            <Reveal key={version.id} delay={Math.min(idx * 0.04, 0.2)}>
              <article className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                        {version.source}
                      </span>
                      <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] text-[var(--accent-primary)]">
                        {version.mode === 'gemini'
                          ? `Gemini (${version.modelUsed || 'AI'})`
                          : 'Deterministic'}
                      </span>
                      <span className="tabular-nums font-mono text-xs text-[var(--text-muted)]">
                        {new Date(version.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {version.jobTitle} — {version.company}
                    </h2>
                    {version.location && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {version.location}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                      Fit {version.fitScore}%
                    </span>
                    <span className="tabular-nums rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--accent-primary)]">
                      ATS {version.atsReadinessScore}%
                    </span>
                    {version.jobUrl && (
                      <a
                        href={version.jobUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <span>Posting</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(version.id)}
                      aria-label={`Delete version for ${version.jobTitle}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-bg)] px-2.5 py-1 text-xs font-medium text-[var(--danger)] hover:opacity-85"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(`${version.id}-md`, version.tailoredMarkdown)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {copiedId === `${version.id}-md` ? (
                      <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedId === `${version.id}-md` ? 'Copied MD' : 'Copy Markdown'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${version.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-resume.md`,
                        version.tailoredMarkdown
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${version.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-resume.tex`,
                        version.tailoredLatex
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.tex</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${version.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-resume.txt`,
                        version.tailoredPlainText
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.txt</span>
                  </button>
                </div>

                <Accordion title="Inspect Tailored Resume & Cover Letter">
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                        Markdown Preview
                      </p>
                      <pre className="max-h-72 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs whitespace-pre-wrap break-words text-[var(--text-primary)]">
                        {version.tailoredMarkdown}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                        Cover Letter
                      </p>
                      <div className="whitespace-pre-line rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
                        {version.coverLetter}
                      </div>
                    </div>
                  </div>
                </Accordion>
              </article>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

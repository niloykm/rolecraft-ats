import type {
  BulletRewrite,
  CandidateProfile,
  VerifiedProject,
} from './types';

interface SkillDefinition {
  canonical: string;
  patterns: RegExp[];
  adjacent?: string[];
}

const SKILL_DICTIONARY: SkillDefinition[] = [
  {
    canonical: 'Next.js',
    patterns: [/\bnext\.?js\b/i, /\bnextjs\b/i, /\bapp router\b/i],
    adjacent: ['React', 'TypeScript', 'Node.js'],
  },
  {
    canonical: 'NestJS',
    patterns: [/\bnest\.?js\b/i, /\bnestjs\b/i],
    adjacent: ['Node.js', 'Express', 'TypeScript', 'REST API'],
  },
  {
    canonical: 'React',
    patterns: [/\breact(?:\.?js)?\b/i],
    adjacent: ['Next.js', 'TypeScript', 'JavaScript'],
  },
  {
    canonical: 'TypeScript',
    patterns: [/\btypescript\b/i, /\btsx\b/i],
    adjacent: ['JavaScript', 'Next.js', 'NestJS', 'Node.js'],
  },
  {
    canonical: 'JavaScript',
    patterns: [/\bjavascript\b/i, /\becmascript\b/i, /\bes6\+?\b/i],
    adjacent: ['TypeScript', 'React', 'Node.js'],
  },
  {
    canonical: 'Node.js',
    patterns: [/\bnode\.?js\b/i, /\bnodejs\b/i],
    adjacent: ['Express', 'NestJS', 'TypeScript'],
  },
  {
    canonical: 'Express',
    patterns: [/\bexpress(?:\.?js)?\b/i],
    adjacent: ['Node.js', 'NestJS', 'REST API'],
  },
  {
    canonical: 'Tailwind CSS',
    patterns: [/\btailwind(?:\s*css)?\b/i],
    adjacent: ['CSS', 'React', 'Next.js'],
  },
  {
    canonical: 'HTML',
    patterns: [/\bhtml5?\b/i],
    adjacent: ['CSS', 'React'],
  },
  {
    canonical: 'CSS',
    patterns: [/\bcss3?\b/i, /\bscss\b/i, /\bsass\b/i],
    adjacent: ['Tailwind CSS', 'HTML'],
  },
  {
    canonical: 'PostgreSQL',
    patterns: [/\bpostgres(?:ql)?\b/i],
    adjacent: ['MySQL', 'SQL', 'Prisma', 'MongoDB'],
  },
  {
    canonical: 'MySQL',
    patterns: [/\bmysql\b/i, /\bmariadb\b/i],
    adjacent: ['PostgreSQL', 'SQL'],
  },
  {
    canonical: 'SQL',
    patterns: [/\bsql\b/i, /\bsqlite\b/i],
    adjacent: ['PostgreSQL', 'MySQL', 'Prisma'],
  },
  {
    canonical: 'MongoDB',
    patterns: [/\bmongodb\b/i, /\bmongoose\b/i],
    adjacent: ['PostgreSQL', 'Redis'],
  },
  {
    canonical: 'Redis',
    patterns: [/\bredis\b/i],
    adjacent: ['PostgreSQL', 'MongoDB', 'Docker'],
  },
  {
    canonical: 'Prisma',
    patterns: [/\bprisma\b/i],
    adjacent: ['PostgreSQL', 'SQL', 'TypeScript', 'Drizzle'],
  },
  {
    canonical: 'Drizzle',
    patterns: [/\bdrizzle(?:\s*orm)?\b/i],
    adjacent: ['PostgreSQL', 'Prisma', 'TypeScript'],
  },
  {
    canonical: 'GraphQL',
    patterns: [/\bgraphql\b/i, /\bapollo\b/i],
    adjacent: ['REST API', 'TypeScript', 'Node.js'],
  },
  {
    canonical: 'REST API',
    patterns: [/\brest(?:ful)?\s*apis?\b/i, /\bopenapi\b/i, /\bswagger\b/i],
    adjacent: ['NestJS', 'Express', 'GraphQL'],
  },
  {
    canonical: 'Docker',
    patterns: [/\bdocker\b/i, /\bcontainer(?:s|ization)?\b/i],
    adjacent: ['Kubernetes', 'CI/CD', 'Linux'],
  },
  {
    canonical: 'Kubernetes',
    patterns: [/\bkubernetes\b/i, /\bk8s\b/i],
    adjacent: ['Docker', 'AWS', 'CI/CD'],
  },
  {
    canonical: 'CI/CD',
    patterns: [/\bci\s*\/\s*cd\b/i, /\bgithub actions\b/i, /\bgitlab ci\b/i],
    adjacent: ['Docker', 'Git', 'AWS'],
  },
  {
    canonical: 'Git',
    patterns: [/\bgit\b/i, /\bgithub\b/i],
    adjacent: ['CI/CD'],
  },
  {
    canonical: 'AWS',
    patterns: [/\baws\b/i, /\bamazon web services\b/i, /\bec2\b/i, /\bs3\b/i, /\blambda\b/i],
    adjacent: ['Docker', 'GCP', 'Vercel', 'CI/CD'],
  },
  {
    canonical: 'GCP',
    patterns: [/\bgcp\b/i, /\bgoogle cloud\b/i, /\bcloud run\b/i],
    adjacent: ['AWS', 'Docker', 'Firebase'],
  },
  {
    canonical: 'Vercel',
    patterns: [/\bvercel\b/i],
    adjacent: ['Next.js', 'AWS', 'CI/CD'],
  },
  {
    canonical: 'Firebase',
    patterns: [/\bfirebase\b/i, /\bfirestore\b/i],
    adjacent: ['Supabase', 'GCP', 'Node.js'],
  },
  {
    canonical: 'Supabase',
    patterns: [/\bsupabase\b/i],
    adjacent: ['PostgreSQL', 'Firebase', 'Next.js'],
  },
  {
    canonical: 'Python',
    patterns: [/\bpython\b/i, /\bfastapi\b/i, /\bdjango\b/i],
    adjacent: ['Node.js', 'SQL'],
  },
  {
    canonical: 'Go',
    patterns: [/\bGo\b/, /\bgolang\b/i],
    adjacent: ['Node.js', 'Docker', 'PostgreSQL'],
  },
  {
    canonical: 'Java',
    patterns: [/\bjava\b/i, /\bspring\s*boot\b/i],
    adjacent: ['TypeScript', 'PostgreSQL'],
  },
  {
    canonical: 'C++',
    patterns: [/(?:^|[\s,(/])c\+\+(?=$|[\s,)/.;])/i],
    adjacent: ['Python', 'Go'],
  },
  {
    canonical: 'Framer Motion',
    patterns: [/\bframer[\s-]motion\b/i, /\bmotion\b/i],
    adjacent: ['React', 'Next.js', 'Tailwind CSS'],
  },
  {
    canonical: 'Redux',
    patterns: [/\bredux(?:\s*toolkit)?\b/i],
    adjacent: ['Zustand', 'React', 'React Query'],
  },
  {
    canonical: 'Zustand',
    patterns: [/\bzustand\b/i],
    adjacent: ['Redux', 'React'],
  },
  {
    canonical: 'React Query',
    patterns: [/\breact[\s-]query\b/i, /\btanstack\s*query\b/i],
    adjacent: ['React', 'Next.js', 'REST API'],
  },
  {
    canonical: 'WebSockets',
    patterns: [/\bwebsockets?\b/i, /\bsocket\.?io\b/i],
    adjacent: ['Node.js', 'NestJS', 'REST API'],
  },
  {
    canonical: 'Jest',
    patterns: [/\bjest\b/i],
    adjacent: ['Vitest', 'Playwright', 'Testing'],
  },
  {
    canonical: 'Vitest',
    patterns: [/\bvitest\b/i],
    adjacent: ['Jest', 'Playwright', 'TypeScript'],
  },
  {
    canonical: 'Playwright',
    patterns: [/\bplaywright\b/i, /\bcypress\b/i],
    adjacent: ['Jest', 'Vitest'],
  },
  {
    canonical: 'Linux',
    patterns: [/\blinux\b/i, /\bubuntu\b/i, /\bbash\b/i],
    adjacent: ['Docker', 'CI/CD'],
  },
  {
    canonical: 'JWT / OAuth',
    patterns: [/\bjwt\b/i, /\boauth2?\b/i, /\bnextauth\b/i, /\bauth\.js\b/i],
    adjacent: ['REST API', 'NestJS', 'Next.js'],
  },
  {
    canonical: 'Stripe',
    patterns: [/\bstripe\b/i],
    adjacent: ['REST API', 'Next.js', 'NestJS'],
  },
  {
    canonical: 'Gemini / LLM APIs',
    patterns: [/\bgemini\b/i, /\bopenai\b/i, /\bllm\b/i, /\bgenerative ai\b/i],
    adjacent: ['TypeScript', 'Node.js', 'REST API'],
  },
];

const CANONICAL_LOOKUP = new Map<string, SkillDefinition>(
  SKILL_DICTIONARY.map((entry) => [entry.canonical.toLowerCase(), entry])
);

const STOPWORDS = new Set([
  'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'work',
  'team', 'experience', 'using', 'build', 'building', 'role', 'years', 'plus',
  'strong', 'good', 'able', 'into', 'they', 'their', 'what', 'when', 'where',
  'which', 'while', 'such', 'other', 'more', 'most', 'some', 'well', 'also',
  'only', 'both', 'each', 'over', 'high', 'full', 'stack', 'developer', 'engineer',
  'software', 'senior', 'junior', 'remote', 'company', 'product', 'platform',
  'design', 'develop', 'looking', 'join', 'must', 'nice', 'skills', 'code',
]);

export function normalizeSkillName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const direct = CANONICAL_LOOKUP.get(trimmed.toLowerCase());
  if (direct) return direct.canonical;
  for (const def of SKILL_DICTIONARY) {
    if (def.patterns.some((pattern) => pattern.test(trimmed))) {
      return def.canonical;
    }
  }
  return trimmed;
}

export function extractSkillsFromText(text: string): string[] {
  if (!text || !text.trim()) return [];
  const found: string[] = [];
  const seen = new Set<string>();
  for (const def of SKILL_DICTIONARY) {
    if (def.patterns.some((pattern) => pattern.test(text))) {
      if (!seen.has(def.canonical)) {
        seen.add(def.canonical);
        found.push(def.canonical);
      }
    }
  }
  return found;
}

function tokenizeDomainWords(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9+#./-]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !STOPWORDS.has(token));
  return new Set(tokens);
}

export interface JobAlignmentResult {
  fitScore: number;
  atsReadinessScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  adjacentSkills: string[];
  jobSkills: string[];
}

export function scoreJobAlignment(
  candidateSkills: string[],
  candidateCorpus: string,
  jobText: string
): JobAlignmentResult {
  const verifiedSet = new Set<string>();
  for (const skill of candidateSkills) {
    const normalized = normalizeSkillName(skill);
    if (normalized) verifiedSet.add(normalized);
  }
  for (const extracted of extractSkillsFromText(candidateCorpus)) {
    verifiedSet.add(extracted);
  }

  const jobSkills = extractSkillsFromText(jobText);
  const matchedSkills: string[] = [];
  const adjacentSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const jobSkill of jobSkills) {
    if (verifiedSet.has(jobSkill)) {
      matchedSkills.push(jobSkill);
      continue;
    }
    const def = CANONICAL_LOOKUP.get(jobSkill.toLowerCase());
    const hasAdjacent = Boolean(
      def?.adjacent?.some((adj) => verifiedSet.has(adj))
    );
    if (hasAdjacent) {
      adjacentSkills.push(jobSkill);
    } else {
      missingSkills.push(jobSkill);
    }
  }

  const candidateWords = tokenizeDomainWords(
    `${candidateCorpus} ${Array.from(verifiedSet).join(' ')}`
  );
  const jobWords = tokenizeDomainWords(jobText);
  let wordHits = 0;
  for (const word of jobWords) {
    if (candidateWords.has(word)) wordHits += 1;
  }
  const lexicalRatio =
    jobWords.size > 0 ? Math.min(1, wordHits / Math.min(jobWords.size, 35)) : 0;

  let fitScore = 0;
  if (verifiedSet.size === 0 && candidateCorpus.trim().length === 0) {
    fitScore = 0;
  } else if (jobSkills.length > 0) {
    const skillRatio =
      (matchedSkills.length + adjacentSkills.length * 0.45) / jobSkills.length;
    fitScore = Math.round(Math.min(98, (skillRatio * 0.82 + lexicalRatio * 0.18) * 100));
  } else {
    fitScore = Math.round(Math.min(90, lexicalRatio * 100));
  }

  const readinessBase =
    jobSkills.length > 0
      ? (matchedSkills.length / jobSkills.length) * 55
      : lexicalRatio * 45;
  const completenessBonus =
    (candidateCorpus.trim().length > 150 ? 25 : 10) +
    (verifiedSet.size >= 5 ? 20 : verifiedSet.size * 3);
  const atsReadinessScore = Math.max(
    18,
    Math.min(98, Math.round(readinessBase + completenessBonus))
  );

  return {
    fitScore,
    atsReadinessScore,
    matchedSkills,
    missingSkills,
    adjacentSkills,
    jobSkills,
  };
}

export function escapeLatex(value: string): string {
  return value
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

export interface AtsBuildInput {
  profile: CandidateProfile;
  tailoredSummary: string;
  rankedProjects: VerifiedProject[];
  rankedSkills: string[];
  bulletRewrites: BulletRewrite[];
}

function getContactParts(profile: CandidateProfile): string[] {
  const parts: string[] = [];
  if (profile.email) parts.push(profile.email);
  if (profile.phone) parts.push(profile.phone);
  if (profile.location) parts.push(profile.location);
  if (profile.githubUrl) parts.push(profile.githubUrl);
  for (const link of profile.links) {
    if (link && !parts.includes(link)) {
      parts.push(link);
    }
  }
  return parts.slice(0, 5);
}

function resolveExperienceBullets(
  originalBullets: string[],
  rewrites: BulletRewrite[]
): string[] {
  const rewriteMap = new Map(
    rewrites.map((item) => [item.original.trim(), item.tailored.trim()])
  );
  return originalBullets.map((bullet) => rewriteMap.get(bullet.trim()) ?? bullet);
}

export function buildAtsMarkdown(input: AtsBuildInput): string {
  const { profile, tailoredSummary, rankedProjects, rankedSkills, bulletRewrites } =
    input;
  const lines: string[] = [];
  const contactParts = getContactParts(profile);

  lines.push(`# ${profile.fullName}`);
  if (contactParts.length > 0) {
    lines.push(contactParts.join(' | '));
  }
  lines.push('');

  lines.push('## Summary');
  lines.push(tailoredSummary.trim() || profile.summary);
  lines.push('');

  if (profile.experiences.length > 0) {
    lines.push('## Experience');
    for (const exp of profile.experiences) {
      const meta = [exp.period, exp.location].filter(Boolean).join(' | ');
      lines.push(`### ${exp.role} — ${exp.company}${meta ? ` (${meta})` : ''}`);
      const bullets = resolveExperienceBullets(exp.bullets, bulletRewrites);
      for (const bullet of bullets) {
        lines.push(`- ${bullet}`);
      }
      lines.push('');
    }
  }

  if (rankedProjects.length > 0) {
    lines.push('## Projects');
    for (const project of rankedProjects.slice(0, 5)) {
      const techLine =
        project.technologies.length > 0
          ? ` | ${project.technologies.slice(0, 6).join(', ')}`
          : '';
      const heading = project.url
        ? `### [${project.name}](${project.url})${techLine}`
        : `### ${project.name}${techLine}`;
      lines.push(heading);
      const bullets =
        project.highlights.length > 0
          ? resolveExperienceBullets(project.highlights, bulletRewrites)
          : project.description
            ? [project.description]
            : [];
      for (const bullet of bullets.slice(0, 4)) {
        lines.push(`- ${bullet}`);
      }
      lines.push('');
    }
  }

  if (rankedSkills.length > 0) {
    lines.push('## Technical Skills');
    lines.push(rankedSkills.join(', '));
    lines.push('');
  }

  if (profile.education.length > 0) {
    lines.push('## Education');
    for (const edu of profile.education) {
      lines.push(
        `- **${edu.degree}**, ${edu.institution}${edu.period ? ` (${edu.period})` : ''}`
      );
      if (edu.details) {
        lines.push(`  - ${edu.details}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function buildAtsPlainText(input: AtsBuildInput): string {
  const { profile, tailoredSummary, rankedProjects, rankedSkills, bulletRewrites } =
    input;
  const lines: string[] = [];
  const contactParts = getContactParts(profile);

  lines.push(profile.fullName.toUpperCase());
  if (contactParts.length > 0) {
    lines.push(contactParts.join(' | '));
  }
  lines.push('');

  lines.push('SUMMARY');
  lines.push(tailoredSummary.trim() || profile.summary);
  lines.push('');

  if (profile.experiences.length > 0) {
    lines.push('EXPERIENCE');
    for (const exp of profile.experiences) {
      const meta = [exp.period, exp.location].filter(Boolean).join(' | ');
      lines.push(`${exp.role} - ${exp.company}${meta ? ` (${meta})` : ''}`);
      const bullets = resolveExperienceBullets(exp.bullets, bulletRewrites);
      for (const bullet of bullets) {
        lines.push(`* ${bullet}`);
      }
      lines.push('');
    }
  }

  if (rankedProjects.length > 0) {
    lines.push('PROJECTS');
    for (const project of rankedProjects.slice(0, 5)) {
      const techLine =
        project.technologies.length > 0
          ? ` [${project.technologies.slice(0, 6).join(', ')}]`
          : '';
      lines.push(
        `${project.name}${techLine}${project.url ? ` - ${project.url}` : ''}`
      );
      const bullets =
        project.highlights.length > 0
          ? resolveExperienceBullets(project.highlights, bulletRewrites)
          : project.description
            ? [project.description]
            : [];
      for (const bullet of bullets.slice(0, 4)) {
        lines.push(`* ${bullet}`);
      }
      lines.push('');
    }
  }

  if (rankedSkills.length > 0) {
    lines.push('TECHNICAL SKILLS');
    lines.push(rankedSkills.join(', '));
    lines.push('');
  }

  if (profile.education.length > 0) {
    lines.push('EDUCATION');
    for (const edu of profile.education) {
      lines.push(
        `${edu.degree}, ${edu.institution}${edu.period ? ` (${edu.period})` : ''}`
      );
      if (edu.details) {
        lines.push(`* ${edu.details}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function buildAtsLatex(input: AtsBuildInput): string {
  const { profile, tailoredSummary, rankedProjects, rankedSkills, bulletRewrites } =
    input;
  const contactParts = getContactParts(profile).map((part) => escapeLatex(part));

  const sections: string[] = [
    '\\documentclass[10.5pt,letterpaper]{article}',
    '\\usepackage[margin=0.6in]{geometry}',
    '\\usepackage[hidelinks]{hyperref}',
    '\\usepackage{enumitem}',
    '\\pagestyle{empty}',
    '\\setlength{\\parindent}{0pt}',
    '\\setlist[itemize]{nosep,leftmargin=1.4em}',
    '\\begin{document}',
    `{\\LARGE\\textbf{${escapeLatex(profile.fullName)}}}\\\\[3pt]`,
  ];

  if (contactParts.length > 0) {
    sections.push(`{\\small ${contactParts.join(' $\\mid$ ')}}\\\\[8pt]`);
  }

  sections.push('\\section*{Summary}');
  sections.push(escapeLatex(tailoredSummary.trim() || profile.summary));
  sections.push('');

  if (profile.experiences.length > 0) {
    sections.push('\\section*{Experience}');
    for (const exp of profile.experiences) {
      const meta = [exp.period, exp.location].filter(Boolean).join(' | ');
      sections.push(
        `\\textbf{${escapeLatex(exp.role)}} --- ${escapeLatex(exp.company)}${
          meta ? ` \\hfill ${escapeLatex(meta)}` : ''
        }`
      );
      const bullets = resolveExperienceBullets(exp.bullets, bulletRewrites);
      if (bullets.length > 0) {
        sections.push('\\begin{itemize}');
        for (const bullet of bullets) {
          sections.push(`  \\item ${escapeLatex(bullet)}`);
        }
        sections.push('\\end{itemize}');
      }
      sections.push('');
    }
  }

  if (rankedProjects.length > 0) {
    sections.push('\\section*{Projects}');
    for (const project of rankedProjects.slice(0, 5)) {
      const techLine =
        project.technologies.length > 0
          ? ` (${escapeLatex(project.technologies.slice(0, 6).join(', '))})`
          : '';
      const urlNote = project.url
        ? ` \\hfill \\href{${project.url}}{${escapeLatex(project.url)}}`
        : '';
      sections.push(
        `\\textbf{${escapeLatex(project.name)}}${techLine}${urlNote}`
      );
      const bullets =
        project.highlights.length > 0
          ? resolveExperienceBullets(project.highlights, bulletRewrites)
          : project.description
            ? [project.description]
            : [];
      if (bullets.length > 0) {
        sections.push('\\begin{itemize}');
        for (const bullet of bullets.slice(0, 4)) {
          sections.push(`  \\item ${escapeLatex(bullet)}`);
        }
        sections.push('\\end{itemize}');
      }
      sections.push('');
    }
  }

  if (rankedSkills.length > 0) {
    sections.push('\\section*{Technical Skills}');
    sections.push(escapeLatex(rankedSkills.join(', ')));
    sections.push('');
  }

  if (profile.education.length > 0) {
    sections.push('\\section*{Education}');
    sections.push('\\begin{itemize}');
    for (const edu of profile.education) {
      sections.push(
        `  \\item \\textbf{${escapeLatex(edu.degree)}}, ${escapeLatex(
          edu.institution
        )}${edu.period ? ` (${escapeLatex(edu.period)})` : ''}`
      );
    }
    sections.push('\\end{itemize}');
  }

  sections.push('\\end{document}');
  return sections.join('\n') + '\n';
}

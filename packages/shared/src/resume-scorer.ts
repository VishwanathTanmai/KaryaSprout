export interface ResumeScoreInput {
  resumeFilename?: string | null;
  resumeSizeBytes?: number;
  extractedText?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  skills?: string[];
  proofCardsCount?: number;
  collegeName?: string;
  degree?: string;
  availability?: string;
}

export interface ResumeScoreCategory {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  detail: string;
}

export interface StructuredResumeProfile {
  detectedName: string;
  summary: string;
  degree: string;
  skills: string[];
  experience: string[];
  projects: string[];
  achievements: string[];
  certifications: string[];
  detectedLinkedin: string;
  detectedPortfolio: string;
}

export interface ResumeScoreResult {
  totalScore: number;
  tier: 'Startup Ready' | 'Strong Builder' | 'Rising Talent' | 'Getting Started';
  breakdown: ResumeScoreCategory[];
  structured: StructuredResumeProfile;
  suggestions: string[];
  detectedKeywords: string[];
}

const KNOWN_SKILLS = [
  'React', 'Next.js', 'TypeScript', 'JavaScript', 'Node.js', 'Express', 'Python', 'FastAPI', 'Django',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Firebase', 'Firestore', 'Supabase', 'GraphQL', 'REST APIs',
  'Tailwind CSS', 'HTML', 'CSS', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Linux', 'Git', 'CI/CD',
  'Java', 'Spring Boot', 'Go', 'Rust', 'C++', 'C#', 'Flutter', 'React Native', 'Swift', 'Kotlin',
  'Figma', 'UI/UX', 'Design Systems', 'Product Management', 'SQL', 'Machine Learning', 'Deep Learning',
  'PyTorch', 'TensorFlow', 'LangChain', 'LLMs', 'NLP', 'Computer Vision', 'Data Analysis', 'Power BI',
  'Tableau', 'Pandas', 'NumPy', 'Microservices', 'WebSockets', 'Prisma', 'Stripe', 'Razorpay',
];

const SECTION_HEADINGS = [
  'summary', 'objective', 'profile', 'about',
  'experience', 'work experience', 'employment', 'internships', 'internship',
  'projects', 'personal projects', 'academic projects', 'key projects',
  'achievements', 'awards', 'honors', 'accomplishments', 'extracurricular',
  'certifications', 'certificates', 'licenses', 'courses',
  'education', 'academic',
  'skills', 'technical skills', 'core competencies', 'technologies',
];

function extractSectionLines(rawText: string, targets: string[]): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);

  const collected: string[] = [];
  let active = false;

  for (const line of lines) {
    const cleanHeading = line.toLowerCase().replace(/[:|—\-•*]+/g, '').trim();
    const isTargetHeading = targets.some(
      (t) => cleanHeading === t || (cleanHeading.startsWith(t) && cleanHeading.length <= t.length + 14)
    );
    const isOtherHeading =
      !isTargetHeading &&
      SECTION_HEADINGS.some(
        (h) => cleanHeading === h || (cleanHeading.startsWith(h) && cleanHeading.length <= h.length + 10)
      );

    if (isTargetHeading) {
      active = true;
      continue;
    }
    if (isOtherHeading) {
      active = false;
      continue;
    }
    if (active && line.length >= 8) {
      collected.push(line.replace(/^[•\-*▪–]+\s*/, '').slice(0, 180));
      if (collected.length >= 5) break;
    }
  }
  return collected;
}

function extractCandidateName(rawText: string, filename?: string | null): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 52);

  for (const line of lines.slice(0, 8)) {
    const low = line.toLowerCase();
    if (
      /@|http|www\.|\+\d|\d{5,}|resume|curriculum vitae|cv\b|linkedin|github|portfolio|summary|education|experience|skills|projects|phone|email/i.test(
        low
      )
    ) {
      continue;
    }
    const cleaned = line.split(/[|•—–\-]/)[0].trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (
      words.length >= 1 &&
      words.length <= 4 &&
      words.every((w) => /^[A-Za-z][A-Za-z.'-]{1,20}$/.test(w))
    ) {
      return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    }
  }

  // Fallback: extract clean name from filename like "Aarav_Sharma_Resume.pdf"
  if (filename) {
    const stem = filename
      .replace(/\.(pdf|docx?|txt)$/i, '')
      .replace(/\b(resume|cv|final|updated|v\d+|202\d)\b/gi, ' ')
      .replace(/[_\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const words = stem.split(' ').filter((w) => /^[A-Za-z]{2,20}$/.test(w));
    if (words.length >= 1 && words.length <= 3) {
      return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    }
  }
  return '';
}

export function computeResumeScore(input: ResumeScoreInput): ResumeScoreResult {
  const text = (input.extractedText || '').trim();
  const lower = text.toLowerCase();
  const hasFile = Boolean(input.resumeFilename && input.resumeFilename.trim().length > 2);
  const detectedName = extractCandidateName(text, input.resumeFilename);

  // Auto-detect LinkedIn & Portfolio links inside resume text if not explicitly provided
  const liMatch = text.match(/https?:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9._%-]+/i);
  const ghMatch = text.match(/https?:\/\/(www\.)?(github\.com|behance\.net|dribbble\.com|[a-z0-9-]+\.(dev|io|app|me|xyz|in))\/?[a-zA-Z0-9._%/-]*/i);

  const effectiveLinkedin = (input.linkedinUrl || liMatch?.[0] || '').trim();
  const effectivePortfolio = (input.portfolioUrl || ghMatch?.[0] || '').trim();

  // Extract 8 structured sections
  const summaryLines = extractSectionLines(text, ['summary', 'objective', 'profile', 'about']);
  const summary =
    summaryLines.slice(0, 2).join(' ').slice(0, 320) ||
    (text.length > 80
      ? text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 35 && !/@/.test(l))[0]
          ?.slice(0, 240) || ''
      : '');

  const experienceLines = extractSectionLines(text, ['experience', 'work experience', 'employment', 'internships', 'internship']);
  const projectLines = extractSectionLines(text, ['projects', 'personal projects', 'academic projects', 'key projects']);
  const achievementLines = extractSectionLines(text, ['achievements', 'awards', 'honors', 'accomplishments']);
  const certLines = extractSectionLines(text, ['certifications', 'certificates', 'licenses', 'courses']);
  const eduLines = extractSectionLines(text, ['education', 'academic']);

  // Fallback pattern extraction if headings weren't standard newlines (e.g. compact PDF text)
  const fallbackExperience =
    experienceLines.length > 0
      ? experienceLines
      : /(software engineer|developer intern|frontend intern|backend intern|full.?stack|product intern|sde intern|worked at|internship)/i.test(text)
      ? ['Work / internship experience detected in resume']
      : [];

  const fallbackProjects =
    projectLines.length > 0
      ? projectLines
      : /(built|developed|shipped|deployed|github\.com|dashboard|platform|application|cli)/i.test(text)
      ? ['Shipped software / product projects detected in resume']
      : [];

  const fallbackAchievements =
    achievementLines.length > 0
      ? achievementLines
      : /(winner|finalist|rank|top \d+|hackathon|scholarship|gold medal|1st place|2nd place|\d+%|\d+x|\d+\+ users)/i.test(text)
      ? ['Quantified impact / awards detected in resume']
      : [];

  const fallbackCerts =
    certLines.length > 0
      ? certLines
      : /(aws certified|google cloud|firebase|coursera|udemy|nptel|meta|microsoft|oracle|certified|certification)/i.test(text)
      ? ['Verified course / cloud certification detected']
      : [];

  const degreeRegex = /\b(B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?C\.?\s?A|M\.?\s?C\.?\s?A|M\.?\s?B\.?\s?A|Bachelor|Master|Ph\.?D)[^,\n]{0,55}/i;
  const degreeMatch = text.match(degreeRegex);
  const extractedDegree = (
    input.degree?.trim() ||
    degreeMatch?.[0]?.trim() ||
    eduLines[0]?.slice(0, 80) ||
    ''
  ).trim();

  // Detected skills
  const detectedKeywords = KNOWN_SKILLS.filter((k) => {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text) || lower.includes(k.toLowerCase());
  });
  const combinedSkills = Array.from(new Set([...(input.skills || []).filter(Boolean), ...detectedKeywords])).slice(0, 18);

  // =========================================================================
  // 8-Section Scoring Rubric (Total = 100 points)
  // =========================================================================

  // 1. Summary (10 pts)
  const summaryPts = summary.length >= 80 ? 10 : summary.length >= 30 ? 7 : hasFile ? 4 : 0;

  // 2. Skills (15 pts)
  const skillsPts = Math.min(15, combinedSkills.length >= 6 ? 15 : combinedSkills.length * 2 + (combinedSkills.length > 0 ? 3 : 0));

  // 3. Experience (15 pts)
  const hasImpactVerbs = /(built|led|engineered|designed|reduced|increased|scaled|launched|optimized|improved)/i.test(text);
  const experiencePts = Math.min(
    15,
    (experienceLines.length >= 2 ? 12 : fallbackExperience.length > 0 ? 9 : 0) + (hasImpactVerbs ? 3 : 0)
  );

  // 4. Projects & Shipped Proof (20 pts)
  const proofBonus = Math.min(6, (input.proofCardsCount || 0) * 3);
  const projectsPts = Math.min(
    20,
    (projectLines.length >= 2 ? 15 : fallbackProjects.length > 0 ? 11 : 0) +
      proofBonus +
      (/github\.com|vercel\.app|netlify|figma\.com|live demo/i.test(text) ? 3 : 0)
  );

  // 5. Achievements & Quantified Impact (10 pts)
  const hasMetrics = /(\d+%|\d+x|\d+\+|\d+\s?ms|\d+k\+?)/i.test(text);
  const achievementsPts = Math.min(
    10,
    (achievementLines.length > 0 ? 7 : fallbackAchievements.length > 0 ? 5 : 0) + (hasMetrics ? 3 : 0)
  );

  // 6. Certifications (10 pts)
  const certificationsPts =
    certLines.length >= 2 ? 10 : certLines.length === 1 ? 8 : fallbackCerts.length > 0 ? 6 : 0;

  // 7. Degree & Education (10 pts)
  const hasCollege = Boolean(input.collegeName?.trim()) || /(university|institute|college|iit|iiit|nit|bits)/i.test(text);
  const degreePts = Math.min(10, (extractedDegree ? 6 : 0) + (hasCollege ? 4 : 0));

  // 8. LinkedIn & Portfolio Verification (10 pts)
  const validLinkedIn = /^https?:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9._%-]+/i.test(effectiveLinkedin);
  const validPortfolio = /^https?:\/\/.+\..+/i.test(effectivePortfolio);
  const linksPts = (validLinkedIn ? 5 : effectiveLinkedin ? 3 : 0) + (validPortfolio ? 5 : 0);

  const totalScore = Math.min(
    100,
    summaryPts + skillsPts + experiencePts + projectsPts + achievementsPts + certificationsPts + degreePts + linksPts
  );

  const tier: ResumeScoreResult['tier'] =
    totalScore >= 82
      ? 'Startup Ready'
      : totalScore >= 62
      ? 'Strong Builder'
      : totalScore >= 38
      ? 'Rising Talent'
      : 'Getting Started';

  const suggestions: string[] = [];
  if (projectsPts < 15) suggestions.push('Add a dedicated Projects section with live URLs or GitHub links (+20 pts max).');
  if (experiencePts < 12) suggestions.push('Detail internships, freelance, or startup roles using strong action verbs (+15 pts max).');
  if (achievementsPts < 7) suggestions.push('Include quantified wins (%, latency, users) or hackathon awards in Achievements (+10 pts).');
  if (certificationsPts < 6) suggestions.push('List relevant cloud, dev, or design Certifications (+10 pts).');
  if (summaryPts < 8) suggestions.push('Add a crisp 2-line Summary highlighting what you build (+10 pts).');
  if (degreePts < 8) suggestions.push('Include your Degree & College/University under Education (+10 pts).');
  if (!validLinkedIn || !validPortfolio) suggestions.push('Attach both your LinkedIn (linkedin.com/in/...) and Portfolio URL (+10 pts).');

  return {
    totalScore,
    tier,
    breakdown: [
      { key: 'summary', label: 'Summary', score: summaryPts, maxScore: 10, detail: summary ? 'Detected' : 'Missing summary' },
      { key: 'skills', label: 'Skills', score: skillsPts, maxScore: 15, detail: `${combinedSkills.length} skills extracted` },
      { key: 'experience', label: 'Experience', score: experiencePts, maxScore: 15, detail: fallbackExperience.length ? `${fallbackExperience.length} item(s)` : 'Add internships / work' },
      { key: 'projects', label: 'Projects', score: projectsPts, maxScore: 20, detail: fallbackProjects.length ? `${fallbackProjects.length} project(s)` : 'Add shipped projects' },
      { key: 'achievements', label: 'Achievements', score: achievementsPts, maxScore: 10, detail: fallbackAchievements.length ? 'Impact & awards found' : 'Add metrics / awards' },
      { key: 'certifications', label: 'Certifications', score: certificationsPts, maxScore: 10, detail: fallbackCerts.length ? `${fallbackCerts.length} cert(s)` : 'Add certifications' },
      { key: 'degree', label: 'Degree & Education', score: degreePts, maxScore: 10, detail: extractedDegree || 'Add degree' },
      { key: 'links', label: 'LinkedIn & Portfolio', score: linksPts, maxScore: 10, detail: `${validLinkedIn ? 'LinkedIn ✓' : 'LinkedIn —'} · ${validPortfolio ? 'Portfolio ✓' : 'Portfolio —'}` },
    ],
    structured: {
      detectedName,
      summary,
      degree: extractedDegree,
      skills: combinedSkills,
      experience: fallbackExperience.slice(0, 4),
      projects: fallbackProjects.slice(0, 4),
      achievements: fallbackAchievements.slice(0, 4),
      certifications: fallbackCerts.slice(0, 4),
      detectedLinkedin: effectiveLinkedin,
      detectedPortfolio: effectivePortfolio,
    },
    suggestions,
    detectedKeywords: combinedSkills,
  };
}

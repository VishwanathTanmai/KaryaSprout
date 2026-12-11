import dns from 'dns/promises';

export interface CompanyVerificationInput {
  name: string;
  websiteUrl?: string;
  domain?: string;
  email?: string;
  linkedinUrl?: string;
  description?: string;
}

export interface CompanyCheckItem {
  key: string;
  label: string;
  passed: boolean;
  score: number;
  maxScore: number;
  detail: string;
}

export interface WebSearchFinding {
  title: string;
  url: string;
  snippet: string;
}

export interface CompanyVerificationReport {
  approved: boolean;
  score: number;
  status: 'verified' | 'pending' | 'rejected';
  summary: string;
  resolvedWebsite: string;
  resolvedDomain: string;
  websiteTitle: string;
  websiteSnippet: string;
  checks: CompanyCheckItem[];
  webSearchResults: WebSearchFinding[];
  checkedAt: string;
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
]);

const SCAM_FEE_PATTERN =
  /(registration fee|security deposit|pay to intern|training fee required|pay rs\.?\s*\d+\s*to join|deposit money for job)/i;

const BUSINESS_LEGAL_SUFFIXES = /\b(pvt|private|ltd|limited|inc|llc|llp|corp|corporation|co|technologies|tech|solutions|systems|services|labs|studio|studios|india|global|group|software)\b/gi;

function extractCoreBrandTokens(name: string): string[] {
  const cleaned = name
    .replace(BUSINESS_LEGAL_SUFFIXES, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (cleaned.length > 0) return cleaned;
  return name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function normalizeUrl(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return `https://${s}`;
  return '';
}

function extractHostname(urlOrDomain?: string): string {
  const s = (urlOrDomain || '').trim();
  if (!s) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Performs a real public web search (DuckDuckGo HTML endpoint) for the company name + domain.
 */
async function performPublicWebSearch(queryStr: string): Promise<WebSearchFinding[]> {
  const results: WebSearchFinding[] = [];
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(queryStr)}`;
    const res = await fetchWithTimeout(url, 6500);
    if (!res.ok) return results;
    const html = await res.text();

    // Parse DuckDuckGo result blocks
    const anchorRegex = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const snippetRegex = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;

    const titles: Array<{ url: string; title: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = anchorRegex.exec(html)) !== null && titles.length < 6) {
      let href = m[1];
      const uddg = href.match(/uddg=([^&]+)/);
      if (uddg) {
        try {
          href = decodeURIComponent(uddg[1]);
        } catch {
          // keep raw href
        }
      }
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ''));
      if (title && /^https?:\/\//i.test(href)) {
        titles.push({ url: href, title });
      }
    }

    const snippets: string[] = [];
    let s: RegExpExecArray | null;
    while ((s = snippetRegex.exec(html)) !== null && snippets.length < 6) {
      snippets.push(decodeHtmlEntities((s[1] || s[2] || '').replace(/<[^>]+>/g, '')));
    }

    for (let i = 0; i < titles.length; i++) {
      results.push({
        title: titles[i].title,
        url: titles[i].url,
        snippet: snippets[i] || '',
      });
    }
  } catch {
    // Web search timeout or rate limit — handled gracefully via website + DNS signals
  }
  return results;
}

/**
 * Runs a real, multi-signal automated background verification for a registering company or college:
 * 1) Public Web Search (company presence, official website discovery, LinkedIn/directory mentions)
 * 2) Live Website HTTPS/HTTP Crawl (title, meta description, business signals)
 * 3) Brand & Identity Match against Website
 * 4) Public DNS A & MX Record Lookup
 * 5) LinkedIn & Company Profile Completeness
 * 6) Zero-Fee / Anti-Scam Policy Audit
 */
export async function runCompanyBackgroundCheck(
  input: CompanyVerificationInput
): Promise<CompanyVerificationReport> {
  const companyName = (input.name || '').trim();
  const brandTokens = extractCoreBrandTokens(companyName);
  const primaryToken = brandTokens[0] || companyName.toLowerCase().replace(/[^a-z0-9]/g, '');

  // Determine candidate website & domain
  let resolvedWebsite = normalizeUrl(input.websiteUrl);
  let resolvedDomain = extractHostname(resolvedWebsite || input.domain);
  if (FREE_EMAIL_DOMAINS.has(resolvedDomain)) {
    resolvedDomain = '';
    if (!input.websiteUrl) resolvedWebsite = '';
  }

  // Step 1: Run public web search first (also helps discover official website if founder only gave company name)
  const searchQuery = resolvedDomain
    ? `"${companyName}" ${resolvedDomain}`
    : `"${companyName}" official website`;
  const webSearchResults = await performPublicWebSearch(searchQuery);

  // Auto-discover official website from web search results if founder didn't enter one
  if (!resolvedWebsite && webSearchResults.length > 0) {
    const matchingSite = webSearchResults.find((r) => {
      const host = extractHostname(r.url);
      return (
        host &&
        !/(linkedin\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|wikipedia\.org|ambitionbox|glassdoor|zaubacorp|tofler|crunchbase)/i.test(
          host
        ) &&
        brandTokens.some((t) => host.includes(t))
      );
    });
    if (matchingSite) {
      try {
        const u = new URL(matchingSite.url);
        resolvedWebsite = `${u.protocol}//${u.hostname}`;
        resolvedDomain = u.hostname.replace(/^www\./i, '').toLowerCase();
      } catch {
        // ignore
      }
    }
  }

  // Fallback domain guess if still empty (e.g., "Solventek PVT LTD" -> https://solventek.com)
  if (!resolvedWebsite && primaryToken.length >= 4) {
    for (const tld of ['com', 'in', 'io', 'ai', 'co']) {
      const candidateHost = `${primaryToken}.${tld}`;
      try {
        const ips = await dns.resolve4(candidateHost);
        if (ips.length > 0) {
          resolvedDomain = candidateHost;
          resolvedWebsite = `https://${candidateHost}`;
          break;
        }
      } catch {
        // try next tld
      }
    }
  }

  if (!resolvedWebsite && resolvedDomain) {
    resolvedWebsite = `https://${resolvedDomain}`;
  }

  // Step 2: Live DNS (A + MX) check
  let dnsAOk = false;
  let dnsMxOk = false;
  if (resolvedDomain) {
    const [aRes, mxRes] = await Promise.allSettled([
      dns.resolve4(resolvedDomain),
      dns.resolveMx(resolvedDomain),
    ]);
    dnsAOk = aRes.status === 'fulfilled' && aRes.value.length > 0;
    dnsMxOk = mxRes.status === 'fulfilled' && mxRes.value.length > 0;
  }

  // Step 3: Live Website HTTPS/HTTP Crawl
  let websiteReachable = false;
  let websiteHttps = false;
  let websiteStatus = 0;
  let websiteTitle = '';
  let websiteSnippet = '';
  let websiteBodyText = '';

  if (resolvedWebsite) {
    const urlsToTry = [resolvedWebsite];
    if (resolvedWebsite.startsWith('https://')) {
      urlsToTry.push(resolvedWebsite.replace(/^https:\/\//, 'http://'));
    }
    for (const targetUrl of urlsToTry) {
      try {
        const resp = await fetchWithTimeout(targetUrl, 6500);
        websiteStatus = resp.status;
        if (resp.status >= 200 && resp.status < 405) {
          websiteReachable = true;
          websiteHttps = resp.url.startsWith('https://');
          const html = (await resp.text()).slice(0, 120000);
          const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          websiteTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).slice(0, 160) : '';
          const metaDesc =
            html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
          websiteSnippet = metaDesc ? decodeHtmlEntities(metaDesc[1]).slice(0, 260) : '';
          websiteBodyText = decodeHtmlEntities(
            html
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
          ).slice(0, 6000);
          if (!websiteSnippet && websiteBodyText.length > 40) {
            websiteSnippet = websiteBodyText.slice(0, 220);
          }
          break;
        }
      } catch {
        // try fallback protocol
      }
    }
  }

  // Step 4: Brand & Business Legitimacy Evaluation
  const combinedSiteText = `${resolvedDomain} ${websiteTitle} ${websiteSnippet} ${websiteBodyText}`.toLowerCase();
  const brandMatchedOnSite =
    websiteReachable && brandTokens.some((t) => combinedSiteText.includes(t));
  const hasBusinessSignals =
    /(about|services|solutions|careers|contact|products|copyright|©|privacy|terms|linkedin|team|company|client)/i.test(
      combinedSiteText
    );

  const webHitsMatchingBrand = webSearchResults.filter((r) => {
    const hay = `${r.title} ${r.url} ${r.snippet}`.toLowerCase();
    return brandTokens.some((t) => hay.includes(t));
  });

  // Step 5: Anti-scam & zero-fee policy check
  const auditCorpus = `${companyName} ${input.description || ''} ${websiteTitle} ${websiteSnippet}`;
  const scamDetected = SCAM_FEE_PATTERN.test(auditCorpus);

  // Step 6: LinkedIn & Profile Completeness
  const validLinkedin = /^https?:\/\/(www\.)?linkedin\.com\/(in|company)\/[a-zA-Z0-9._%-]+/i.test(
    (input.linkedinUrl || '').trim()
  );
  const hasDescription = (input.description || '').trim().length >= 20;

  // Score Calculation (0 - 100)
  const websitePts = websiteReachable ? (websiteHttps ? 30 : 25) : 0;
  const brandPts = brandMatchedOnSite ? (hasBusinessSignals ? 20 : 15) : websiteReachable && hasBusinessSignals ? 10 : 0;
  const dnsPts = (dnsAOk ? 10 : 0) + (dnsMxOk ? 5 : 0);
  const searchPts =
    webHitsMatchingBrand.length >= 2
      ? 15
      : webHitsMatchingBrand.length === 1
      ? 11
      : websiteReachable && brandMatchedOnSite
      ? 10 // Website itself proved live web presence even if search engine throttled
      : 0;
  const profilePts = (validLinkedin ? 5 : 0) + (hasDescription ? 5 : 3);
  const safetyPts = scamDetected ? 0 : 10;

  const totalScore = Math.min(100, websitePts + brandPts + dnsPts + searchPts + profilePts + safetyPts);

  const approved = !scamDetected && totalScore >= 60 && (websiteReachable || webHitsMatchingBrand.length >= 2 || dnsAOk);
  const status: CompanyVerificationReport['status'] = scamDetected
    ? 'rejected'
    : approved
    ? 'verified'
    : 'pending';

  const checks: CompanyCheckItem[] = [
    {
      key: 'website',
      label: 'Live Website & SSL Check',
      passed: websiteReachable,
      score: websitePts,
      maxScore: 30,
      detail: websiteReachable
        ? `Verified live (${websiteHttps ? 'HTTPS' : 'HTTP'} ${websiteStatus}) at ${resolvedWebsite}`
        : resolvedWebsite
        ? `Could not reach ${resolvedWebsite}`
        : 'Add your official company website URL',
    },
    {
      key: 'brand',
      label: 'Brand & Business Legitimacy',
      passed: brandMatchedOnSite,
      score: brandPts,
      maxScore: 20,
      detail: brandMatchedOnSite
        ? `Matched "${companyName}" on site${websiteTitle ? ` ("${websiteTitle.slice(0, 60)}")` : ''}`
        : 'Website content did not clearly match company name',
    },
    {
      key: 'dns',
      label: 'Public DNS & Mail Servers',
      passed: dnsAOk,
      score: dnsPts,
      maxScore: 15,
      detail: dnsAOk
        ? `DNS active for ${resolvedDomain}${dnsMxOk ? ' · MX mail records verified' : ''}`
        : 'No public DNS A-record resolved for domain',
    },
    {
      key: 'websearch',
      label: 'Public Web Search Presence',
      passed: webHitsMatchingBrand.length > 0 || (websiteReachable && brandMatchedOnSite),
      score: searchPts,
      maxScore: 15,
      detail:
        webHitsMatchingBrand.length > 0
          ? `Found ${webHitsMatchingBrand.length} public web reference(s) matching "${companyName}"`
          : websiteReachable && brandMatchedOnSite
          ? `Verified directly via live official website (${resolvedDomain})`
          : 'Limited public search results found',
    },
    {
      key: 'profile',
      label: 'LinkedIn & Company About',
      passed: validLinkedin || hasDescription,
      score: profilePts,
      maxScore: 10,
      detail: `${validLinkedin ? 'LinkedIn verified' : 'Add LinkedIn URL'} · ${hasDescription ? 'Company bio provided' : 'Add company summary'}`,
    },
    {
      key: 'safety',
      label: 'Zero-Fee & Anti-Scam Audit',
      passed: !scamDetected,
      score: safetyPts,
      maxScore: 10,
      detail: scamDetected
        ? 'Blocked: prohibited candidate fee or deposit language detected'
        : 'Passed KaryaSprout zero-fee & candidate safety policy',
    },
  ];

  const summary = scamDetected
    ? `Rejected automatically: prohibited candidate fee language detected for ${companyName}.`
    : approved
    ? `Auto-verified ${companyName} (${totalScore}/100) via live website, DNS, and web background check — job postings now publish instantly without admin review.`
    : `Background check scored ${totalScore}/100 for ${companyName}. Add or correct your official company website URL and re-run auto-verification.`;

  return {
    approved,
    score: totalScore,
    status,
    summary,
    resolvedWebsite,
    resolvedDomain,
    websiteTitle,
    websiteSnippet,
    checks,
    webSearchResults: webHitsMatchingBrand.slice(0, 4),
    checkedAt: new Date().toISOString(),
  };
}


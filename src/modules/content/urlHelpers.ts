export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractDomain(raw: string): string | null {
  try {
    const parsed = new URL(normalizeUrl(raw));
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return null;
  }
}

export function isValidUrl(raw: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(raw));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function detectReferencePlatform(rawUrl: string): string | null {
  const domain = extractDomain(rawUrl)?.toLowerCase();
  if (!domain) return null;
  if (domain.includes('tiktok.com')) return 'TikTok';
  if (domain.includes('instagram.com')) return 'Instagram';
  if (domain.includes('youtube.com') || domain.includes('youtu.be')) return 'YouTube';
  if (domain.includes('linkedin.com')) return 'LinkedIn';
  if (domain === 'x.com' || domain.endsWith('.x.com') || domain.includes('twitter.com')) return 'X';
  if (domain.includes('medium.com') || domain.includes('substack.com')) return 'Article';
  return 'Website';
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const clean = part.trim().replace(/^#/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

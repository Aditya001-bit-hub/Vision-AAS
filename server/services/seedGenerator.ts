/**
 * Auto seed generation for dark web crawling
 * Generates seed URLs based on search query with keyword expansion
 */

export interface SeedConfig {
  query: string;
  scope: 'dark' | 'surface' | 'both';
  depth: number;
}

/**
 * Generate seed URLs automatically based on query
 */
export function generateSeeds(config: SeedConfig): string[] {
  const { query, scope, depth } = config;
  const seeds: string[] = [];

  // Clean query
  const cleanQuery = query.toLowerCase().trim();

  if (scope === 'dark' || scope === 'both') {
    // REAL V3 ONION Search Engines & Indexes (Publicly known)
    // Ahmia
    seeds.push(`http://juhanurmihxlp77nkq76byazcldy2hlmovfu2epvl5ankdibsot4csyd.onion/search/?q=${encodeURIComponent(query)}`);
    // Torch (V3 mirror if available, or just fallback to Ahmia which is most reliable)
    // Haystak (Requires premium for API, but search URL is public)
    seeds.push(`http://haystak5njsmn2hqkewvvqwc2r3af6ueo6zh4fkw3q33ol665cbd5bqd.onion/?q=${encodeURIComponent(query)}`);

    // DuckDuckGo V3 (Good for testing)
    const ddgOnion = "https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion";
    if (query.includes("duck") || query.includes("search") || scope === 'dark') {
      seeds.push(`${ddgOnion}/?q=${encodeURIComponent(query)}`);
    }

    // ProPublica V3 (Safe test target)
    if (query.includes("news") || query.includes("paper")) {
      seeds.push("http://p53lf57qovyuvwsc6xnrppyply3vtqm7l6pcobkmyqsiofyeznfu5uqd.onion");
    }

    // Tor Project V3
    seeds.push("http://2gzyxa5ihm7nsggfxnu52rck2vv4rvmdlkiu3zzui5du4xyclen53wid.onion");

    // Add synthesized V3 URLs ONLY if we assume they exist (unlikely to find by guessing 56 chars)
    // Unlike V2, V3 addresses can't be guessed by keyword.
    // So we rely on the search engines above.
    // We can also add "Test" seeds for "bitcoin" if requested:
    if (cleanQuery.includes("bitcoin") || cleanQuery.includes("crypto")) {
      // Wasabi Wallet (example legitimate bitcoin onion)
      seeds.push("http://wasabiukrxmkhel4mi2xbo4198xk3z5b2b5a6wuhbxj6reca23c34yd.onion");
      // Hidden Wallet (example)
      // seeds.push("http://...onion")
    }
  }

  if (scope === 'surface' || scope === 'both') {
    // Surface web seeds (for OSINT)
    seeds.push(`https://duckduckgo.com/?q=${encodeURIComponent(query)}+drug+forum`);
  }

  // Limit based on depth
  const maxSeeds = Math.min(seeds.length, depth * 10);
  return seeds.slice(0, maxSeeds);
}

/**
 * Expand keywords for better search coverage
 */
export function expandKeywords(query: string): string[] {
  const baseKeywords = [query];
  return [...new Set(baseKeywords)];
}

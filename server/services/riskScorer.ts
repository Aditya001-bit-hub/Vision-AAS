/**
 * NLP & Risk Scoring Pipeline
 * Analyzes crawled content and calculates risk scores
 */

export interface RiskAnalysis {
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  threats: string[];
  entities: string[];
  intent: string;
}

/**
 * Drug-related keywords with risk weights
 */
const DRUG_KEYWORDS = {
  high: ['cocaine', 'heroin', 'fentanyl', 'methamphetamine', 'crack', 'crystal meth', 'opioid', 'oxycodone'],
  medium: ['marijuana', 'cannabis', 'weed', 'hash', 'mdma', 'ecstasy', 'lsd', 'psilocybin'],
  low: ['pharmaceutical', 'prescription', 'medication']
};

/**
 * Vendor-related keywords
 */
const VENDOR_KEYWORDS = ['vendor', 'seller', 'dealer', 'supplier', 'marketplace', 'shop', 'store', 'listing'];

/**
 * Transaction-related keywords (high risk)
 */
const TRANSACTION_KEYWORDS = ['bitcoin', 'btc', 'payment', 'price', 'cost', 'buy', 'purchase', 'order', 'shipping'];

/**
 * Extract entities from text (simplified NLP)
 */
function extractEntities(text: string): string[] {
  const entities: string[] = [];
  const lowerText = text.toLowerCase();

  // Extract drug names
  Object.values(DRUG_KEYWORDS).flat().forEach(drug => {
    if (lowerText.includes(drug.toLowerCase())) {
      entities.push(drug);
    }
  });

  // Extract vendor indicators
  VENDOR_KEYWORDS.forEach(keyword => {
    if (lowerText.includes(keyword)) {
      entities.push(keyword);
    }
  });

  return [...new Set(entities)]; // Remove duplicates
}

/**
 * Detect intent from text
 */
function detectIntent(text: string): string {
  const lowerText = text.toLowerCase();

  if (TRANSACTION_KEYWORDS.some(kw => lowerText.includes(kw))) {
    return 'transaction';
  }
  if (VENDOR_KEYWORDS.some(kw => lowerText.includes(kw))) {
    return 'vendor';
  }
  if (Object.values(DRUG_KEYWORDS.high).some(kw => lowerText.includes(kw))) {
    return 'high_risk_drug';
  }
  if (Object.values(DRUG_KEYWORDS.medium).some(kw => lowerText.includes(kw))) {
    return 'medium_risk_drug';
  }

  return 'information';
}

/**
 * Calculate risk score based on content analysis
 */
export function calculateRiskScore(html: string, url: string): RiskAnalysis {
  const lowerHtml = html.toLowerCase();
  const lowerUrl = url.toLowerCase();

  let riskScore = 0;
  const threats: string[] = [];
  const entities = extractEntities(html + ' ' + url);

  // High-risk drug keywords
  DRUG_KEYWORDS.high.forEach(keyword => {
    const count = (lowerHtml.match(new RegExp(keyword, 'g')) || []).length;
    if (count > 0) {
      riskScore += count * 15;
      threats.push(`High-risk drug keyword: ${keyword} (${count}x)`);
    }
  });

  // Medium-risk drug keywords
  DRUG_KEYWORDS.medium.forEach(keyword => {
    const count = (lowerHtml.match(new RegExp(keyword, 'g')) || []).length;
    if (count > 0) {
      riskScore += count * 8;
    }
  });

  // Vendor indicators
  VENDOR_KEYWORDS.forEach(keyword => {
    if (lowerHtml.includes(keyword)) {
      riskScore += 10;
      threats.push(`Vendor indicator: ${keyword}`);
    }
  });

  // Transaction indicators
  TRANSACTION_KEYWORDS.forEach(keyword => {
    if (lowerHtml.includes(keyword)) {
      riskScore += 12;
      threats.push(`Transaction indicator: ${keyword}`);
    }
  });

  // Onion URL in content (potential link to other dark web sites)
  const onionLinks = (html.match(/[a-z0-9]{56}\.onion/g) || []).length;
  if (onionLinks > 0) {
    riskScore += onionLinks * 5;
    threats.push(`Found ${onionLinks} onion link(s) in content`);
  }

  // Intent detection
  const intent = detectIntent(html + ' ' + url);
  if (intent === 'transaction') {
    riskScore += 20;
  } else if (intent === 'high_risk_drug') {
    riskScore += 15;
  }

  // Normalize score (0-100)
  riskScore = Math.min(100, riskScore);

  // Determine risk level
  let riskLevel: 'low' | 'medium' | 'high';
  if (riskScore >= 70) {
    riskLevel = 'high';
  } else if (riskScore >= 40) {
    riskLevel = 'medium';
  } else {
    riskLevel = 'low';
  }

  return {
    riskScore,
    riskLevel,
    threats,
    entities,
    intent
  };
}


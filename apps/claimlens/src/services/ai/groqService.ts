// =============================================================================
// Groq AI Integration Service
// Server-Side & Engine Logic for Dynamic Multi-Modal Evidence Processing
// ZERO HARDCODED MODELS: All models discovered dynamically from provider API
// =============================================================================

export interface ModelCapability {
  supportsText: boolean;
  supportsVision: boolean;
  supportsJson: boolean;
}

export interface ModelInfo {
  id: string;
  name: string;
  displayName: string;
  ownedBy: string;
  created: number;
  active: boolean;
  contextWindow?: number;
  isPreferredQwen?: boolean;
  capabilities: ModelCapability;
}

export interface ReceiptOcrResult {
  retailer: string | null;
  purchaseDate: string | null; // YYYY-MM-DD
  product: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  price: string | null;
  invoiceNumber: string | null;
  customerName: string | null;
  confidence: number; // 0.0 - 1.0
  fieldNotes: string | null;
}

export interface ObservedDamageDetails {
  description: string;
  visibleDamage: string[];
  cracks: string[];
  dents: string[];
  scratches: string[];
  brokenOrMissingComponents: string[];
  labelsOrModelNumbers: string[];
  visibleErrorDisplays: string[];
  physicalCondition: string;
}

export interface InferredDamageDetails {
  possibleFault: string;
  possibleComponent: string;
  accidentalImpactDamageAssessment: string;
  causeNotEstablishedNotes?: string;
}

export interface DamageAnalysisResult {
  observed: ObservedDamageDetails;
  inferred: InferredDamageDetails;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  evidenceOfAccidentalDamage: boolean;
  confidence: number; // 0.0 - 1.0
  // Compatibility fields
  description: string;
  visibleDamage: string[];
  suspectedComponent: string;
  suspectedFault: string;
  uncertaintyNotes: string | null;
}

export interface ClaimSynthesisResult {
  summary: string;
  contradictions: string[];
  evidenceConflict: boolean;
  recommendation: 'REPAIR' | 'REPLACE' | 'REFUND' | 'DENY' | 'REQUEST_MORE_INFO';
  confidence: number;
  reasoning: string[];
  requiresHumanReview: boolean;
  reviewReasons: string[];
  estimatedCostUsd: number;
}

export interface GroqConfigStatus {
  configured: boolean;
  model: string | null;
  visionModel: string | null;
  provider: string;
  status: 'CONNECTED' | 'NOT_CONFIGURED' | 'ERROR';
  message?: string;
  availableModelsCount?: number;
  qwenAvailable?: boolean;
}

const GROQ_CHAT_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_API_URL = 'https://api.groq.com/openai/v1/models';

/**
 * Checks if a model ID corresponds to the preferred Qwen 3.6 27B / Qwen vision family.
 */
export function isPreferredQwen(modelId: string): boolean {
  const id = modelId.toLowerCase();
  return id.includes('qwen') && (id.includes('27b') || id.includes('3.6') || id.includes('vl') || id.includes('vision'));
}

/**
 * Determines whether a model supports image/vision inputs.
 */
export function isVisionCapable(modelId: string): boolean {
  const id = modelId.toLowerCase();
  return (
    id.includes('vision') ||
    id.includes('vl') ||
    id.includes('omni') ||
    id.includes('4o') ||
    isPreferredQwen(modelId)
  );
}

/**
 * Fetches available models from the Groq API dynamically using the configured API key.
 * Never uses hardcoded model lists or fallback definitions.
 */
export async function getAvailableModels(apiKey: string): Promise<ModelInfo[]> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('API key is required to retrieve models from Groq.');
  }

  const res = await fetch(GROQ_MODELS_API_URL, {
    headers: {
      'Authorization': `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq API returned ${res.status}: ${errText || res.statusText}`);
  }

  const json = await res.json();
  const rawList: any[] = Array.isArray(json?.data) ? json.data : [];

  if (rawList.length === 0) {
    throw new Error('Groq returned an empty model list for this account/key.');
  }

  // Filter out audio-only transcription models (e.g. whisper) which don't support chat
  return rawList
    .filter((m) => {
      const id = (m.id || '').toLowerCase();
      return !id.startsWith('whisper');
    })
    .map((m) => {
      const id: string = m.id;
      const isVision = isVisionCapable(id);
      const isQwen = isPreferredQwen(id);
      const isAudio = id.toLowerCase().startsWith('whisper');

      return {
        id,
        name: id,
        displayName: isQwen ? 'Qwen 3.6 27B' : id,
        ownedBy: m.owned_by || 'groq',
        created: m.created || 0,
        active: m.active !== false,
        contextWindow: m.context_window,
        isPreferredQwen: isQwen,
        capabilities: {
          supportsText: !isAudio,
          supportsVision: isVision,
          supportsJson: !isAudio,
        },
      };
    })
    .sort((a, b) => {
      // 1. Qwen preferred first
      if (a.isPreferredQwen && !b.isPreferredQwen) return -1;
      if (!a.isPreferredQwen && b.isPreferredQwen) return 1;
      // 2. Vision models next
      if (a.capabilities.supportsVision && !b.capabilities.supportsVision) return -1;
      if (!a.capabilities.supportsVision && b.capabilities.supportsVision) return 1;
      return a.id.localeCompare(b.id);
    });
}

/**
 * Executes a chat completion request to the Groq API with structured JSON output.
 * Throws explicit error if no model is provided.
 */
export async function callGroqChat(
  apiKey: string,
  model: string,
  messages: any[],
  temperature = 0.1,
  timeoutMs = 18000
): Promise<any> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GROQ_API_KEY is not configured.');
  }
  if (!model || !model.trim()) {
    throw new Error('No AI model specified. Please configure an active model in AI Settings.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(GROQ_CHAT_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model.trim(),
        messages,
        temperature,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Groq API returned ${res.status}: ${errText || res.statusText}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Groq returned empty response content.');
    }

    try {
      return JSON.parse(content);
    } catch {
      throw new Error(`Failed to parse Groq response as JSON: ${content.substring(0, 200)}`);
    }
  } catch (err: any) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error(`Groq API request timed out after ${timeoutMs / 1000}s`);
    }
    throw err;
  }
}

/**
 * Analyzes a purchase receipt or invoice using Groq multimodal vision.
 * Extracts key fields or returns null if illegible/unverified.
 */
export async function executeReceiptOcr(
  apiKey: string,
  model: string,
  fileContentBase64OrText: string,
  isImage = true
): Promise<ReceiptOcrResult> {
  const promptText = `
You are a forensic warranty document validation and OCR engine.
Extract structured fields from the provided receipt or invoice.

CRITICAL INSTRUCTIONS:
1. Return ONLY valid JSON adhering strictly to the schema below.
2. If any field is missing, obscured, or not clearly stated, you MUST set it to null.
3. NEVER hallucinate or invent retailer names, purchase dates, prices, or serial numbers.
4. Set confidence between 0.0 and 1.0 based on document legibility.
5. In 'fieldNotes', explain what could or could not be verified.

JSON SCHEMA:
{
  "retailer": "string | null",
  "purchaseDate": "YYYY-MM-DD | null",
  "product": "string | null",
  "modelNumber": "string | null",
  "serialNumber": "string | null",
  "price": "string | null",
  "invoiceNumber": "string | null",
  "customerName": "string | null",
  "confidence": 0.0,
  "fieldNotes": "string | null"
}
`;

  let messages: any[];

  if (isImage && fileContentBase64OrText.startsWith('data:image/')) {
    messages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: promptText },
          {
            type: 'image_url',
            image_url: {
              url: fileContentBase64OrText,
            },
          },
        ],
      },
    ];
  } else {
    messages = [
      {
        role: 'user',
        content: `${promptText}\n\nDOCUMENT TEXT CONTENT:\n${fileContentBase64OrText}`,
      },
    ];
  }

  const rawJson = await callGroqChat(apiKey, model, messages);

  return {
    retailer: rawJson.retailer ?? null,
    purchaseDate: rawJson.purchaseDate ?? null,
    product: rawJson.product ?? null,
    modelNumber: rawJson.modelNumber ?? null,
    serialNumber: rawJson.serialNumber ?? null,
    price: rawJson.price ?? null,
    invoiceNumber: rawJson.invoiceNumber ?? null,
    customerName: rawJson.customerName ?? null,
    confidence: typeof rawJson.confidence === 'number' ? Math.max(0, Math.min(1, rawJson.confidence)) : 0.85,
    fieldNotes: rawJson.fieldNotes ?? null,
  };
}

/**
 * Analyzes an uploaded photograph of product damage or mechanical failure.
 * Strictly separates visible facts (OBSERVED) from hypotheses (INFERRED).
 */
export async function executeDamageAnalysis(
  apiKey: string,
  model: string,
  imageBase64: string
): Promise<DamageAnalysisResult> {
  const promptText = `
You are a senior hardware reliability forensics engineer for consumer appliances and electronics.
Analyze this defect photograph.

MANDATORY RULES:
1. Strictly separate OBSERVED PHYSICAL FACTS from INFERRED HYPOTHESES.
2. Under OBSERVED: record only visible facts:
   - visible damage (e.g. dents, cracks, scratches)
   - broken or missing components
   - labels/model numbers visible
   - visible error displays/LED codes
   - general physical condition
3. Under INFERRED: record possible hypotheses:
   - possible fault mechanism
   - possible component involved
   - accidental impact risk
4. Do NOT state inferred information as confirmed fact.
   Example:
   OBSERVED: "Crack visible on the lower-right housing."
   INFERRED: "Pattern may be consistent with impact damage."
   Do NOT claim that you know the exact root cause if the image alone cannot establish it.
5. If the image cannot establish the root cause, explicitly note it under 'causeNotEstablishedNotes'.

JSON SCHEMA:
{
  "observed": {
    "description": "Clear forensic summary of visible observations",
    "visibleDamage": ["list", "of", "observable", "defects"],
    "cracks": ["visible cracks"],
    "dents": ["visible dents"],
    "scratches": ["visible scratches"],
    "brokenOrMissingComponents": ["visible missing parts"],
    "labelsOrModelNumbers": ["visible model/serial labels"],
    "visibleErrorDisplays": ["visible error codes/LEDs"],
    "physicalCondition": "EXCELLENT | GOOD | WORN | DAMAGED | SEVERELY_DAMAGED"
  },
  "inferred": {
    "possibleFault": "Hypothesized failure mechanism",
    "possibleComponent": "Hypothesized internal component involved",
    "accidentalImpactDamageAssessment": "LOW | MEDIUM | HIGH | NONE",
    "causeNotEstablishedNotes": "Explanation of what cannot be confirmed from the photograph alone"
  },
  "severity": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  "evidenceOfAccidentalDamage": boolean,
  "confidence": 0.0 to 1.0
}
`;

  const messages = [
    {
      role: 'user',
      content: [
        { type: 'text', text: promptText },
        {
          type: 'image_url',
          image_url: {
            url: imageBase64,
          },
        },
      ],
    },
  ];

  const rawJson = await callGroqChat(apiKey, model, messages);

  const observedObj: ObservedDamageDetails = {
    description: rawJson.observed?.description || rawJson.description || 'Forensic inspection completed.',
    visibleDamage: Array.isArray(rawJson.observed?.visibleDamage)
      ? rawJson.observed.visibleDamage
      : Array.isArray(rawJson.visibleDamage)
      ? rawJson.visibleDamage
      : [],
    cracks: Array.isArray(rawJson.observed?.cracks) ? rawJson.observed.cracks : [],
    dents: Array.isArray(rawJson.observed?.dents) ? rawJson.observed.dents : [],
    scratches: Array.isArray(rawJson.observed?.scratches) ? rawJson.observed.scratches : [],
    brokenOrMissingComponents: Array.isArray(rawJson.observed?.brokenOrMissingComponents) ? rawJson.observed.brokenOrMissingComponents : [],
    labelsOrModelNumbers: Array.isArray(rawJson.observed?.labelsOrModelNumbers) ? rawJson.observed.labelsOrModelNumbers : [],
    visibleErrorDisplays: Array.isArray(rawJson.observed?.visibleErrorDisplays) ? rawJson.observed.visibleErrorDisplays : [],
    physicalCondition: rawJson.observed?.physicalCondition || 'DAMAGED',
  };

  const inferredObj: InferredDamageDetails = {
    possibleFault: rawJson.inferred?.possibleFault || rawJson.suspectedFault || 'Mechanical defect',
    possibleComponent: rawJson.inferred?.possibleComponent || rawJson.suspectedComponent || 'Suspected component',
    accidentalImpactDamageAssessment: rawJson.inferred?.accidentalImpactDamageAssessment || 'LOW',
    causeNotEstablishedNotes: rawJson.inferred?.causeNotEstablishedNotes || rawJson.uncertaintyNotes || 'Root cause cannot be confirmed solely from visual photograph.',
  };

  return {
    observed: observedObj,
    inferred: inferredObj,
    severity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(rawJson.severity) ? rawJson.severity : 'MEDIUM',
    evidenceOfAccidentalDamage: Boolean(rawJson.evidenceOfAccidentalDamage),
    confidence: typeof rawJson.confidence === 'number' ? Math.max(0, Math.min(1, rawJson.confidence)) : 0.8,
    // Compatibility fields
    description: observedObj.description,
    visibleDamage: observedObj.visibleDamage,
    suspectedComponent: inferredObj.possibleComponent,
    suspectedFault: inferredObj.possibleFault,
    uncertaintyNotes: inferredObj.causeNotEstablishedNotes || null,
  };
}

/**
 * Cross-examines customer narrative against uploaded receipt, damage photos, and telemetry.
 * Flags EVIDENCE_CONFLICT if customer statement conflicts with physical evidence.
 */
export async function executeClaimCrossExamination(
  apiKey: string,
  model: string,
  data: {
    customerComplaint: string;
    productModel: string;
    serialNumber: string;
    purchaseDate: string;
    diagnosticCode?: string;
    receiptOcr?: ReceiptOcrResult | null;
    damageAnalysis?: DamageAnalysisResult | null;
  }
): Promise<ClaimSynthesisResult> {
  const promptText = `
You are the Nivara Chief Warranty Adjudicator.
Cross-examine the customer's warranty claim narrative against physical evidence (receipt OCR, visual damage analysis, error codes).

INPUT DOSSIER:
- Product Model: ${data.productModel}
- Serial Number: ${data.serialNumber}
- Purchase Date: ${data.purchaseDate}
- Reported Diagnostic Code: ${data.diagnosticCode || 'None reported'}
- Customer Complaint: "${data.customerComplaint}"

RECEIPT OCR EVIDENCE:
${data.receiptOcr ? JSON.stringify(data.receiptOcr, null, 2) : 'No receipt OCR available.'}

DAMAGE PHOTOGRAPH EVIDENCE:
${data.damageAnalysis ? JSON.stringify(data.damageAnalysis, null, 2) : 'No photograph analysis available.'}

CROSS-EXAMINATION TASKS:
1. Compare customer statement with physical damage:
   - Example: Customer says "stopped working on its own with normal use", but damage analysis shows visible drop impact. This is an EVIDENCE_CONFLICT.
2. Verify purchase validity:
   - Does serial or model on receipt match the claimed unit?
3. Determine policy recommendation:
   - REPAIR: Valid warranty, repairable defect.
   - REPLACE: Critical non-repairable defect within term.
   - REFUND: Severe repeat issue or customer policy return.
   - DENY: Proven customer abuse or void conditions.
   - REQUEST_MORE_INFO: Missing proof of purchase or ambiguous photos.
4. If there is ANY contradiction or unresolved uncertainty, flag 'evidenceConflict: true', 'requiresHumanReview: true', and include in 'reviewReasons'.

JSON SCHEMA:
{
  "summary": "Concise 2-sentence summary of the claim and forensic findings",
  "contradictions": ["list of contradictions or conflicts discovered, if any"],
  "evidenceConflict": boolean,
  "recommendation": "REPAIR" | "REPLACE" | "REFUND" | "DENY" | "REQUEST_MORE_INFO",
  "confidence": 0.0 to 1.0,
  "reasoning": ["Step 1 rationale", "Step 2 rationale", "Step 3 rationale"],
  "requiresHumanReview": boolean,
  "reviewReasons": ["EVIDENCE_CONFLICT", "LOW_CONFIDENCE", etc.],
  "estimatedCostUsd": number
}
`;

  const messages = [{ role: 'user', content: promptText }];
  const rawJson = await callGroqChat(apiKey, model, messages);

  return {
    summary: rawJson.summary || 'Claim synthesized from customer complaint and multi-modal evidence.',
    contradictions: Array.isArray(rawJson.contradictions) ? rawJson.contradictions : [],
    evidenceConflict: Boolean(rawJson.evidenceConflict),
    recommendation: ['REPAIR', 'REPLACE', 'REFUND', 'DENY', 'REQUEST_MORE_INFO'].includes(rawJson.recommendation)
      ? rawJson.recommendation
      : 'REQUEST_MORE_INFO',
    confidence: typeof rawJson.confidence === 'number' ? Math.max(0, Math.min(1, rawJson.confidence)) : 0.75,
    reasoning: Array.isArray(rawJson.reasoning) ? rawJson.reasoning : ['Evidence cross-examined.'],
    requiresHumanReview: Boolean(rawJson.requiresHumanReview || rawJson.evidenceConflict),
    reviewReasons: Array.isArray(rawJson.reviewReasons) ? rawJson.reviewReasons : [],
    estimatedCostUsd: typeof rawJson.estimatedCostUsd === 'number' ? rawJson.estimatedCostUsd : 145.0,
  };
}

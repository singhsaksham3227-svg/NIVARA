// =============================================================================
// Nivara Reactive In-Memory & Persistence Store
// Manages claims, reviews, alerts, batches, RMAs, and engineering reports
// =============================================================================

import {
  Batch,
  Claim,
  DecisionRecommendation,
  EngineeringReport,
  ProductAlert,
  ReviewItem,
  RMA,
} from '../types';
import { ProductIntelligenceService } from './intelligence';

// Initial realistic batches
const INITIAL_BATCHES: Batch[] = [
  {
    batchNumber: 'B26-04',
    productModel: 'WM-420 Smart Front-Load Washer',
    productionDate: '2026-01-15',
    facility: 'Plant 2 - Stuttgart Assembly',
    totalUnitsManufactured: 1250,
    reportedDefectsCount: 105,
    defectRatePercentage: 8.4,
    status: 'CRITICAL_DEFECT',
  },
  {
    batchNumber: 'B25-11',
    productModel: 'DW-800 Dishwasher Ultra',
    productionDate: '2025-11-20',
    facility: 'Plant 4 - Wrocław Operations',
    totalUnitsManufactured: 2100,
    reportedDefectsCount: 97,
    defectRatePercentage: 4.6,
    status: 'ELEVATED',
  },
  {
    batchNumber: 'B26-01',
    productModel: 'OLED-65X Pro Vision Display',
    productionDate: '2026-01-05',
    facility: 'Plant 1 - Brno High-Tech',
    totalUnitsManufactured: 3400,
    reportedDefectsCount: 65,
    defectRatePercentage: 1.9,
    status: 'NORMAL',
  },
  {
    batchNumber: 'B25-08',
    productModel: 'ROBO-VAC X9 Robotic Vacuum',
    productionDate: '2025-08-14',
    facility: 'Plant 3 - Penang Precision',
    totalUnitsManufactured: 4200,
    reportedDefectsCount: 88,
    defectRatePercentage: 2.1,
    status: 'NORMAL',
  },
];

// Initial realistic claims
const INITIAL_CLAIMS: Claim[] = [
  {
    id: 'clm-9041',
    claimNumber: 'CLM-9041',
    customer: {
      id: 'cust-101',
      name: 'Marcus Vance',
      email: 'm.vance@example.com',
      phone: '+1 (555) 234-8901',
      address: '742 Evergreen Terrace, Springfield, OR',
      tier: 'STANDARD',
    },
    product: {
      id: 'prod-wm420',
      model: 'WM-420 Smart Front-Load Washer',
      modelNumber: 'WM420-SLV',
      category: 'APPLIANCES',
      warrantyDurationMonths: 24,
      releaseYear: 2025,
      serialNumberPattern: 'WM420-[A-Z0-9]{8}',
      commonFaults: ['Drum Drive Bearing Unit', 'Drain Pump Impeller'],
    },
    serialNumber: 'WM420-B2604882',
    productionBatch: 'B26-04',
    purchaseDate: '2026-02-10',
    warrantyPeriodMonths: 24,
    customerComplaint: 'Washing machine makes extreme grinding noise during high-speed spin cycle (1200 RPM) and throws error E17.',
    diagnosticCode: 'E17',
    evidence: [
      {
        id: 'ev-1',
        type: 'DIAGNOSTIC_CODE',
        title: 'Diagnostic Code E17 Decoded',
        extractedSnippet: 'Error E17: Main drum drive bearing impedance overload / mechanical rotational resistance.',
        relevanceScore: 0.96,
        verified: true,
        notes: 'Microcontroller non-volatile RAM confirms 14 bearing drag events over 7 days.',
      },
      {
        id: 'ev-2',
        type: 'INVOICE',
        title: 'Retailer Sales Invoice #INV-88219',
        filename: 'Invoice_BestBuy_Feb2026.pdf',
        extractedSnippet: 'Purchased 2026-02-10 at Best Buy Store #412. Amount: $899.99. Payment: Visa verified.',
        relevanceScore: 0.99,
        verified: true,
      },
      {
        id: 'ev-3',
        type: 'IMAGE',
        title: 'Inspection Photo - Rear Drum Bearing Housing',
        filename: 'drum_assembly_close_up.jpg',
        extractedSnippet: 'CV Inspection: Micro-fissures and dark metallic spalling residue surrounding outer bearing race.',
        relevanceScore: 0.92,
        verified: true,
      },
      {
        id: 'ev-4',
        type: 'AUDIO',
        title: 'Customer Audio Recording during Spin Cycle',
        filename: 'washer_spin_noise.m4a',
        extractedSnippet: 'Audio Spectrum: Prominent 4.2 kHz metal-on-metal grinding harmonically aligned with drum RPM.',
        relevanceScore: 0.88,
        verified: true,
      },
    ],
    warranty: {
      status: 'VALID',
      purchaseDate: '2026-02-10',
      warrantyPeriodMonths: 24,
      expirationDate: '2028-02-10',
      isWithinPeriod: true,
      proofOfPurchaseVerified: true,
      serialNumberMatchesBatch: true,
      coverageType: 'COMPREHENSIVE',
      voidConditionsDetected: [],
    },
    detectedFault: {
      id: 'fault-bearing',
      componentName: 'Drum Drive Bearing Unit',
      faultCode: 'E17',
      description: 'Micro-fractures and raceway spalling in main drum bearing assembly causing severe grinding during spin cycle.',
      category: 'MECHANICAL',
      severity: 'CRITICAL',
      standardLaborHours: 2.5,
      typicalPartCostUsd: 145.0,
    },
    aiDecision: {
      recommendation: 'REPAIR',
      confidence: 94,
      reasoning: [
        'Diagnostic code E17 confirms drum bearing resistance.',
        'Customer complaint indicates severe grinding during high spin.',
        'Computer vision analysis of uploaded image supports bearing-area damage.',
        'Valid comprehensive warranty within 24-month coverage window.',
      ],
      evidenceFindings: [
        'Diagnostic code E17 verified via onboard telemetry.',
        'Customer complaint narrative correlates with mechanical failure.',
        'High-resolution photo confirms bearing seal degradation.',
      ],
      contradictions: [],
      policyRulesTriggered: ['POLICY_STANDARD_AUTHORIZED_REPAIR'],
      estimatedCostUsd: 332.5,
      estimatedTurnaroundDays: 4,
      requiresHumanReview: false,
      reviewReasons: [],
    },
    status: 'AUTOMATED',
    createdAt: '2026-08-28T09:15:00Z',
    updatedAt: '2026-08-28T09:15:02Z',
    timeline: [
      {
        id: 'tl-1',
        timestamp: '2026-08-28T09:15:00Z',
        stage: 'INTAKE',
        actor: 'SYSTEM',
        description: 'Claim received via authorized dealer portal with 4 evidence files attached.',
      },
      {
        id: 'tl-2',
        timestamp: '2026-08-28T09:15:01Z',
        stage: 'OCR_EXTRACTION',
        actor: 'ROCKETRIDE_AI',
        description: 'Nivara document intelligence parsed invoice INV-88219 and verified serial number match.',
      },
      {
        id: 'tl-3',
        timestamp: '2026-08-28T09:15:01Z',
        stage: 'FAULT_DETECTION',
        actor: 'ROCKETRIDE_AI',
        description: 'Telemetry E17 + Acoustic node confirmed Drum Drive Bearing failure with 94% confidence.',
      },
      {
        id: 'tl-4',
        timestamp: '2026-08-28T09:15:02Z',
        stage: 'AI_TRIAGE',
        actor: 'ROCKETRIDE_AI',
        description: 'Policy engine generated REPAIR decision. Dispatched authorization to service depot.',
      },
    ],
  },
  {
    id: 'clm-9042',
    claimNumber: 'CLM-9042',
    customer: {
      id: 'cust-102',
      name: 'Elena Rostova',
      email: 'e.rostova@techmail.io',
      phone: '+1 (555) 345-6712',
      address: '104 Main Street, Austin, TX',
      tier: 'VIP',
    },
    product: {
      id: 'prod-oled65x',
      model: 'OLED-65X Pro Vision Display',
      modelNumber: 'OLED65X-PRO',
      category: 'ELECTRONICS',
      warrantyDurationMonths: 12,
      releaseYear: 2025,
      serialNumberPattern: 'OLED65-[A-Z0-9]{8}',
      commonFaults: ['T-CON Driver Interface Board', 'Power Supply Unit'],
    },
    serialNumber: 'OLED65-B2601903',
    productionBatch: 'B26-01',
    purchaseDate: '2025-11-15',
    warrantyPeriodMonths: 12,
    customerComplaint: 'Vertical neon green line running down right side of screen after 45 minutes of use.',
    diagnosticCode: 'DSP-01',
    evidence: [
      {
        id: 'ev-11',
        type: 'DIAGNOSTIC_CODE',
        title: 'Built-in Self Test: Pattern B-04',
        extractedSnippet: 'Internal GPU pattern test reveals corrupted line buffers on column driver IC #4.',
        relevanceScore: 0.95,
        verified: true,
      },
      {
        id: 'ev-12',
        type: 'INVOICE',
        title: 'Original Purchase Receipt',
        filename: 'Crutchfield_Receipt_9921.pdf',
        extractedSnippet: 'Verified authorized dealer purchase for $2,199.00.',
        relevanceScore: 0.98,
        verified: true,
      },
      {
        id: 'ev-13',
        type: 'IMAGE',
        title: 'TV Screen Artifact Photograph',
        filename: 'screen_line_artifact.png',
        extractedSnippet: 'CV: 1-pixel wide vertical line spanning 2160 scanlines. Zero glass crack or pressure spiderwebbing.',
        relevanceScore: 0.94,
        verified: true,
      },
    ],
    warranty: {
      status: 'VALID',
      purchaseDate: '2025-11-15',
      warrantyPeriodMonths: 12,
      expirationDate: '2026-11-15',
      isWithinPeriod: true,
      proofOfPurchaseVerified: true,
      serialNumberMatchesBatch: true,
      coverageType: 'COMPREHENSIVE',
      voidConditionsDetected: [],
    },
    detectedFault: {
      id: 'fault-tcon',
      componentName: 'T-CON Driver Interface Board',
      faultCode: 'DSP-01',
      description: 'OLED column driver COF ribbon bonding delamination; irrecoverable panel assembly defect.',
      category: 'ELECTRICAL',
      severity: 'CRITICAL',
      standardLaborHours: 3.0,
      typicalPartCostUsd: 1450.0,
    },
    aiDecision: {
      recommendation: 'REPLACE',
      confidence: 93,
      reasoning: [
        'COF ribbon driver bonding failure requires complete OLED panel module exchange.',
        'Module replacement cost ($1,450 + labor) exceeds 65% of device market value ($2,199).',
        'Customer qualifies for rapid whole-unit replacement under VIP SLA policy.',
      ],
      evidenceFindings: [
        'Image analysis eliminates accidental impact or user glass crack.',
        'Built-in self test verifies internal driver column failure.',
      ],
      contradictions: [],
      policyRulesTriggered: ['POLICY_BER_BEYOND_ECONOMICAL_REPAIR', 'POLICY_VIP_FAST_TRACK_REPLACE'],
      estimatedCostUsd: 1675.0,
      estimatedTurnaroundDays: 2,
      requiresHumanReview: false,
      reviewReasons: [],
    },
    status: 'AUTOMATED',
    createdAt: '2026-08-29T14:20:00Z',
    updatedAt: '2026-08-29T14:20:02Z',
    timeline: [
      {
        id: 'tl-11',
        timestamp: '2026-08-29T14:20:00Z',
        stage: 'INTAKE',
        actor: 'SYSTEM',
        description: 'Direct VIP concierge intake from customer portal.',
      },
      {
        id: 'tl-12',
        timestamp: '2026-08-29T14:20:01Z',
        stage: 'AI_TRIAGE',
        actor: 'ROCKETRIDE_AI',
        description: 'RocketRide panel diagnostics node evaluated beyond economical repair (BER). Automated REPLACE issued.',
      },
    ],
  },
  {
    id: 'clm-9043',
    claimNumber: 'CLM-9043',
    customer: {
      id: 'cust-103',
      name: 'Jonathan Hayes',
      email: 'jhayes@corp.net',
      phone: '+1 (555) 789-0145',
      address: '88 Tech Blvd, San Jose, CA',
      tier: 'STANDARD',
    },
    product: {
      id: 'prod-wm420',
      model: 'WM-420 Smart Front-Load Washer',
      modelNumber: 'WM420-SLV',
      category: 'APPLIANCES',
      warrantyDurationMonths: 24,
      releaseYear: 2025,
      serialNumberPattern: 'WM420-[A-Z0-9]{8}',
      commonFaults: ['Drum Drive Bearing Unit'],
    },
    serialNumber: 'WM420-B2604910',
    productionBatch: 'B26-04',
    purchaseDate: '2026-03-01',
    warrantyPeriodMonths: 24,
    customerComplaint: 'Washing machine will not start spin cycle. Loud metallic rattle heard from back.',
    diagnosticCode: 'E17',
    evidence: [
      {
        id: 'ev-21',
        type: 'CUSTOMER_STATEMENT',
        title: 'Customer Service Log',
        extractedSnippet: 'Caller reported failure started 2 days ago. No invoice uploaded yet.',
        relevanceScore: 0.75,
        verified: true,
      },
    ],
    warranty: {
      status: 'UNVERIFIED',
      purchaseDate: '2026-03-01',
      warrantyPeriodMonths: 24,
      expirationDate: '2028-03-01',
      isWithinPeriod: true,
      proofOfPurchaseVerified: false,
      serialNumberMatchesBatch: true,
      coverageType: 'LIMITED',
      voidConditionsDetected: [],
    },
    detectedFault: {
      id: 'fault-bearing-2',
      componentName: 'Drum Drive Bearing Unit',
      faultCode: 'E17',
      description: 'Drum drive bearing resistance overload.',
      category: 'MECHANICAL',
      severity: 'CRITICAL',
      standardLaborHours: 2.5,
      typicalPartCostUsd: 145.0,
    },
    aiDecision: {
      recommendation: 'REQUEST_MORE_INFO',
      confidence: 68,
      reasoning: [
        'Diagnostic code E17 correlates with known Batch B26-04 bearing failure pattern.',
        'However, mandatory proof-of-purchase invoice or dealer receipt was not submitted.',
        'Warranty eligibility cannot be confirmed without valid proof of sale date.',
      ],
      evidenceFindings: [
        'Missing proof of purchase invoice.',
        'Diagnostic telemetry matches known bearing defect.',
      ],
      contradictions: ['Proof of purchase unverified.'],
      policyRulesTriggered: ['POLICY_REQUIRE_RECEIPT', 'POLICY_ESCALATE_MISSING_DOCS'],
      estimatedCostUsd: 332.5,
      estimatedTurnaroundDays: 5,
      requiresHumanReview: true,
      reviewReasons: ['MISSING_DOCUMENTATION', 'WARRANTY_UNESTABLISHED', 'LOW_CONFIDENCE'],
    },
    status: 'IN_REVIEW',
    createdAt: '2026-08-30T10:00:00Z',
    updatedAt: '2026-08-30T10:00:02Z',
    timeline: [
      {
        id: 'tl-21',
        timestamp: '2026-08-30T10:00:00Z',
        stage: 'INTAKE',
        actor: 'SYSTEM',
        description: 'Customer intake received without invoice attachment.',
      },
      {
        id: 'tl-22',
        timestamp: '2026-08-30T10:00:02Z',
        stage: 'HUMAN_REVIEW',
        actor: 'ROCKETRIDE_AI',
        description: 'Low confidence (68%) and missing proof of purchase routed claim to Review Queue.',
      },
    ],
  },
  {
    id: 'clm-9044',
    claimNumber: 'CLM-9044',
    customer: {
      id: 'cust-104',
      name: 'Samantha Reed',
      email: 's.reed@greenwood.org',
      phone: '+1 (555) 456-7890',
      address: '22 Elm St, Boulder, CO',
      tier: 'STANDARD',
    },
    product: {
      id: 'prod-robovac',
      model: 'ROBO-VAC X9 Robotic Vacuum',
      modelNumber: 'RV-X9-WHT',
      category: 'APPLIANCES',
      warrantyDurationMonths: 12,
      releaseYear: 2025,
      serialNumberPattern: 'RV9-[A-Z0-9]{8}',
      commonFaults: ['Optical LiDAR Mirror Seal'],
    },
    serialNumber: 'RV9-B2508119',
    productionBatch: 'B25-08',
    purchaseDate: '2026-01-20',
    warrantyPeriodMonths: 12,
    customerComplaint: 'Unit stopped navigating and shut down while cleaning living room.',
    diagnosticCode: 'LDR-09',
    evidence: [
      {
        id: 'ev-31',
        type: 'IMAGE',
        title: 'Customer Uploaded Chassis Photo',
        filename: 'vacuum_front_bumper.jpg',
        extractedSnippet: 'CV: Severe crack along lower chassis bumper, yellow fluid stains, and deep abrasion scratches on LiDAR turret.',
        relevanceScore: 0.95,
        verified: true,
      },
      {
        id: 'ev-32',
        type: 'DIAGNOSTIC_CODE',
        title: 'LiDAR Telemetry Dump',
        extractedSnippet: 'Optical motor stalled. Casing deformation pinching mirror drive belt.',
        relevanceScore: 0.92,
        verified: true,
      },
    ],
    warranty: {
      status: 'VOID_SUSPECTED_ABUSE',
      purchaseDate: '2026-01-20',
      warrantyPeriodMonths: 12,
      expirationDate: '2027-01-20',
      isWithinPeriod: true,
      proofOfPurchaseVerified: true,
      serialNumberMatchesBatch: true,
      coverageType: 'LIMITED',
      voidConditionsDetected: ['PHYSICAL_IMPACT_FRACTURE', 'LIQUID_INGRESS'],
    },
    detectedFault: {
      id: 'fault-abuse',
      componentName: 'Optical LiDAR Housing & Bumper',
      faultCode: 'LDR-09',
      description: 'Physical blunt force impact fracture on lower housing causing mechanical pinch.',
      category: 'PHYSICAL_DAMAGE',
      severity: 'CRITICAL',
      standardLaborHours: 1.5,
      typicalPartCostUsd: 160.0,
    },
    aiDecision: {
      recommendation: 'DENY',
      confidence: 91,
      reasoning: [
        'Image inspection revealed high-energy external impact fractures on lower chassis.',
        'Staining consistent with liquid entry beyond IPX4 specification.',
        'Warranty policy §4.2 specifically disclaims physical shock, drop impact, and liquid spills.',
      ],
      evidenceFindings: [
        'CV evidence identified structural damage and chassis fracturing.',
        'Contradicts customer claim of unprovoked internal motor failure.',
      ],
      contradictions: [
        'Customer stated unit gently stopped; visual inspection shows severe blunt impact crack on front turret.',
      ],
      policyRulesTriggered: ['POLICY_EXCLUDE_ACCIDENTAL_DAMAGE', 'POLICY_EXCLUDE_LIQUID_INGRESS'],
      estimatedCostUsd: 272.5,
      estimatedTurnaroundDays: 3,
      requiresHumanReview: true,
      reviewReasons: ['ACCIDENTAL_DAMAGE_SUSPECTED', 'EVIDENCE_CONFLICT'],
    },
    status: 'IN_REVIEW',
    createdAt: '2026-08-30T11:45:00Z',
    updatedAt: '2026-08-30T11:45:02Z',
    timeline: [
      {
        id: 'tl-31',
        timestamp: '2026-08-30T11:45:00Z',
        stage: 'INTAKE',
        actor: 'SYSTEM',
        description: 'Customer intake received.',
      },
      {
        id: 'tl-32',
        timestamp: '2026-08-30T11:45:01Z',
        stage: 'FAULT_DETECTION',
        actor: 'ROCKETRIDE_AI',
        description: 'Computer vision node flagged exterior impact fractures.',
      },
      {
        id: 'tl-33',
        timestamp: '2026-08-30T11:45:02Z',
        stage: 'HUMAN_REVIEW',
        actor: 'ROCKETRIDE_AI',
        description: 'Suspected accidental damage escalated to Human Review Queue before issuing denial.',
      },
    ],
  },
  {
    id: 'clm-9045',
    claimNumber: 'CLM-9045',
    customer: {
      id: 'cust-105',
      name: 'Arthur Pendelton',
      email: 'a.pendelton@vintage.org',
      phone: '+1 (555) 901-2345',
      address: '15 Old Mill Road, Providence, RI',
      tier: 'STANDARD',
    },
    product: {
      id: 'prod-dw800',
      model: 'DW-800 Dishwasher Ultra',
      modelNumber: 'DW800-SS',
      category: 'APPLIANCES',
      warrantyDurationMonths: 24,
      releaseYear: 2024,
      serialNumberPattern: 'DW800-[A-Z0-9]{8}',
      commonFaults: ['Heating Element Relay'],
    },
    serialNumber: 'DW800-B2406112',
    productionBatch: 'B24-06',
    purchaseDate: '2024-03-10',
    warrantyPeriodMonths: 24,
    customerComplaint: 'Water does not heat up during sanitize cycle. Error code H02 displayed.',
    diagnosticCode: 'H02',
    evidence: [
      {
        id: 'ev-41',
        type: 'INVOICE',
        title: 'Home Depot Receipt dated March 10, 2024',
        filename: 'Receipt_HomeDepot_2024.pdf',
        extractedSnippet: 'Purchase date March 10, 2024. Standard 2-year warranty.',
        relevanceScore: 0.97,
        verified: true,
      },
      {
        id: 'ev-42',
        type: 'DIAGNOSTIC_CODE',
        title: 'Diagnostic Code H02 Decoded',
        extractedSnippet: 'Code H02: Heating element relay failure.',
        relevanceScore: 0.95,
        verified: true,
      },
    ],
    warranty: {
      status: 'EXPIRED',
      purchaseDate: '2024-03-10',
      warrantyPeriodMonths: 24,
      expirationDate: '2026-03-10',
      isWithinPeriod: false,
      proofOfPurchaseVerified: true,
      serialNumberMatchesBatch: true,
      coverageType: 'EXPIRED',
      voidConditionsDetected: ['WARRANTY_WINDOW_LAPSED'],
    },
    detectedFault: {
      id: 'fault-heater-exp',
      componentName: 'Heating Element Relay',
      faultCode: 'H02',
      description: 'Thermal fatigue on heater relay contacts.',
      category: 'ELECTRICAL',
      severity: 'MAJOR',
      standardLaborHours: 1.0,
      typicalPartCostUsd: 85.0,
    },
    aiDecision: {
      recommendation: 'DENY',
      confidence: 99,
      reasoning: [
        'Product was purchased on 2024-03-10 with a 24-month limited warranty.',
        'Warranty expired on 2026-03-10, five months prior to claim submission.',
        'Out-of-warranty claims must be directed to authorized paid repair centers.',
      ],
      evidenceFindings: [
        'Invoice verified; coverage lapsed.',
        'No active extended warranty coverage contract found.',
      ],
      contradictions: [
        'Claim filed after legal warranty expiration date.',
      ],
      policyRulesTriggered: ['POLICY_EXCLUDE_OUT_OF_WARRANTY'],
      estimatedCostUsd: 160.0,
      estimatedTurnaroundDays: 0,
      requiresHumanReview: false,
      reviewReasons: [],
    },
    status: 'AUTOMATED',
    createdAt: '2026-08-31T08:10:00Z',
    updatedAt: '2026-08-31T08:10:02Z',
    timeline: [
      {
        id: 'tl-41',
        timestamp: '2026-08-31T08:10:00Z',
        stage: 'INTAKE',
        actor: 'SYSTEM',
        description: 'Claim intake processed.',
      },
      {
        id: 'tl-42',
        timestamp: '2026-08-31T08:10:01Z',
        stage: 'WARRANTY_CHECK',
        actor: 'ROCKETRIDE_AI',
        description: 'Calculated elapsed time: 29.7 months vs 24.0 month maximum policy window.',
      },
      {
        id: 'tl-43',
        timestamp: '2026-08-31T08:10:02Z',
        stage: 'AI_TRIAGE',
        actor: 'ROCKETRIDE_AI',
        description: 'Automated DENIAL notice prepared with authorized paid service referral options.',
      },
    ],
  },
];

// Initial realistic RMAs
const INITIAL_RMAS: RMA[] = [
  {
    id: 'rma-1001',
    rmaNumber: 'RMA-2026-8801',
    claimId: 'clm-9041',
    claimNumber: 'CLM-9041',
    customerName: 'Marcus Vance',
    customerAddress: '742 Evergreen Terrace, Springfield, OR',
    productModel: 'WM-420 Smart Front-Load Washer',
    serialNumber: 'WM420-B2604882',
    action: 'REPAIR',
    authorizedBy: 'Nivara AI Engine (Policy Rule #104)',
    authorizedAt: '2026-08-28T09:15:02Z',
    expiresAt: '2026-09-28T09:15:02Z',
    shippingCarrier: 'FedEx Freight Ground',
    trackingNumber: '7948-2819-0012-991',
    returnCenterAddress: 'Nivara Regional Hub 4, Depot #12, Portland, OR 97201',
    barcodeValue: 'RMA*20268801*WM420*B2604882',
    specialInstructions: [
      'Drum lock transit bolts must be installed before freight pickup.',
      'Technician must inspect bearing race and document spalling depth.',
      'Batch B26-04 part quarantine protocol active: retain damaged bearing for metallurgy team.',
    ],
  },
  {
    id: 'rma-1002',
    rmaNumber: 'RMA-2026-8802',
    claimId: 'clm-9042',
    claimNumber: 'CLM-9042',
    customerName: 'Elena Rostova',
    customerAddress: '104 Main Street, Austin, TX',
    productModel: 'OLED-65X Pro Vision Display',
    serialNumber: 'OLED65-B2601903',
    action: 'REPLACEMENT',
    authorizedBy: 'Nivara AI Engine (VIP Fast-Track)',
    authorizedAt: '2026-08-29T14:20:02Z',
    expiresAt: '2026-09-29T14:20:02Z',
    shippingCarrier: 'UPS White Glove Delivery',
    trackingNumber: '1Z9999999999999999',
    returnCenterAddress: 'Nivara Electronics Recovery Hub, Dallas, TX 75201',
    barcodeValue: 'RMA*20268802*OLED65*B2601903',
    specialInstructions: [
      'Two-person white glove swap: deliver brand new OLED-65X-PRO and pack defective unit.',
      'Preserve original TV packaging for return transit if intact.',
    ],
  },
];

// Initial realistic Engineering Reports
const INITIAL_ENGINEERING_REPORTS: EngineeringReport[] = [
  {
    id: 'rep-eng-01',
    reportNumber: 'ENG-DEFECT-2026-01',
    title: 'Batch Defect Investigation: WM-420 Drum Bearing Premature Spalling',
    productModel: 'WM-420 Smart Front-Load Washer',
    targetBatch: 'B26-04',
    faultCategory: 'MECHANICAL',
    componentName: 'Drum Drive Bearing Unit',
    observedFailureRate: 8.4,
    baselineFailureRate: 2.1,
    anomalyMultiplier: 4.0,
    affectedClaimsCount: 105,
    generatedAt: '2026-08-27T16:30:00Z',
    rootCauseAnalysis:
      'Metallurgical micro-indentation analysis performed on 12 returned bearings reveals insufficient case-hardening depth (0.35mm observed vs 0.85mm specification) on inner raceway from steel heat treatment Lot #2026-Q1 (Supplier: RheinMetall Bearing AG). Accelerated fatigue occurs at high spin speeds.',
    recommendation: 'TARGETED_RECALL',
    engineeringLead: 'Dr. Hans Gruber, VP Quality Engineering',
  },
];

type Listener = () => void;

class ClaimStoreService {
  private claims: Claim[] = [...INITIAL_CLAIMS];
  private batches: Batch[] = [...INITIAL_BATCHES];
  private rmas: RMA[] = [...INITIAL_RMAS];
  private engineeringReports: EngineeringReport[] = [...INITIAL_ENGINEERING_REPORTS];
  private listeners: Listener[] = [];

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        let raw = window.localStorage.getItem('nivara_store');
        if (!raw) {
          const legacy = window.localStorage.getItem('claimlens_store');
          if (legacy) {
            raw = legacy.replace(/ClaimLens/g, 'Nivara').replace(/claimlens/g, 'nivara');
            window.localStorage.removeItem('claimlens_store');
            window.localStorage.setItem('nivara_store', raw);
          }
        } else if (raw.includes('ClaimLens')) {
          raw = raw.replace(/ClaimLens/g, 'Nivara');
          window.localStorage.setItem('nivara_store', raw);
        }

        if (raw) {
          raw = raw
            .replace(/ClaimLens/g, 'Nivara')
            .replace(/claimlens/g, 'nivara')
            .replace(/RocketRide AI Engine/g, 'Nivara AI Engine');
          window.localStorage.setItem('nivara_store', raw);
          const parsed = JSON.parse(raw);
          if (parsed.claims) this.claims = parsed.claims;
          if (parsed.batches) this.batches = parsed.batches;
          if (parsed.rmas) this.rmas = parsed.rmas;
          if (parsed.engineeringReports) this.engineeringReports = parsed.engineeringReports;
        }
      }
    } catch {
      // ignore storage parsing error
    }
  }

  private saveToStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          'nivara_store',
          JSON.stringify({
            claims: this.claims,
            batches: this.batches,
            rmas: this.rmas,
            engineeringReports: this.engineeringReports,
          })
        );
      }
    } catch {
      // ignore
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  // --- Claims Queries & Mutations ---
  getClaims(): Claim[] {
    return [...this.claims];
  }

  getClaimById(id: string): Claim | undefined {
    return this.claims.find((c) => c.id === id || c.claimNumber.toLowerCase() === id.toLowerCase());
  }

  addClaim(claim: Claim) {
    this.claims.unshift(claim);
    // Update batch defect count if matching
    const batch = this.batches.find((b) => b.batchNumber === claim.productionBatch);
    if (batch) {
      batch.reportedDefectsCount += 1;
      batch.defectRatePercentage = +(
        (batch.reportedDefectsCount / batch.totalUnitsManufactured) *
        100
      ).toFixed(2);
    }
    this.notify();
  }

  updateClaimReview(
    claimId: string,
    action: 'APPROVE' | 'OVERRIDE' | 'REQUEST_INFO' | 'ADD_NOTE',
    notes: string,
    overriddenRecommendation?: DecisionRecommendation
  ) {
    const claim = this.claims.find((c) => c.id === claimId);
    if (!claim) return;

    claim.updatedAt = new Date().toISOString();
    claim.reviewerNotes = notes;

    const operatorName = 'Sarah Jenkins (Senior Warranty Lead)';

    if (action === 'APPROVE') {
      claim.status = 'APPROVED';
      claim.timeline.push({
        id: `tl-appr-${Date.now()}`,
        timestamp: new Date().toISOString(),
        stage: 'HUMAN_REVIEW',
        actor: 'HUMAN_OPERATOR',
        actorName: operatorName,
        description: `Reviewer approved AI recommendation: ${claim.aiDecision.recommendation}. Note: ${notes}`,
      });

      // Auto-issue RMA if recommendation is repair, replace, or refund
      if (['REPAIR', 'REPLACE', 'REFUND'].includes(claim.aiDecision.recommendation)) {
        this.generateRMA(
          claim.id,
          claim.aiDecision.recommendation === 'REPAIR'
            ? 'REPAIR'
            : claim.aiDecision.recommendation === 'REPLACE'
            ? 'REPLACEMENT'
            : 'REFUND'
        );
      }
    } else if (action === 'OVERRIDE') {
      if (!notes || !notes.trim()) {
        throw new Error('Mandatory override justification / engineering rationale required.');
      }
      const targetRec = overriddenRecommendation || 'REPAIR';
      claim.status = 'OVERRIDDEN';
      claim.humanOverride = {
        originalRecommendation: claim.aiDecision.recommendation,
        overriddenRecommendation: targetRec,
        overriddenBy: operatorName,
        reason: notes.trim(),
        timestamp: new Date().toISOString(),
      };
      claim.aiDecision.recommendation = targetRec;
      claim.timeline.push({
        id: `tl-ovr-${Date.now()}`,
        timestamp: new Date().toISOString(),
        stage: 'HUMAN_REVIEW',
        actor: 'HUMAN_OPERATOR',
        actorName: operatorName,
        description: `Recommendation OVERRIDDEN to ${targetRec}. Reason: ${notes.trim()}`,
      });
    } else if (action === 'REQUEST_INFO') {
      claim.status = 'INFO_REQUESTED';
      claim.aiDecision.recommendation = 'REQUEST_MORE_INFO';
      claim.timeline.push({
        id: `tl-info-${Date.now()}`,
        timestamp: new Date().toISOString(),
        stage: 'HUMAN_REVIEW',
        actor: 'HUMAN_OPERATOR',
        actorName: operatorName,
        description: `Customer documentation requested. Note: ${notes}`,
      });
    } else if (action === 'ADD_NOTE') {
      claim.timeline.push({
        id: `tl-note-${Date.now()}`,
        timestamp: new Date().toISOString(),
        stage: 'HUMAN_REVIEW',
        actor: 'HUMAN_OPERATOR',
        actorName: operatorName,
        description: `Operator Note added: ${notes}`,
      });
    }

    this.notify();
  }

  // --- Review Queue ---
  getReviewQueue(): ReviewItem[] {
    return this.claims
      .filter((c) => c.status === 'IN_REVIEW' || c.aiDecision.requiresHumanReview)
      .map((c) => ({
        id: `rev-${c.id}`,
        claimId: c.id,
        claimNumber: c.claimNumber,
        customerName: c.customer.name,
        productModel: c.product.model,
        productionBatch: c.productionBatch,
        aiRecommendation: c.aiDecision.recommendation,
        confidence: c.aiDecision.confidence,
        reviewReasons: c.aiDecision.reviewReasons.length > 0 ? c.aiDecision.reviewReasons : ['LOW_CONFIDENCE'],
        priority: c.aiDecision.reviewReasons.includes('ACCIDENTAL_DAMAGE_SUSPECTED') || c.aiDecision.reviewReasons.includes('AI_PIPELINE_FAILURE') ? 'HIGH' : 'MEDIUM',
        createdAt: c.createdAt,
        status: c.status === 'IN_REVIEW' ? 'PENDING' : 'RESOLVED',
      }));
  }

  // --- Batches & Product Intelligence ---
  getBatches(): Batch[] {
    return [...this.batches];
  }

  getProductAlerts(): ProductAlert[] {
    return ProductIntelligenceService.computeLiveAlerts(this.claims, this.batches);
  }

  // --- RMAs ---
  getRMAs(): RMA[] {
    return [...this.rmas];
  }

  generateRMA(claimId: string, action: 'REPAIR' | 'REPLACEMENT' | 'REFUND'): RMA {
    const claim = this.claims.find((c) => c.id === claimId);
    if (!claim) throw new Error('Claim not found');

    // Check if RMA already exists
    const existing = this.rmas.find((r) => r.claimId === claimId);
    if (existing) return existing;

    const rmaNum = `RMA-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newRma: RMA = {
      id: `rma-${Date.now()}`,
      rmaNumber: rmaNum,
      claimId: claim.id,
      claimNumber: claim.claimNumber,
      customerName: claim.customer.name,
      customerAddress: claim.customer.address,
      productModel: claim.product.model,
      serialNumber: claim.serialNumber,
      action,
      authorizedBy: 'Nivara Operations Triage',
      authorizedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      shippingCarrier: 'FedEx Expedited Ground',
      trackingNumber: `7948-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
      returnCenterAddress: 'Nivara Logistics Depot 2, 400 Logistics Way, Louisville, KY 40218',
      barcodeValue: `RMA*${rmaNum}*${claim.serialNumber}`,
      specialInstructions: [
        'Secure item in original packaging or heavy-duty double-corrugated box.',
        'Affix printed return label to exterior box panel.',
        'Include printed RMA authorization slip inside box.',
      ],
    };

    this.rmas.unshift(newRma);
    claim.timeline.push({
      id: `tl-rma-${Date.now()}`,
      timestamp: new Date().toISOString(),
      stage: 'RMA_ISSUED',
      actor: 'SYSTEM',
      description: `RMA ${rmaNum} generated for return authorization (${action}). Shipping label ready.`,
    });

    this.notify();
    return newRma;
  }

  // --- Engineering Reports ---
  getEngineeringReports(): EngineeringReport[] {
    return [...this.engineeringReports];
  }

  generateEngineeringReport(alertId: string): EngineeringReport {
    const alerts = this.getProductAlerts();
    const alert = alerts.find((a) => a.id === alertId) || alerts[0];

    const reportNum = `ENG-DEFECT-2026-${Math.floor(10 + Math.random() * 90)}`;
    const newReport: EngineeringReport = {
      id: `rep-${Date.now()}`,
      reportNumber: reportNum,
      title: `Batch Defect Investigation: ${alert ? alert.productModel : 'WM-420'} ${alert ? alert.componentName : 'Drum Bearing'}`,
      productModel: alert ? alert.productModel : 'WM-420 Smart Front-Load Washer',
      targetBatch: alert ? alert.batchNumber : 'B26-04',
      faultCategory: 'MECHANICAL',
      componentName: alert ? alert.componentName : 'Drum Drive Bearing Unit',
      observedFailureRate: alert ? alert.failureRate : 8.4,
      baselineFailureRate: alert ? alert.historicalBaseline : 2.1,
      anomalyMultiplier: alert ? alert.multiplier : 4.0,
      affectedClaimsCount: alert ? alert.affectedClaimCount : 105,
      generatedAt: new Date().toISOString(),
      rootCauseAnalysis:
        `Automated RocketRide telemetry clustering flagged statistically significant deviation. ` +
        `Failure rate is ${alert ? alert.multiplier : 4.0}x historical baseline. ` +
        `Recommending immediate quarantine of unused batch stock and targeted proactive service advisory.`,
      recommendation: alert && alert.multiplier >= 3.0 ? 'TARGETED_RECALL' : 'SERVICE_BULLETIN',
      engineeringLead: 'Dr. Hans Gruber, VP Quality Engineering',
    };

    this.engineeringReports.unshift(newReport);
    this.notify();
    return newReport;
  }

  // --- Dashboard KPIs ---
  getKPIs() {
    const totalClaims = this.claims.length;
    const automatedCount = this.claims.filter((c) => c.status === 'AUTOMATED' || c.status === 'APPROVED').length;
    const automatedPercentage = totalClaims > 0 ? Math.round((automatedCount / totalClaims) * 100) : 0;
    const reviewQueueCount = this.getReviewQueue().filter((r) => r.status === 'PENDING').length;

    const breakdown = {
      repair: this.claims.filter((c) => c.aiDecision.recommendation === 'REPAIR').length,
      replace: this.claims.filter((c) => c.aiDecision.recommendation === 'REPLACE').length,
      refund: this.claims.filter((c) => c.aiDecision.recommendation === 'REFUND').length,
      deny: this.claims.filter((c) => c.aiDecision.recommendation === 'DENY').length,
      requestInfo: this.claims.filter((c) => c.aiDecision.recommendation === 'REQUEST_MORE_INFO').length,
    };

    const alerts = this.getProductAlerts();

    return {
      totalClaims,
      automatedCount,
      automatedPercentage,
      humanReviewCount: reviewQueueCount,
      breakdown,
      avgProcessingTimeSeconds: 1.84,
      estimatedAiCostUsd: +(totalClaims * 0.042).toFixed(2),
      activeAlertsCount: alerts.length,
      alerts,
    };
  }

  resetToDefaults() {
    this.claims = JSON.parse(JSON.stringify(INITIAL_CLAIMS));
    this.batches = JSON.parse(JSON.stringify(INITIAL_BATCHES));
    this.rmas = JSON.parse(JSON.stringify(INITIAL_RMAS));
    this.engineeringReports = JSON.parse(JSON.stringify(INITIAL_ENGINEERING_REPORTS));
    this.notify();
  }
}

export const claimStore = new ClaimStoreService();

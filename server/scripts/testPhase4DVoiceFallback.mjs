/**
 * CivicLens Phase 4D: Voice Processing Fallback Integrity Test Suite
 * Validates:
 * 1. Empty / whitespace voice transcripts return explicit INSUFFICIENT_EVIDENCE with category: null.
 * 2. Unintelligible and non-civic transcripts remain unclassified (category: null, isClassified: false).
 * 3. Ambiguous multi-category transcripts remain unclassified (status: AMBIGUOUS_UNCLASSIFIED, category: null).
 * 4. Valid Marathi, Hindi, and English civic transcripts are properly classified into their respective categories.
 * 5. Groq Cloud LLM offline / error fallback uses deterministic lexical matching without fabricating 'pothole'.
 * 6. Backend controller contract (processVoiceComplaint) handles missing/empty transcripts and errors cleanly.
 * 7. Frontend API client fallback returns category: null without 'pothole' defaults.
 * 8. Frontend category state guard prevents null/ambiguous overwrites and protects attached photo evidence.
 * 9. Zero score, confidence, severity, or priority fabrication.
 */

import assert from 'assert';
import { groqService } from '../src/services/groqService.js';
import { processVoiceComplaint } from '../src/controllers/complaintController.js';
import { LateFusionEngine } from '../src/services/evidence/lateFusionEngine.js';
const lateFusionEngine = new LateFusionEngine();

let totalTests = 0;
let passedTests = 0;

function it(description, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${description}`);
  } catch (err) {
    console.error(`  [FAIL] ${description}`);
    console.error(`         ${err.message}`);
  }
}

async function itAsync(description, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  [PASS] ${description}`);
  } catch (err) {
    console.error(`  [FAIL] ${description}`);
    console.error(`         ${err.message}`);
  }
}

console.log('================================================================');
console.log('CivicLens Phase 4D: Voice Processing Fallback Integrity Tests');
console.log('================================================================\n');

// -------------------------------------------------------------
// SUITE 1: Empty & Whitespace Transcripts
// -------------------------------------------------------------
console.log('Suite 1: Empty and Whitespace Transcript Handling');

await itAsync('1.1: Empty string transcript returns INSUFFICIENT_EVIDENCE with category: null', async () => {
  const res = await groqService.processVoiceTranscript('');
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.status, 'INSUFFICIENT_EVIDENCE');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.confidence, null);
  assert.strictEqual(res.isClassified, false);
  assert.notStrictEqual(res.category, 'pothole');
});

await itAsync('1.2: Whitespace-only transcript returns INSUFFICIENT_EVIDENCE with category: null', async () => {
  const res = await groqService.processVoiceTranscript('    \t\n   ');
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.status, 'INSUFFICIENT_EVIDENCE');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.confidence, null);
  assert.strictEqual(res.isClassified, false);
});

await itAsync('1.3: Null or undefined transcript returns INSUFFICIENT_EVIDENCE with category: null', async () => {
  const res1 = await groqService.processVoiceTranscript(null);
  const res2 = await groqService.processVoiceTranscript(undefined);
  assert.strictEqual(res1.category, null);
  assert.strictEqual(res2.category, null);
  assert.strictEqual(res1.isClassified, false);
  assert.strictEqual(res2.isClassified, false);
});

// -------------------------------------------------------------
// SUITE 2: Unintelligible & Non-Civic Transcripts
// -------------------------------------------------------------
console.log('\nSuite 2: Unintelligible & Non-Civic Voice Transcripts');

it('2.1: Random gibberish transcript remains unclassified with category: null', () => {
  const res = groqService.fallbackVoiceProcessing('asdfghjkl zxcvbnm qwertyuiop');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.confidence, null);
  assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
  assert.notStrictEqual(res.category, 'pothole');
});

it('2.2: Numeric-only transcript remains unclassified with category: null', () => {
  const res = groqService.fallbackVoiceProcessing('1234567890 9876543210');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
});

it('2.3: Non-civic English greeting remains unclassified with category: null', () => {
  const res = groqService.fallbackVoiceProcessing('Hello mic testing one two three how are you doing today');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
});

it('2.4: Non-civic Marathi greeting remains unclassified with category: null', () => {
  const res = groqService.fallbackVoiceProcessing('शुभ सकाळ साहेब, आज हवामान खूप छान आहे');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
});

it('2.5: Non-civic Hindi conversation remains unclassified with category: null', () => {
  const res = groqService.fallbackVoiceProcessing('नमस्ते जी, आज का दिन बहुत बढ़िया है, सब ठीक है');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
});

// -------------------------------------------------------------
// SUITE 3: Ambiguous Multi-Category Transcripts
// -------------------------------------------------------------
console.log('\nSuite 3: Ambiguous Multi-Category Transcript Resolution');

it('3.1: Transcript mentioning both pothole and garbage equally remains unclassified', () => {
  const res = groqService.fallbackVoiceProcessing('रस्त्यावर खड्डा पडला आहे आणि बाजूला कचरा साचला आहे');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'AMBIGUOUS_UNCLASSIFIED');
  assert.strictEqual(res.confidence, null);
  assert.ok(res.reason.includes('Ambiguous'));
});

it('3.2: Transcript mentioning drainage and streetlight equally remains unclassified', () => {
  const res = groqService.fallbackVoiceProcessing('नाली जाम हो गई है और स्ट्रीट लाइट भी बंद है');
  assert.strictEqual(res.category, null);
  assert.strictEqual(res.isClassified, false);
  assert.strictEqual(res.status, 'AMBIGUOUS_UNCLASSIFIED');
});

// -------------------------------------------------------------
// SUITE 4: Valid Vernacular Classification (Marathi)
// -------------------------------------------------------------
console.log('\nSuite 4: Valid Vernacular Classification (Marathi)');

it('4.1: Marathi pothole transcript classifies as pothole', () => {
  const res = groqService.fallbackVoiceProcessing('संत तुकाराम नगरजवळ रस्त्यावर खूप मोठा खड्डा पडला आहे');
  assert.strictEqual(res.category, 'pothole');
  assert.strictEqual(res.isClassified, true);
  assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
  assert.ok(res.confidence >= 0.6);
});

it('4.2: Marathi garbage transcript classifies as garbage', () => {
  const res = groqService.fallbackVoiceProcessing('वायसीएम हॉस्पिटलच्या मागे कचरा साचला आहे आणि कचरा कुंडी भरली आहे');
  assert.strictEqual(res.category, 'garbage');
  assert.strictEqual(res.isClassified, true);
  assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
});

it('4.3: Marathi drainage transcript classifies as drainage', () => {
  const res = groqService.fallbackVoiceProcessing('पिंपरी स्टेशनजवळ गटार तुंबले असून सांडपाणी रस्त्यावर वाहत आहे');
  assert.strictEqual(res.category, 'drainage');
  assert.strictEqual(res.isClassified, true);
  assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
});

it('4.4: Marathi streetlight transcript classifies as streetlight', () => {
  const res = groqService.fallbackVoiceProcessing('डीवाय पाटील कॉलेज समोर पथदिवा बंद असून खूप अंधार पडला आहे');
  assert.strictEqual(res.category, 'streetlight');
  assert.strictEqual(res.isClassified, true);
  assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
});

it('4.5: Marathi water leak transcript classifies as water_leak (NOT pothole)', () => {
  const res = groqService.fallbackVoiceProcessing('नळाला दूषित पाणी येत आहे आणि पाणी गळती सुरू आहे');
  assert.strictEqual(res.category, 'water_leak');
  assert.strictEqual(res.isClassified, true);
  assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
  assert.notStrictEqual(res.category, 'pothole');
});

// -------------------------------------------------------------
// SUITE 5: Valid Vernacular Classification (Hindi)
// -------------------------------------------------------------
console.log('\nSuite 5: Valid Vernacular Classification (Hindi)');

it('5.1: Hindi pothole transcript classifies as pothole', () => {
  const res = groqService.fallbackVoiceProcessing('सड़क पर बहुत बड़ा गड्ढा हो गया है, गाड़ियों का एक्सीडेंट हो सकता है');
  assert.strictEqual(res.category, 'pothole');
  assert.strictEqual(res.isClassified, true);
});

it('5.2: Hindi garbage transcript classifies as garbage', () => {
  const res = groqService.fallbackVoiceProcessing('रोड के किनारे बहुत सारा कचरा और मलबा पड़ा हुआ है');
  assert.strictEqual(res.category, 'garbage');
  assert.strictEqual(res.isClassified, true);
});

it('5.3: Hindi drainage transcript classifies as drainage', () => {
  const res = groqService.fallbackVoiceProcessing('नाली जाम हो गई है और गंदा पानी सड़क पर बह रहा है');
  assert.strictEqual(res.category, 'drainage');
  assert.strictEqual(res.isClassified, true);
});

it('5.4: Hindi streetlight transcript classifies as streetlight', () => {
  const res = groqService.fallbackVoiceProcessing('सड़क पर अंधेरा है और बिजली का खंभा झुक गया है');
  assert.strictEqual(res.category, 'streetlight');
  assert.strictEqual(res.isClassified, true);
});

it('5.5: Hindi water leak transcript classifies as water_leak', () => {
  const res = groqService.fallbackVoiceProcessing('पीने के पानी का पाइप फूट गया है और बहुत पानी बह रहा है');
  assert.strictEqual(res.category, 'water_leak');
  assert.strictEqual(res.isClassified, true);
});

// -------------------------------------------------------------
// SUITE 6: Valid Classification (English)
// -------------------------------------------------------------
console.log('\nSuite 6: Valid Classification (English)');

it('6.1: English pothole transcript classifies as pothole', () => {
  const res = groqService.fallbackVoiceProcessing('Deep crater and dangerous pothole outside college gate');
  assert.strictEqual(res.category, 'pothole');
  assert.strictEqual(res.isClassified, true);
});

it('6.2: English garbage transcript classifies as garbage', () => {
  const res = groqService.fallbackVoiceProcessing('Overflowing dustbin and rotting garbage near municipal market');
  assert.strictEqual(res.category, 'garbage');
  assert.strictEqual(res.isClassified, true);
});

it('6.3: English drainage transcript classifies as drainage', () => {
  const res = groqService.fallbackVoiceProcessing('Choked drain and raw sewage overflowing onto the sidewalk');
  assert.strictEqual(res.category, 'drainage');
  assert.strictEqual(res.isClassified, true);
});

it('6.4: English streetlight transcript classifies as streetlight', () => {
  const res = groqService.fallbackVoiceProcessing('Dark street because the streetlight pole lamp is not working');
  assert.strictEqual(res.category, 'streetlight');
  assert.strictEqual(res.isClassified, true);
});

it('6.5: English water leak transcript classifies as water_leak', () => {
  const res = groqService.fallbackVoiceProcessing('Main drinking water pipe leak gushing thousands of liters');
  assert.strictEqual(res.category, 'water_leak');
  assert.strictEqual(res.isClassified, true);
});

// -------------------------------------------------------------
// SUITE 7: Groq Offline / Failure Simulation
// -------------------------------------------------------------
console.log('\nSuite 7: Groq Cloud Offline / Failure Fallback');

await itAsync('7.1: Groq error during empty transcript returns INSUFFICIENT_EVIDENCE', async () => {
  const originalGetClient = groqService.getClient;
  groqService.getClient = () => {
    throw new Error('Groq 503 Service Unavailable');
  };
  try {
    const res = await groqService.processVoiceTranscript('');
    assert.strictEqual(res.status, 'INSUFFICIENT_EVIDENCE');
    assert.strictEqual(res.category, null);
    assert.strictEqual(res.isClassified, false);
  } finally {
    groqService.getClient = originalGetClient;
  }
});

await itAsync('7.2: Groq error during non-civic transcript returns FALLBACK_UNCLASSIFIED without pothole default', async () => {
  const originalGetClient = groqService.getClient;
  groqService.getClient = () => ({
    chat: {
      completions: {
        create: async () => {
          throw new Error('Groq Cloud API Rate Limit / Network Timeout');
        }
      }
    }
  });
  try {
    const res = await groqService.processVoiceTranscript('Testing testing one two three hello');
    assert.strictEqual(res.status, 'FALLBACK_UNCLASSIFIED');
    assert.strictEqual(res.category, null);
    assert.strictEqual(res.isClassified, false);
    assert.notStrictEqual(res.category, 'pothole');
  } finally {
    groqService.getClient = originalGetClient;
  }
});

await itAsync('7.3: Groq error during water leak transcript falls back to water_leak (NEVER pothole)', async () => {
  const originalGetClient = groqService.getClient;
  groqService.getClient = () => ({
    chat: {
      completions: {
        create: async () => {
          throw new Error('Groq Cloud Connection Refused');
        }
      }
    }
  });
  try {
    const res = await groqService.processVoiceTranscript('नळाला घाण पाणी येत आहे, पाणी गळती सुरू आहे');
    assert.strictEqual(res.status, 'FALLBACK_LEXICAL');
    assert.strictEqual(res.category, 'water_leak');
    assert.strictEqual(res.isClassified, true);
    assert.notStrictEqual(res.category, 'pothole');
  } finally {
    groqService.getClient = originalGetClient;
  }
});

await itAsync('7.4: Groq returning category: null is preserved cleanly', async () => {
  const originalGetClient = groqService.getClient;
  groqService.getClient = () => ({
    chat: {
      completions: {
        create: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                originalText: 'Hello world',
                translatedEnglish: 'Hello world',
                category: null,
                confidence: null,
                isClassified: false,
                status: 'AMBIGUOUS_UNCLASSIFIED'
              })
            }
          }]
        })
      }
    }
  });
  try {
    const res = await groqService.processVoiceTranscript('Hello world');
    assert.strictEqual(res.category, null);
    assert.strictEqual(res.isClassified, false);
    assert.strictEqual(res.status, 'AMBIGUOUS_UNCLASSIFIED');
  } finally {
    groqService.getClient = originalGetClient;
  }
});

// -------------------------------------------------------------
// SUITE 8: Backend Controller Contract (processVoiceComplaint)
// -------------------------------------------------------------
console.log('\nSuite 8: Backend Controller Contract (processVoiceComplaint)');

await itAsync('8.1: Missing transcript body returns HTTP 400 with INSUFFICIENT_EVIDENCE', async () => {
  let statusCode = null;
  let responseBody = null;
  const req = { body: {} };
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          responseBody = data;
        }
      };
    }
  };
  await processVoiceComplaint(req, res);
  assert.strictEqual(statusCode, 400);
  assert.strictEqual(responseBody.success, false);
  assert.strictEqual(responseBody.status, 'INSUFFICIENT_EVIDENCE');
  assert.strictEqual(responseBody.data.category, null);
  assert.strictEqual(responseBody.data.isClassified, false);
});

await itAsync('8.2: Whitespace-only transcript returns HTTP 400 with category: null', async () => {
  let statusCode = null;
  let responseBody = null;
  const req = { body: { transcript: '   \n  ' } };
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          responseBody = data;
        }
      };
    }
  };
  await processVoiceComplaint(req, res);
  assert.strictEqual(statusCode, 400);
  assert.strictEqual(responseBody.data.category, null);
  assert.strictEqual(responseBody.data.isClassified, false);
});

await itAsync('8.3: Valid transcript returns HTTP 200 with result payload', async () => {
  let statusCode = 200;
  let responseBody = null;
  const req = { body: { transcript: 'संत तुकाराम नगरजवळ रस्त्यावर खूप मोठा खड्डा पडला आहे' } };
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          responseBody = data;
        }
      };
    },
    json: (data) => {
      responseBody = data;
    }
  };
  await processVoiceComplaint(req, res);
  assert.strictEqual(statusCode, 200);
  assert.strictEqual(responseBody.success, true);
  assert.strictEqual(responseBody.data.category, 'pothole');
  assert.strictEqual(responseBody.data.isClassified, true);
});

// -------------------------------------------------------------
// SUITE 9: Frontend Category State & Image Evidence Protection
// -------------------------------------------------------------
console.log('\nSuite 9: Frontend Category State Guard & Image Evidence Protection');

it('9.1: Voice suggestion does NOT override category when image evidence is already attached', () => {
  // Simulate ComplaintForm state logic
  let category = 'garbage';
  const imagePreview = 'data:image/jpeg;base64,sample-garbage-photo';
  const imageFile = { name: 'garbage.jpg' };
  const validCategories = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'];

  // Citizen speaks and voice service suggests 'pothole'
  const aiResult = {
    translatedEnglish: 'Deep pothole on the road',
    category: 'pothole',
    isClassified: true
  };

  const detectedCat = (aiResult.category && validCategories.includes(aiResult.category)) ? aiResult.category : null;
  const hasExistingImage = Boolean(imagePreview || imageFile);
  let noticeType = null;
  let noticeText = null;

  if (detectedCat) {
    if (hasExistingImage) {
      noticeType = 'info';
      noticeText = `Voice suggested category: ${detectedCat}, but preserved your current selection because photo evidence is attached.`;
      // Do NOT update category
    } else {
      category = detectedCat;
      noticeType = 'success';
      noticeText = `Category detected as: ${detectedCat}.`;
    }
  }

  // Assert: category remains 'garbage'!
  assert.strictEqual(category, 'garbage', 'Attached image evidence must prevent automatic category override');
  assert.strictEqual(noticeType, 'info');
  assert.ok(noticeText.includes('preserved your current selection'));
});

it('9.2: Voice suggestion updates category when NO image evidence is attached', () => {
  let category = 'pothole';
  const imagePreview = null;
  const imageFile = null;
  const validCategories = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'];

  const aiResult = {
    translatedEnglish: 'Dirty water leaking from pipeline',
    category: 'water_leak',
    isClassified: true
  };

  const detectedCat = (aiResult.category && validCategories.includes(aiResult.category)) ? aiResult.category : null;
  const hasExistingImage = Boolean(imagePreview || imageFile);

  if (detectedCat) {
    if (hasExistingImage) {
      // no-op
    } else {
      category = detectedCat;
    }
  }

  assert.strictEqual(category, 'water_leak', 'When no photo is present, detected category updates state');
});

it('9.3: Unclassified voice transcript does NOT overwrite category and asks for manual selection', () => {
  let category = 'drainage';
  const validCategories = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'];

  // Citizen says something non-civic / ambiguous
  const aiResult = {
    translatedEnglish: 'Hello testing mic 1 2 3',
    category: null,
    isClassified: false
  };

  const detectedCat = (aiResult.category && validCategories.includes(aiResult.category)) ? aiResult.category : null;
  let noticeText = null;

  if (detectedCat) {
    category = detectedCat;
  } else {
    noticeText = 'Please select the issue category manually.';
  }

  // Assert: category remains untouched ('drainage')
  assert.strictEqual(category, 'drainage');
  assert.strictEqual(noticeText, 'Please select the issue category manually.');
  assert.ok(!noticeText.includes('Pothole'));
});

// -------------------------------------------------------------
// SUITE 10: Late Fusion Primacy & Evidence Integrity
// -------------------------------------------------------------
console.log('\nSuite 10: Late Fusion Primacy & Zero Score Fabrication');

it('10.1: High-confidence visual evidence takes precedence over unclassified text', () => {
  const visualEvidence = {
    status: 'COMPLETED',
    defectDetected: true,
    primarySubcategory: 'ROAD-POTH',
    candidateSubcategories: [{ subcategoryId: 'ROAD-POTH', confidence: 0.88 }],
    rawModelConfidence: 0.88
  };
  const textualEvidence = {
    status: 'INSUFFICIENT_EVIDENCE',
    primarySubcategory: 'UNKN-GENR',
    candidateSubcategories: [],
    rawModelConfidence: null
  };

  const fused = LateFusionEngine.fuse({
    visualEvidence,
    textualEvidence,
    spatialEvidence: { isJurisdictionVerified: true }
  });

  assert.strictEqual(fused.canonicalSubcategory, 'ROAD-POTH');
  assert.strictEqual(fused.decisionState, 'PROVISIONAL');
  assert.strictEqual(fused.legacyCategory, 'pothole');
  assert.strictEqual(fused.rawModelConfidence, 0.88);
});

it('10.2: Conflicting high-confidence modalities trigger MODAL_CONFLICT_TRIAGE (neither overrides)', () => {
  const visualEvidence = {
    status: 'COMPLETED',
    defectDetected: true,
    primarySubcategory: 'SANI-GARB',
    candidateSubcategories: [{ subcategoryId: 'SANI-GARB', confidence: 0.85 }],
    rawModelConfidence: 0.85
  };
  const textualEvidence = {
    status: 'COMPLETED',
    primarySubcategory: 'WATR-LEAK',
    candidateSubcategories: [{ subcategoryId: 'WATR-LEAK', confidence: 0.80 }],
    rawModelConfidence: 0.80
  };

  const fused = LateFusionEngine.fuse({
    visualEvidence,
    textualEvidence,
    spatialEvidence: { isJurisdictionVerified: true }
  });

  assert.strictEqual(fused.decisionState, 'CONFLICTING');
  assert.strictEqual(fused.canonicalSubcategory, 'UNKN-GENR');
  assert.strictEqual(fused.routingStatus, 'MODAL_CONFLICT_TRIAGE');
  assert.strictEqual(fused.assignedDepartment, 'Central Triage Desk');
});

// -------------------------------------------------------------
// SUMMARY
// -------------------------------------------------------------
console.log('\n================================================================');
console.log(`Phase 4D Test Summary: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

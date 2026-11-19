/**
 * CivicLens Phase 5B: Targeted AI Reliability Improvement Test Suite
 * Validates dynamic environment key resolution, Groq NLP model selection (openai/gpt-oss-120b),
 * multilingual inflected Marathi/Hindi/English classification, and offline lexical fallback.
 */

import assert from 'assert';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { textExtractor, TextExtractor } from '../src/services/evidence/textExtractor.js';
import { visualExtractor, VisualExtractor } from '../src/services/evidence/visualExtractor.js';
import { multimodalPipeline } from '../src/services/evidence/multimodalPipeline.js';
import { LateFusionEngine } from '../src/services/evidence/lateFusionEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

console.log('================================================================');
console.log('CivicLens Phase 5B: Targeted AI Reliability Improvement Tests');
console.log('================================================================\n');

let totalAssertions = 0;
function pass(msg) {
  totalAssertions++;
  console.log(`  [PASS] ${msg}`);
}

async function run() {
  // -------------------------------------------------------------
  // SUITE 1: Dynamic API Key Resolution (ESM Import Order Defense)
  // -------------------------------------------------------------
  console.log('Suite 1: Dynamic API Key Resolution');
  {
    const freshVisual = new VisualExtractor();
    const clientBefore = freshVisual.getClient();
    assert(clientBefore !== null, '1.1: VisualExtractor.getClient() must resolve key dynamically');
    pass('1.1: VisualExtractor resolves Groq API key dynamically without constructor caching');

    const freshText = new TextExtractor();
    const textClient = freshText.getClient();
    assert(textClient !== null, '1.2: TextExtractor.getClient() must resolve key dynamically');
    pass('1.2: TextExtractor resolves Groq API key dynamically without constructor caching');

    // Simulate key cleared
    const savedKey = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = '';
    const visualNoKey = new VisualExtractor();
    assert.strictEqual(visualNoKey.getClient(), null, '1.3: Returns null when key is empty');
    pass('1.3: VisualExtractor gracefully returns null when no key is configured');
    process.env.GROQ_API_KEY = savedKey;
  }

  // -------------------------------------------------------------
  // SUITE 2: Offline Vernacular Lexical Inflection Matching (Marathi)
  // -------------------------------------------------------------
  console.log('\nSuite 2: Offline Vernacular Lexical Inflection Matching (Marathi)');
  {
    // Disable cloud client temporarily to test deterministic lexical engine
    const savedKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    textExtractor.client = null;

    try {
      // 2.1 Garbage inflected forms (कचऱ्याचे, कचऱ्यात, कचऱ्याचा)
      const resGarbage1 = textExtractor.matchLexicalKeywords('रस्त्यावर कचऱ्याचे ढीग साचले आहेत');
      assert(resGarbage1.candidates.some(c => c.subcategoryId === 'SANI-GARB'), '2.1: कचऱ्याचे must match SANI-GARB');
      pass('2.1: Oblique Marathi inflection "कचऱ्याचे" correctly matches SANI-GARB');

      const resGarbage2 = textExtractor.matchLexicalKeywords('कचराकुंडी भरून वाहते आहे');
      assert(resGarbage2.candidates.some(c => c.subcategoryId === 'SANI-GARB'), '2.2: कचराकुंडी must match SANI-GARB');
      pass('2.2: Compound Marathi noun "कचराकुंडी" matches SANI-GARB');

      // 2.3 Water leak inflections (पाईपलाईन फुटली)
      const resWater = textExtractor.matchLexicalKeywords('पिण्याच्या पाण्याची पाईपलाईन फुटली आहे');
      assert(resWater.candidates.some(c => c.subcategoryId === 'WATR-LEAK'), '2.3: पाईपलाईन फुटली must match WATR-LEAK');
      pass('2.3: Feminine inflection "पाईपलाईन फुटली" matches WATR-LEAK');

      // 2.4 Streetlight inflected plurals (पथदिवे बंद, लाईट्स बंद)
      const resLight = textExtractor.matchLexicalKeywords('रस्त्यावरील सर्व पथदिवे बंद आहेत');
      assert(resLight.candidates.some(c => c.subcategoryId === 'ELEC-DARK'), '2.4: पथदिवे बंद must match ELEC-DARK');
      pass('2.4: Plural Marathi form "पथदिवे बंद" matches ELEC-DARK');

      // 2.5 Pothole inflection (खड्ड्यात)
      const resPothole = textExtractor.matchLexicalKeywords('गाडी मोठ्या खड्ड्यात आदळली');
      assert(resPothole.candidates.some(c => c.subcategoryId === 'ROAD-POTH'), '2.5: खड्ड्यात must match ROAD-POTH');
      pass('2.5: Locative inflection "खड्ड्यात" matches ROAD-POTH');
    } finally {
      process.env.GROQ_API_KEY = savedKey;
      textExtractor.client = null;
    }
  }

  // -------------------------------------------------------------
  // SUITE 3: Offline English Plural & Phrase Variants
  // -------------------------------------------------------------
  console.log('\nSuite 3: Offline English Plural & Phrase Variants');
  {
    const savedKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    textExtractor.client = null;

    try {
      // 3.1 Plural street lights
      const resLights = textExtractor.matchLexicalKeywords('Street lights are completely off on this stretch');
      assert(resLights.candidates.some(c => c.subcategoryId === 'ELEC-DARK'), '3.1: "Street lights" must match ELEC-DARK');
      pass('3.1: English plural "Street lights" matches ELEC-DARK');

      // 3.2 Water leak phrase variant
      const resWater = textExtractor.matchLexicalKeywords('Severe drinking water leak under footpath');
      assert(resWater.candidates.some(c => c.subcategoryId === 'WATR-LEAK'), '3.2: "water leak" must match WATR-LEAK');
      pass('3.2: English phrase "water leak" matches WATR-LEAK');

      // 3.3 Drainage clogged
      const resDrain = textExtractor.matchLexicalKeywords('Gutter drain blocked near corner');
      assert(resDrain.candidates.some(c => c.subcategoryId === 'DRAIN-BLCK'), '3.3: "drain blocked" must match DRAIN-BLCK');
      pass('3.3: English phrase "drain blocked" matches DRAIN-BLCK');
    } finally {
      process.env.GROQ_API_KEY = savedKey;
      textExtractor.client = null;
    }
  }

  // -------------------------------------------------------------
  // SUITE 4: Offline Vernacular Hindi Lexical Matching
  // -------------------------------------------------------------
  console.log('\nSuite 4: Offline Vernacular Hindi Lexical Matching');
  {
    const savedKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    textExtractor.client = null;

    try {
      // 4.1 Hindi water leak
      const resHindiWater = textExtractor.matchLexicalKeywords('पानी की पाइपलाइन फूट गई है');
      assert(resHindiWater.candidates.some(c => c.subcategoryId === 'WATR-LEAK'), '4.1: पाइपलाइन फूट matches WATR-LEAK');
      pass('4.1: Hindi phrase "पाइपलाइन फूट" matches WATR-LEAK');

      // 4.2 Hindi garbage bin
      const resHindiGarb = textExtractor.matchLexicalKeywords('कूडादान ओवरफ्लो हो रहा है');
      assert(resHindiGarb.candidates.some(c => c.subcategoryId === 'SANI-GARB'), '4.2: कूडादान matches SANI-GARB');
      pass('4.2: Hindi word "कूडादान" matches SANI-GARB');
    } finally {
      process.env.GROQ_API_KEY = savedKey;
      textExtractor.client = null;
    }
  }

  // -------------------------------------------------------------
  // SUITE 5: Cloud NLP End-to-End Extraction (openai/gpt-oss-120b)
  // -------------------------------------------------------------
  console.log('\nSuite 5: Cloud NLP End-to-End Extraction');
  {
    // Test that Cloud NLP executes without 404 and accurately classifies
    const extractResult = await textExtractor.extract('Road is completely dark because street lights are not functioning');
    assert.strictEqual(extractResult.status, 'COMPLETED', '5.1: Status must be COMPLETED');
    assert.strictEqual(extractResult.primarySubcategory, 'ELEC-DARK', '5.2: Subcategory must be ELEC-DARK');
    assert(extractResult.civicDefectMentioned === true, '5.3: Civic defect mentioned must be true');
    pass('5.1: Streetlight outage successfully extracted as ELEC-DARK');

    // Test Marathi pipeline
    const mrResult = await textExtractor.extract('कचऱ्याचे ढीग साचले आहेत खूप घाण वास येत आहे');
    assert.strictEqual(mrResult.status, 'COMPLETED', '5.4: Marathi extraction succeeds');
    assert.strictEqual(mrResult.primarySubcategory, 'SANI-GARB', '5.5: Subcategory must be SANI-GARB');
    pass('5.2: Inflected Marathi garbage complaint extracted as SANI-GARB');

    // Test Water leak pipeline
    const waterResult = await textExtractor.extract('मुख्य रस्त्यावरील पिण्याच्या पाण्याची पाईपलाईन फुटली आहे');
    assert.strictEqual(waterResult.status, 'COMPLETED', '5.6: Water leak extraction succeeds');
    assert.strictEqual(waterResult.primarySubcategory, 'WATR-LEAK', '5.7: Subcategory must be WATR-LEAK');
    pass('5.3: Inflected Marathi water pipeline leak extracted as WATR-LEAK');

    // Test Non-civic rejection
    const nonCivic = await textExtractor.extract('Happy birthday to my dearest friend have a great party');
    assert.strictEqual(nonCivic.civicDefectMentioned, false, '5.8: Non-civic defect must be false');
    assert.strictEqual(nonCivic.primarySubcategory, 'UNKN-GENR', '5.9: Non-civic must be UNKN-GENR');
    pass('5.4: Non-civic greeting accurately rejected as UNKN-GENR with civicDefectMentioned: false');
  }

  // -------------------------------------------------------------
  // SUITE 6: Multimodal Late Fusion Decision State Preservation
  // -------------------------------------------------------------
  console.log('\nSuite 6: Multimodal Late Fusion Decision State Preservation');
  {
    // 6.1 Text-only civic report evaluates to PROVISIONAL
    const pipeResult = await multimodalPipeline.process({
      description: 'सड़क पर गहरा गड्ढा है'
    });
    assert.strictEqual(pipeResult.classification.decisionState, 'PROVISIONAL', '6.1: Single text must be PROVISIONAL');
    assert.strictEqual(pipeResult.classification.canonicalSubcategory, 'ROAD-POTH', '6.2: Must be ROAD-POTH');
    assert.strictEqual(pipeResult.legacyAdaptation.category, 'pothole', '6.3: Legacy category is pothole');
    pass('6.1: Single-modality text correctly evaluated as PROVISIONAL without auto-dispatch');

    // 6.2 Concordant multimodal report evaluates to CONFIRMED
    const mockEvidence = {
      visualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        defectDetected: true,
        rawModelConfidence: 0.92,
        candidateSubcategories: [{ subcategoryId: 'ROAD-POTH', confidence: 0.92 }]
      },
      textualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        civicDefectMentioned: true,
        rawModelConfidence: 0.88,
        candidateSubcategories: [{ subcategoryId: 'ROAD-POTH', confidence: 0.88 }]
      },
      spatialEvidence: { isJurisdictionVerified: true }
    };
    const fusedConcordant = LateFusionEngine.fuse(mockEvidence);
    assert.strictEqual(fusedConcordant.decisionState, 'CONFIRMED', '6.4: Concordant must be CONFIRMED');
    assert.strictEqual(fusedConcordant.canonicalSubcategory, 'ROAD-POTH', '6.5: Subcat is ROAD-POTH');
    pass('6.2: Concordant visual and text evidence evaluates to CONFIRMED');

    // 6.3 Cross-category contradiction evaluates to CONFLICTING
    const mockConflict = {
      visualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'SANI-GARB',
        defectDetected: true,
        rawModelConfidence: 0.90
      },
      textualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'WATR-LEAK',
        civicDefectMentioned: true,
        rawModelConfidence: 0.85
      },
      spatialEvidence: { isJurisdictionVerified: true }
    };
    const fusedConflict = LateFusionEngine.fuse(mockConflict);
    assert.strictEqual(fusedConflict.decisionState, 'CONFLICTING', '6.6: Discrepancy must be CONFLICTING');
    assert.strictEqual(fusedConflict.canonicalSubcategory, 'UNKN-GENR', '6.7: Conflict subcat must be UNKN-GENR');
    pass('6.3: Modal discrepancy evaluates to CONFLICTING with canonicalSubcategory: UNKN-GENR');
  }

  // -------------------------------------------------------------
  // SUITE 7: Safety & Zero Fabrication Invariants
  // -------------------------------------------------------------
  console.log('\nSuite 7: Safety & Zero Fabrication Invariants');
  {
    const mockSafetyEvidence = {
      visualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        secondarySubcategories: ['ELEC-WIRE'],
        defectDetected: true,
        rawModelConfidence: 0.80
      },
      textualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        civicDefectMentioned: true,
        rawModelConfidence: 0.80
      },
      spatialEvidence: { isJurisdictionVerified: true }
    };
    const fusedSafety = LateFusionEngine.fuse(mockSafetyEvidence);
    assert.strictEqual(fusedSafety.canonicalSubcategory, 'ELEC-WIRE', '7.1: ELEC-WIRE must be elevated');
    assert.strictEqual(fusedSafety.hazardDetected, true, '7.2: Hazard must be detected');
    pass('7.1: Life-safety hazard ELEC-WIRE elevated over non-hazardous primary defect');

    assert.strictEqual(fusedSafety.calibratedProbability, null, '7.3: Calibrated probability must remain strictly null');
    pass('7.2: Calibrated probability remains strictly null (Zero calibration fabrication)');
  }

  console.log('\n================================================================');
  console.log(`Phase 5B Test Summary: ${totalAssertions} / ${totalAssertions} assertions passed (100%)`);
  console.log('================================================================');
}

run().catch(err => {
  console.error('\n[FATAL TEST ERROR]', err);
  process.exit(1);
});

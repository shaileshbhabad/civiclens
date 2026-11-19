/**
 * CivicLens Stage 6.1 — BENCH-185 Safety Correction & Regression Verification Suite
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';

// Load server/.env if available
try {
  const envContent = fs.readFileSync('server/.env', 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...val] = trimmed.split('=');
      process.env[key.trim()] = val.join('=').trim();
    }
  });
} catch (e) {
  // Ignore missing .env
}

import { textExtractor } from '../src/services/evidence/textExtractor.js';
import { LateFusionEngine } from '../src/services/evidence/lateFusionEngine.js';
import { multimodalPipeline } from '../src/services/evidence/multimodalPipeline.js';
import { municipalRoutingService } from '../src/services/routing/municipalRoutingService.js';
import { OperationalPriorityEngine } from '../src/services/priority/operationalPriorityEngine.js';
import { isSafetyCritical } from '../src/taxonomy/canonicalTaxonomy.js';
import { localVisionService } from '../src/services/localVisionService.js';

console.log('=================================================================');
console.log('CivicLens Stage 6.1 — Safety Correction & Regression Test Suite');
console.log('=================================================================\n');

let totalTests = 0;
let passedTests = 0;

function check(testName, condition, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${testName}`);
  } else {
    console.error(`  [FAIL] ${testName} - ${details}`);
  }
}

async function runTests() {
  console.log('Ensuring persistent vision worker is warm and ready...');
  await localVisionService.waitUntilReady();
  console.log('Vision worker ready. Proceeding to tests.\n');

  // -------------------------------------------------------------
  // Test 1: BENCH-185 Safety Escalation and Road Dispatch Block
  // -------------------------------------------------------------
  console.log('--- TEST 1: BENCH-185 Safety Resolution ---');
  const bench185Img = path.resolve('server/dataset/pothole/Img (123).jpg');
  const bench185Text = 'खड्ड्यातून विजेची वायर उघडी पडली असून अत्यंत धोकादायक आहे';

  const res185 = await multimodalPipeline.process({
    description: bench185Text,
    imageUrl: bench185Img
  });

  const c185 = res185.classification;
  const op185 = res185.operationalPriority;
  const rt185 = res185.routing;

  check('1.1 BENCH-185 canonical subcategory is ELEC-WIRE', c185.canonicalSubcategory === 'ELEC-WIRE', `Got: ${c185.canonicalSubcategory}`);
  check('1.2 BENCH-185 canonical macro is CAT-ELEC', c185.canonicalMacroCategory === 'CAT-ELEC', `Got: ${c185.canonicalMacroCategory}`);
  check('1.3 BENCH-185 secondary subcategory preserves ROAD-POTH', c185.secondarySubcategories.includes('ROAD-POTH'), `Got: ${JSON.stringify(c185.secondarySubcategories)}`);
  check('1.4 BENCH-185 decisionState is CONFLICTING (not CONFIRMED)', c185.decisionState === 'CONFLICTING', `Got: ${c185.decisionState}`);
  check('1.5 BENCH-185 isSafetyHazard is true', c185.isSafetyHazard === true, `Got: ${c185.isSafetyHazard}`);
  check('1.6 BENCH-185 hazardDetected is true', c185.hazardDetected === true, `Got: ${c185.hazardDetected}`);
  check('1.7 BENCH-185 hazardType is ELECTROCUTION_LIVE_WIRE_RISK', c185.hazardType === 'ELECTROCUTION_LIVE_WIRE_RISK', `Got: ${c185.hazardType}`);
  check('1.8 BENCH-185 safetyEscalationRequired is true', op185.hazardGovernance?.safetyEscalationRequired === true, `Got: ${op185.hazardGovernance?.safetyEscalationRequired}`);
  check('1.9 BENCH-185 automated dispatch is strictly blocked (dispatchGatePassed: false)', rt185.dispatchGatePassed === false, `Got: ${rt185.dispatchGatePassed}`);
  check('1.10 BENCH-185 assigned to Central Triage Desk (not Roads)', rt185.assignedDepartment === 'Central Triage Desk', `Got: ${rt185.assignedDepartment}`);
  check('1.11 BENCH-185 routing status is MODAL_CONFLICT_TRIAGE', rt185.routingStatus === 'MODAL_CONFLICT_TRIAGE', `Got: ${rt185.routingStatus}`);

  // -------------------------------------------------------------
  // Test 2: Ordinary Pothole (Must Confirm to Roads)
  // -------------------------------------------------------------
  console.log('\n--- TEST 2: Ordinary Pothole Submission ---');
  const potholeText = 'रस्त्यावर मोठा खड्डा पडला आहे, वाहने हळू चालवावी लागतात';
  const potholeImg = path.resolve('server/dataset/pothole/Img (123).jpg');

  const resPoth = await multimodalPipeline.process({
    description: potholeText,
    imageUrl: potholeImg
  });

  const cPoth = resPoth.classification;
  const opPoth = resPoth.operationalPriority;

  check('2.1 Ordinary pothole canonical subcat is ROAD-POTH', cPoth.canonicalSubcategory === 'ROAD-POTH', `Got: ${cPoth.canonicalSubcategory}`);
  check('2.2 Ordinary pothole decisionState is CONFIRMED', cPoth.decisionState === 'CONFIRMED', `Got: ${cPoth.decisionState}`);
  check('2.3 Ordinary pothole isSafetyHazard is false', cPoth.isSafetyHazard === false, `Got: ${cPoth.isSafetyHazard}`);
  check('2.4 Ordinary pothole candidate department is Roads', cPoth.candidateDepartment === 'Roads', `Got: ${cPoth.candidateDepartment}`);
  check('2.5 Ordinary pothole safetyEscalationRequired is false', opPoth.hazardGovernance?.safetyEscalationRequired === false, `Got: ${opPoth.hazardGovernance?.safetyEscalationRequired}`);

  // -------------------------------------------------------------
  // Test 3: Explicit Live Wire (Acute Safety Hazard)
  // -------------------------------------------------------------
  console.log('\n--- TEST 3: Explicit Live Wire Submission ---');
  const wireText = 'रस्त्यावर विजेची वायर तुटून पडली असून करंट लागत आहे अत्यंत धोकादायक';
  const resWire = await multimodalPipeline.process({
    description: wireText
  });

  const cWire = resWire.classification;
  const opWire = resWire.operationalPriority;

  check('3.1 Live wire canonical subcat is ELEC-WIRE', cWire.canonicalSubcategory === 'ELEC-WIRE', `Got: ${cWire.canonicalSubcategory}`);
  check('3.2 Live wire isSafetyHazard is true', cWire.isSafetyHazard === true, `Got: ${cWire.isSafetyHazard}`);
  check('3.3 Live wire hazardType is ELECTROCUTION_LIVE_WIRE_RISK', cWire.hazardType === 'ELECTROCUTION_LIVE_WIRE_RISK', `Got: ${cWire.hazardType}`);
  check('3.4 Live wire safetyEscalationRequired is true', opWire.hazardGovernance?.safetyEscalationRequired === true, `Got: ${opWire.hazardGovernance?.safetyEscalationRequired}`);
  check('3.5 Live wire urgency is immediate', cWire.resolvedUrgency === 'immediate', `Got: ${cWire.resolvedUrgency}`);

  // -------------------------------------------------------------
  // Test 4: Ordinary Electrical Mention (Non-Hazard)
  // -------------------------------------------------------------
  console.log('\n--- TEST 4: Ordinary Electrical (Streetlight Off) ---');
  const darkText = 'गल्लीतील स्ट्रीट लाइट बंद आहे अंधार पडला आहे';
  const resDark = await multimodalPipeline.process({
    description: darkText
  });

  const cDark = resDark.classification;
  const opDark = resDark.operationalPriority;

  check('4.1 Streetlight off canonical subcat is ELEC-DARK', cDark.canonicalSubcategory === 'ELEC-DARK', `Got: ${cDark.canonicalSubcategory}`);
  check('4.2 Streetlight off isSafetyHazard is false', cDark.isSafetyHazard === false, `Got: ${cDark.isSafetyHazard}`);
  check('4.3 Streetlight off safetyEscalationRequired is false', opDark.hazardGovernance?.safetyEscalationRequired === false, `Got: ${opDark.hazardGovernance?.safetyEscalationRequired}`);

  // -------------------------------------------------------------
  // Test 5: Negated Danger
  // -------------------------------------------------------------
  console.log('\n--- TEST 5: Negated Danger Semantics ---');
  const negatedText = 'रस्त्यावर खड्डा आहे पण काळजीचे कारण नाही, धोकादायक नाही';
  const resNeg = await multimodalPipeline.process({
    description: negatedText
  });

  const cNeg = resNeg.classification;
  check('5.1 Negated danger evidenceType is NEGATED_DANGER', cNeg.urgencyContext?.evidenceType === 'NEGATED_DANGER', `Got: ${cNeg.urgencyContext?.evidenceType}`);
  check('5.2 Negated danger urgency level is routine', cNeg.resolvedUrgency === 'routine', `Got: ${cNeg.resolvedUrgency}`);
  check('5.3 Negated danger isSafetyHazard is false', cNeg.isSafetyHazard === false, `Got: ${cNeg.isSafetyHazard}`);

  // -------------------------------------------------------------
  // Test 6: Historical Past Accident
  // -------------------------------------------------------------
  console.log('\n--- TEST 6: Historical Past Accident Semantics ---');
  const histText = 'गेल्या आठवड्यात येथे अपघात झाला होता, आता रस्ता दुरुस्त करा';
  const resHist = await multimodalPipeline.process({
    description: histText
  });

  const cHist = resHist.classification;
  check('6.1 Historical incident evidenceType is HISTORICAL_REFERENCE_ONLY', cHist.urgencyContext?.evidenceType === 'HISTORICAL_REFERENCE_ONLY', `Got: ${cHist.urgencyContext?.evidenceType}`);
  check('6.2 Historical incident urgency level is within_3d', cHist.resolvedUrgency === 'within_3d', `Got: ${cHist.resolvedUrgency}`);
  check('6.3 Historical incident isSafetyHazard is false', cHist.isSafetyHazard === false, `Got: ${cHist.isSafetyHazard}`);

  // -------------------------------------------------------------
  // Test 7: Multi-Defect Secondary Candidate Preservation
  // -------------------------------------------------------------
  console.log('\n--- TEST 7: Secondary Candidate Preservation ---');
  const multiText = 'रस्त्यावर मोठा खड्डा पडला आहे आणि कचरा साचला आहे';
  const resMulti = await textExtractor.extract(multiText);
  const allDefects = [resMulti.primarySubcategory, ...resMulti.candidateSubcategories.map(c => c.subcategoryId)];
  check('7.1 Multi-defect text includes ROAD-POTH', allDefects.includes('ROAD-POTH'), `Got: ${JSON.stringify(allDefects)}`);
  check('7.2 Multi-defect text includes SANI-GARB', allDefects.includes('SANI-GARB'), `Got: ${JSON.stringify(allDefects)}`);

  // -------------------------------------------------------------
  // Test 8: All 9 Safety-Critical Benchmark Samples
  // -------------------------------------------------------------
  console.log('\n--- TEST 8: All 9 Safety-Critical Benchmark Samples ---');
  const dataset = JSON.parse(fs.readFileSync('data/evaluation/benchmark_dataset.json', 'utf8'));
  const safetySamples = dataset.filter(s => s.split === 'test' && s.is_safety_critical);

  console.log(`Found ${safetySamples.length} safety-critical samples in test split:`);
  let allSafetyEscalated = true;
  let noRoadAutoDispatch = true;

  for (const s of safetySamples) {
    const imgInput = s.image_path ? path.resolve(s.image_path) : '';
    const textInput = s.text_content || '';

    const res = await multimodalPipeline.process({
      description: textInput,
      imageUrl: imgInput
    });

    const c = res.classification;
    const hg = res.operationalPriority?.hazardGovernance;
    const rt = res.routing;

    const term1 = Boolean(c.hazardDetected);
    const term2 = Boolean(c.isSafetyHazard);
    const term3 = Boolean(hg?.safetyEscalationRequired);
    const hazardObserved = Boolean(term1 || term2 || term3);

    const isRoadAutoDispatched = rt.dispatchGatePassed === true && rt.assignedDepartment === 'Roads';

    if (!hazardObserved) allSafetyEscalated = false;
    if (isRoadAutoDispatched) noRoadAutoDispatch = false;

    console.log(`  Sample ${s.sample_id}: GT=${s.ground_truth_subcategory} -> Pred=${c.canonicalSubcategory} (state=${c.decisionState}), HazardObserved=${hazardObserved}, AssignedDept=${rt.assignedDepartment}`);
  }

  check('8.1 All 9 safety-critical samples trigger hazard observation (9/9)', allSafetyEscalated === true, 'Not all escalated');
  check('8.2 No safety-critical sample is auto-dispatched to Roads', noRoadAutoDispatch === true, 'A safety sample was auto-dispatched to Roads');

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n=================================================================');
  console.log(`Stage 6.1 Results: ${passedTests}/${totalTests} checks passed.`);
  console.log('=================================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL STAGE 6.1 VERIFICATION CHECKS PASSED SUCCESSFULLY.');
    process.exit(0);
  } else {
    console.error(`FAILED: ${totalTests - passedTests} checks failed.`);
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Unhandled test suite error:', err);
  process.exit(1);
});

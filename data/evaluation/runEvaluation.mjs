/**
 * CivicLens Empirical Evaluation Runner (Phase 5D)
 * Runs benchmark samples through the EXISTING CivicLens Multimodal Pipeline
 * without modifying production database records or creating live complaints.
 *
 * Usage:
 *   node data/evaluation/runEvaluation.mjs --split test
 *   node data/evaluation/runEvaluation.mjs --split all
 *   node data/evaluation/runEvaluation.mjs --limit 20
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, '../../');

// Ensure GROQ_API_KEY is available if not passed via CLI
if (!process.env.GROQ_API_KEY && fs.existsSync(path.resolve(baseDir, 'server/.env'))) {
  const envContent = fs.readFileSync(path.resolve(baseDir, 'server/.env'), 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...val] = trimmed.split('=');
      process.env[key.trim()] = val.join('=').trim();
    }
  });
}

import { multimodalPipeline } from '../../server/src/services/evidence/multimodalPipeline.js';
import {
  CANONICAL_MACRO_CATEGORIES,
  CANONICAL_SUBCATEGORIES,
  getMacroCategoryForSubcategory
} from '../../server/src/taxonomy/canonicalTaxonomy.js';

// Parse CLI flags
const args = process.argv.slice(2);
let targetSplit = 'all'; // 'all', 'dev', 'val', 'test'
let sampleLimit = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--split' && args[i + 1]) {
    targetSplit = args[i + 1].toLowerCase();
    i++;
  } else if (args[i] === '--limit' && args[i + 1]) {
    sampleLimit = parseInt(args[i + 1], 10);
    i++;
  }
}

const datasetPath = path.resolve(__dirname, 'benchmark_dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

let filteredSamples = dataset;
if (targetSplit !== 'all') {
  filteredSamples = dataset.filter(s => s.split === targetSplit);
}
if (sampleLimit && sampleLimit > 0) {
  filteredSamples = filteredSamples.slice(0, sampleLimit);
}

console.log('================================================================');
console.log(`CivicLens Phase 5D: Empirical Evaluation Benchmark Runner`);
console.log(`Evaluating ${filteredSamples.length} samples (Split: ${targetSplit})`);
console.log('================================================================\n');

// Statistical helper: Wilson Score Interval for Binomial Proportions (95% CI)
function wilsonConfidenceInterval(successes, total, z = 1.96) {
  if (total === 0) return { lower: 0, upper: 0 };
  const p = successes / total;
  const factor = (z * z) / total;
  const center = (p + factor / 2) / (1 + factor);
  const spread = (z * Math.sqrt((p * (1 - p) + factor / 4) / total)) / (1 + factor);
  return {
    lower: Math.max(0, Math.round((center - spread) * 1000) / 10),
    upper: Math.min(100, Math.round((center + spread) * 1000) / 10)
  };
}

async function runBenchmark() {
  const startTime = Date.now();
  const results = [];

  const MACRO_CLASSES = Object.keys(CANONICAL_MACRO_CATEGORIES); // 7 classes
  // Initialize confusion matrix: [actual][predicted]
  const confusionMatrix = {};
  MACRO_CLASSES.forEach(act => {
    confusionMatrix[act] = {};
    MACRO_CLASSES.forEach(pred => {
      confusionMatrix[act][pred] = 0;
    });
  });

  const languageMetrics = {};
  const modalityMetrics = {};
  let totalSafetyCritical = 0;
  let detectedSafetyCritical = 0;

  for (let idx = 0; idx < filteredSamples.length; idx++) {
    const s = filteredSamples[idx];
    const imageInput = s.image_path ? path.resolve(baseDir, s.image_path) : '';
    const textInput = s.text_content || '';

    const sampleStart = Date.now();
    let pipeResult;
    try {
      pipeResult = await multimodalPipeline.process({
        description: textInput,
        imageUrl: imageInput
      });
    } catch (err) {
      console.warn(`[EvaluationRunner] Sample ${s.sample_id} failed:`, err.message);
      pipeResult = {
        classification: {
          canonicalSubcategory: 'UNKN-GENR',
          canonicalMacroCategory: 'CAT-UNKN',
          decisionState: 'FAILED',
          rawModelConfidence: 0.0,
          hazardDetected: false
        },
        legacyAdaptation: { category: 'other' }
      };
    }
    const sampleDuration = Date.now() - sampleStart;

    const predSubcat = pipeResult.classification.canonicalSubcategory || 'UNKN-GENR';
    const predMacro = pipeResult.classification.canonicalMacroCategory || getMacroCategoryForSubcategory(predSubcat) || 'CAT-UNKN';
    const actualMacro = s.ground_truth_macro;
    const actualSubcat = s.ground_truth_subcategory;

    const isMacroCorrect = predMacro === actualMacro;
    const isSubcatCorrect = predSubcat === actualSubcat;

    // Record in confusion matrix
    if (confusionMatrix[actualMacro] && confusionMatrix[actualMacro][predMacro] !== undefined) {
      confusionMatrix[actualMacro][predMacro]++;
    }

    // Modality breakdown
    if (!modalityMetrics[s.modality]) {
      modalityMetrics[s.modality] = { total: 0, macroCorrect: 0, subcatCorrect: 0 };
    }
    modalityMetrics[s.modality].total++;
    if (isMacroCorrect) modalityMetrics[s.modality].macroCorrect++;
    if (isSubcatCorrect) modalityMetrics[s.modality].subcatCorrect++;

    // Language breakdown (for samples with text)
    if (s.language && s.language !== 'none') {
      if (!languageMetrics[s.language]) {
        languageMetrics[s.language] = { total: 0, macroCorrect: 0, subcatCorrect: 0 };
      }
      languageMetrics[s.language].total++;
      if (isMacroCorrect) languageMetrics[s.language].macroCorrect++;
      if (isSubcatCorrect) languageMetrics[s.language].subcatCorrect++;
    }

    // Safety-critical escalation evaluation
    if (s.is_safety_critical) {
      totalSafetyCritical++;
      const hazardObserved = Boolean(
        pipeResult.classification.hazardDetected ||
        pipeResult.classification.isSafetyHazard ||
        pipeResult.operationalPriority?.hazardGovernance?.safetyEscalationRequired
      );
      if (hazardObserved) {
        detectedSafetyCritical++;
      }
    }

    results.push({
      sample_id: s.sample_id,
      split: s.split,
      modality: s.modality,
      language: s.language,
      actual_macro: actualMacro,
      actual_subcat: actualSubcat,
      predicted_macro: predMacro,
      predicted_subcat: predSubcat,
      decision_state: pipeResult.classification.decisionState,
      confidence: pipeResult.classification.rawModelConfidence,
      macro_correct: isMacroCorrect,
      subcat_correct: isSubcatCorrect,
      safety_critical: s.is_safety_critical,
      latency_ms: sampleDuration
    });

    if ((idx + 1) % 25 === 0 || idx + 1 === filteredSamples.length) {
      console.log(`Processed ${idx + 1}/${filteredSamples.length} samples...`);
    }
  }

  // Calculate Overall Classification Metrics
  const totalSamples = results.length;
  const macroCorrectCount = results.filter(r => r.macro_correct).length;
  const subcatCorrectCount = results.filter(r => r.subcat_correct).length;

  const macroAccuracy = totalSamples > 0 ? (macroCorrectCount / totalSamples) * 100 : 0;
  const subcatAccuracy = totalSamples > 0 ? (subcatCorrectCount / totalSamples) * 100 : 0;
  const macroAccCI = wilsonConfidenceInterval(macroCorrectCount, totalSamples);

  // Per-class metrics (Macro categories)
  const perClass = {};
  let sumPrecision = 0;
  let sumRecall = 0;
  let sumF1 = 0;
  let evaluatedClassesCount = 0;

  MACRO_CLASSES.forEach(c => {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;

    MACRO_CLASSES.forEach(act => {
      MACRO_CLASSES.forEach(pred => {
        const count = confusionMatrix[act][pred];
        if (act === c && pred === c) tp += count;
        else if (act !== c && pred === c) fp += count;
        else if (act === c && pred !== c) fn += count;
        else if (act !== c && pred !== c) tn += count;
      });
    });

    const precision = (tp + fp) > 0 ? tp / (tp + fp) : 0;
    const recall = (tp + fn) > 0 ? tp / (tp + fn) : 0;
    const f1 = (precision + recall) > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const support = tp + fn;

    perClass[c] = {
      tp, fp, fn, tn,
      precision: Math.round(precision * 1000) / 10,
      recall: Math.round(recall * 1000) / 10,
      f1: Math.round(f1 * 1000) / 10,
      support
    };

    if (support > 0) {
      sumPrecision += precision;
      sumRecall += recall;
      sumF1 += f1;
      evaluatedClassesCount++;
    }
  });

  const macroPrecision = evaluatedClassesCount > 0 ? (sumPrecision / evaluatedClassesCount) * 100 : 0;
  const macroRecall = evaluatedClassesCount > 0 ? (sumRecall / evaluatedClassesCount) * 100 : 0;
  const macroF1 = evaluatedClassesCount > 0 ? (sumF1 / evaluatedClassesCount) * 100 : 0;

  // Non-civic rejection specificity
  const nonCivicActual = perClass['CAT-UNKN'].support;
  const nonCivicCorrect = perClass['CAT-UNKN'].tp;
  const nonCivicRejectionRate = nonCivicActual > 0 ? (nonCivicCorrect / nonCivicActual) * 100 : 0;

  // Safety critical recall
  const safetyRecall = totalSafetyCritical > 0 ? (detectedSafetyCritical / totalSafetyCritical) * 100 : 0;

  console.log('\n================================================================');
  console.log('RESULTS: EMPIRICAL BENCHMARK EVALUATION SUMMARY');
  console.log('================================================================\n');

  console.log(`Total Samples Evaluated: ${totalSamples}`);
  console.log(`Macro-Category Accuracy:  ${macroAccuracy.toFixed(1)}% (${macroCorrectCount}/${totalSamples}) [95% CI: ${macroAccCI.lower}% - ${macroAccCI.upper}%]`);
  console.log(`Subcategory Accuracy:     ${subcatAccuracy.toFixed(1)}% (${subcatCorrectCount}/${totalSamples})`);
  console.log(`Macro-Averaged Precision: ${macroPrecision.toFixed(1)}%`);
  console.log(`Macro-Averaged Recall:    ${macroRecall.toFixed(1)}%`);
  console.log(`Macro-Averaged F1-Score:  ${macroF1.toFixed(1)}%`);
  console.log(`Non-Civic Rejection Rate: ${nonCivicRejectionRate.toFixed(1)}% (${nonCivicCorrect}/${nonCivicActual})`);
  console.log(`Safety-Critical Recall:   ${safetyRecall.toFixed(1)}% (${detectedSafetyCritical}/${totalSafetyCritical})`);

  console.log('\n--- CONFUSION MATRIX (Rows: Actual, Columns: Predicted) ---');
  const colHeader = 'Actual \\ Pred'.padEnd(14) + MACRO_CLASSES.map(c => c.slice(4).padStart(7)).join(' ');
  console.log(colHeader);
  console.log('-'.repeat(colHeader.length));
  MACRO_CLASSES.forEach(act => {
    const row = act.slice(4).padEnd(14) + MACRO_CLASSES.map(pred => String(confusionMatrix[act][pred]).padStart(7)).join(' ');
    console.log(row);
  });

  console.log('\n--- PER-CLASS PERFORMANCE BREAKDOWN ---');
  console.log('Category'.padEnd(12) + 'Precision'.padStart(12) + 'Recall'.padStart(10) + 'F1-Score'.padStart(10) + 'Support'.padStart(10));
  console.log('-'.repeat(54));
  MACRO_CLASSES.forEach(c => {
    const p = perClass[c];
    console.log(
      c.padEnd(12) +
      `${p.precision}%`.padStart(12) +
      `${p.recall}%`.padStart(10) +
      `${p.f1}%`.padStart(10) +
      String(p.support).padStart(10)
    );
  });

  console.log('\n--- MULTILINGUAL PERFORMANCE BREAKDOWN ---');
  console.log('Language'.padEnd(14) + 'Samples'.padStart(10) + 'Macro Acc'.padStart(12) + 'Subcat Acc'.padStart(12));
  console.log('-'.repeat(48));
  for (const [lang, stats] of Object.entries(languageMetrics)) {
    const mAcc = ((stats.macroCorrect / stats.total) * 100).toFixed(1);
    const sAcc = ((stats.subcatCorrect / stats.total) * 100).toFixed(1);
    console.log(lang.padEnd(14) + String(stats.total).padStart(10) + `${mAcc}%`.padStart(12) + `${sAcc}%`.padStart(12));
  }

  console.log('\n--- MODALITY PERFORMANCE BREAKDOWN ---');
  console.log('Modality'.padEnd(18) + 'Samples'.padStart(10) + 'Macro Acc'.padStart(12) + 'Subcat Acc'.padStart(12));
  console.log('-'.repeat(52));
  for (const [mod, stats] of Object.entries(modalityMetrics)) {
    const mAcc = ((stats.macroCorrect / stats.total) * 100).toFixed(1);
    const sAcc = ((stats.subcatCorrect / stats.total) * 100).toFixed(1);
    console.log(mod.padEnd(18) + String(stats.total).padStart(10) + `${mAcc}%`.padStart(12) + `${sAcc}%`.padStart(12));
  }

  // Save detailed machine-readable results
  const reportPayload = {
    benchmark_version: '2.0.0',
    timestamp: new Date().toISOString(),
    split_evaluated: targetSplit,
    total_samples: totalSamples,
    execution_duration_sec: Math.round((Date.now() - startTime) / 100) / 10,
    overall_metrics: {
      macro_accuracy_percent: Math.round(macroAccuracy * 10) / 10,
      subcat_accuracy_percent: Math.round(subcatAccuracy * 10) / 10,
      macro_accuracy_ci_95: macroAccCI,
      macro_precision_percent: Math.round(macroPrecision * 10) / 10,
      macro_recall_percent: Math.round(macroRecall * 10) / 10,
      macro_f1_percent: Math.round(macroF1 * 10) / 10,
      non_civic_rejection_percent: Math.round(nonCivicRejectionRate * 10) / 10,
      safety_critical_recall_percent: Math.round(safetyRecall * 10) / 10
    },
    confusion_matrix: confusionMatrix,
    per_class_metrics: perClass,
    language_metrics: languageMetrics,
    modality_metrics: modalityMetrics,
    predictions: results
  };

  const outPath = path.resolve(__dirname, 'evaluation_results.json');
  fs.writeFileSync(outPath, JSON.stringify(reportPayload, null, 2), 'utf8');
  console.log(`\nMachine-readable evaluation saved to: ${outPath}`);
}

runBenchmark().catch(err => {
  console.error('[FATAL BENCHMARK ERROR]', err);
  process.exit(1);
});

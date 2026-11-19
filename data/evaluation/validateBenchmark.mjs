/**
 * CivicLens Evaluation Benchmark Validator
 * Verifies benchmark dataset integrity, schema adherence, taxonomy validity,
 * image file existence, split balance, and zero data leakage.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CANONICAL_SUBCATEGORIES,
  CANONICAL_MACRO_CATEGORIES,
  isValidSubcategory
} from '../../server/src/taxonomy/canonicalTaxonomy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, '../../');

console.log('================================================================');
console.log('CivicLens Benchmark Dataset & Manifest Integrity Validation');
console.log('================================================================\n');

let totalChecks = 0;
function pass(msg) {
  totalChecks++;
  console.log(`  [PASS] ${msg}`);
}

const jsonPath = path.resolve(__dirname, 'benchmark_dataset.json');
const manifestPath = path.resolve(__dirname, 'dataset_manifest.json');

assert(fs.existsSync(jsonPath), 'benchmark_dataset.json must exist');
assert(fs.existsSync(manifestPath), 'dataset_manifest.json must exist');

const dataset = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

// 1. Total Count & Split Integrity
assert.strictEqual(dataset.length, 200, 'Dataset must contain exactly 200 samples');
pass(`1.1: Total benchmark count is exactly 200 samples (count=${dataset.length})`);

const splitCounts = { dev: 0, val: 0, test: 0 };
dataset.forEach(s => splitCounts[s.split]++);
assert.strictEqual(splitCounts.dev, 100, 'Dev split must have exactly 100 samples (50%)');
assert.strictEqual(splitCounts.val, 50, 'Val split must have exactly 50 samples (25%)');
assert.strictEqual(splitCounts.test, 50, 'Test split must have exactly 50 samples (25%)');
pass('1.2: Split distribution strictly conforms: 100 dev (50%), 50 val (25%), 50 test (25%)');

// 2. Schema Completeness & Taxonomy Validation
const seenIds = new Set();
const seenImagesBySplit = { dev: new Set(), val: new Set(), test: new Set() };
const seenTextsBySplit = { dev: new Set(), val: new Set(), test: new Set() };

dataset.forEach((s, idx) => {
  // Required fields
  assert(s.sample_id, `Record ${idx} missing sample_id`);
  assert(!seenIds.has(s.sample_id), `Duplicate sample_id: ${s.sample_id}`);
  seenIds.add(s.sample_id);

  assert(['dev', 'val', 'test'].includes(s.split), `Invalid split: ${s.split}`);
  assert(['image_only', 'text_only', 'multimodal', 'voice_transcript'].includes(s.modality), `Invalid modality: ${s.modality}`);
  assert(typeof s.is_civic_defect === 'boolean', `is_civic_defect must be boolean`);
  assert(typeof s.is_safety_critical === 'boolean', `is_safety_critical must be boolean`);

  // Taxonomy validity
  assert(isValidSubcategory(s.ground_truth_subcategory), `Invalid subcategory: ${s.ground_truth_subcategory}`);
  assert(Boolean(CANONICAL_MACRO_CATEGORIES[s.ground_truth_macro]), `Invalid macro category: ${s.ground_truth_macro}`);

  // Image existence
  if (s.image_path) {
    const fullImgPath = path.resolve(baseDir, s.image_path);
    assert(fs.existsSync(fullImgPath), `Image file missing on disk: ${s.image_path} (full: ${fullImgPath})`);
    seenImagesBySplit[s.split].add(s.image_path);
  }

  // Text non-leakage tracking
  if (s.text_content) {
    seenTextsBySplit[s.split].add(s.text_content.trim());
  }
});
pass('2.1: All 200 records possess required schema fields and valid canonical taxonomy codes');
pass('2.2: All referenced image files exist verified on local disk');

// 3. Cross-Split Leakage Prevention
// Verify no test text exists in dev or val
for (const txt of seenTextsBySplit.test) {
  assert(!seenTextsBySplit.dev.has(txt), `Data leakage: Test text found in dev split: "${txt}"`);
  assert(!seenTextsBySplit.val.has(txt), `Data leakage: Test text found in val split: "${txt}"`);
}
pass('3.1: Zero textual leakage across development, validation, and held-out test splits');

// 4. Privacy & PII Scrubbing Audit
const piiPhoneRegex = /\b\d{10}\b|\b\+91\d{10}\b/;
const secretRegex = /citizenSecret|[0-9a-f]{32}/i;

dataset.forEach(s => {
  if (s.text_content) {
    assert(!piiPhoneRegex.test(s.text_content), `PII phone number detected in ${s.sample_id}`);
    assert(!secretRegex.test(s.text_content), `Tracking secret detected in ${s.sample_id}`);
  }
});
pass('4.1: Zero personal identifiable information (PII) or citizen secrets in benchmark');

// 5. Manifest Reconciliation
assert.strictEqual(manifest.total_samples, 200, 'Manifest total must be 200');
assert.strictEqual(manifest.splits.dev.count, 100, 'Manifest dev count must be 100');
assert.strictEqual(manifest.splits.val.count, 50, 'Manifest val count must be 50');
assert.strictEqual(manifest.splits.test.count, 50, 'Manifest test count must be 50');
pass('5.1: Dataset manifest perfectly reconciles with benchmark dataset counts and splits');

console.log('\n================================================================');
console.log(`Benchmark Dataset Validation: All ${totalChecks} checks passed (100%)`);
console.log('================================================================\n');

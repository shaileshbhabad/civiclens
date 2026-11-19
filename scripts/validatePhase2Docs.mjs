import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const docsPhase2Dir = path.join(rootDir, 'docs', 'phase-2');

// 1. Read CIVIC_ISSUE_TAXONOMY.md
const taxonomyPath = path.join(docsPhase2Dir, 'CIVIC_ISSUE_TAXONOMY.md');
if (!fs.existsSync(taxonomyPath)) {
  console.error(`ERROR: Taxonomy file not found at ${taxonomyPath}`);
  process.exit(1);
}

const taxonomyContent = fs.readFileSync(taxonomyPath, 'utf8');

// Parse Canonical Registry Table
const registryRegex = /\|\s*`([A-Z-]+)`\s*\|\s*([^|]+)\|\s*`([A-Z-]+)`\s*\|\s*([^|]+)\|\s*([^|]+)\|/g;
const canonicalSubcategories = new Set();
const canonicalMacros = new Set();
const safetyCriticalClasses = new Set();

let match;
while ((match = registryRegex.exec(taxonomyContent)) !== null) {
  const macroId = match[1].trim();
  const subcatId = match[3].trim();
  const safetyField = match[5].trim();

  // Skip header row
  if (macroId === 'Macro ID' || subcatId === 'Subcategory ID') continue;

  canonicalMacros.add(macroId);
  canonicalSubcategories.add(subcatId);

  if (safetyField.toUpperCase().includes('YES')) {
    safetyCriticalClasses.add(subcatId);
  }
}

console.log('=== CIVICLENS PHASE 2A DOCUMENTATION VALIDATOR ===\n');
console.log(`[1] Canonical Taxonomy Extraction:`);
console.log(`    Total Macro Categories: ${canonicalMacros.size}`);
console.log(`    Total Subcategories: ${canonicalSubcategories.size} (Expected: 25 -> 24 supported + 1 UNKN-GENR)`);
console.log(`    Total Safety-Critical Classes: ${safetyCriticalClasses.size} (Expected: 9)`);

const EXPECTED_SAFETY_CLASSES = [
  'ROAD-MANH', 'SANI-DEAD', 'DRAIN-SEWG', 'WATR-CONT',
  'ELEC-WIRE', 'ELEC-POLE', 'ELEC-SPRK', 'PUBL-TREE', 'PUBL-STRU'
];

let errors = [];

// Verify count and expected members
if (canonicalSubcategories.size !== 25) {
  errors.push(`Expected exactly 25 subcategories in taxonomy registry, found ${canonicalSubcategories.size}`);
}

for (const sc of EXPECTED_SAFETY_CLASSES) {
  if (!safetyCriticalClasses.has(sc)) {
    errors.push(`Taxonomy registry is missing expected safety-critical class: ${sc}`);
  }
}
for (const sc of safetyCriticalClasses) {
  if (!EXPECTED_SAFETY_CLASSES.includes(sc)) {
    errors.push(`Taxonomy registry has unexpected safety-critical class: ${sc}`);
  }
}

if (errors.length === 0) {
  console.log(`    ✓ Safety-critical registry matches expected 9 classes exactly:`);
  console.log(`      ${[...safetyCriticalClasses].join(', ')}`);
}

// 2. Scan all markdown files in docs/phase-2
const files = fs.readdirSync(docsPhase2Dir).filter(f => f.endsWith('.md'));
console.log(`\n[2] Cross-Document Subcategory Reference Check across ${files.length} documents:`);

// Deprecated identifiers that must never appear as active subcategories
const deprecatedPatterns = [
  'DRAIN-OVER', 'ROAD-POTH-01', 'CAT-ROADS-POTHOLE',
  'CAT-SWM-OVERFLOW', 'CAT-WATER-LEAK'
];

for (const file of files) {
  const filePath = path.join(docsPhase2Dir, file);
  const content = fs.readFileSync(filePath, 'utf8');

  // Check for deprecated patterns (excluding lines where it is explicitly documented as a deprecation test example)
  for (const dep of deprecatedPatterns) {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      if (line.includes(dep) && !line.includes('deprecated') && !line.includes('e.g.')) {
        errors.push(`File ${file}:${idx + 1} contains deprecated identifier: "${dep}"`);
      }
    });
  }
}
if (!errors.some(e => e.includes('deprecated identifier'))) {
  console.log(`    ✓ Zero deprecated identifiers detected across all ${files.length} documents.`);
}

// 3. Verify PHASE_2_EVALUATION_FRAMEWORK.md coverage of all 9 safety-critical classes
console.log(`\n[3] Evaluation Framework Safety-Critical Class Coverage:`);
const evalFrameworkPath = path.join(docsPhase2Dir, 'PHASE_2_EVALUATION_FRAMEWORK.md');
const evalContent = fs.readFileSync(evalFrameworkPath, 'utf8');

for (const sc of EXPECTED_SAFETY_CLASSES) {
  if (!evalContent.includes(sc)) {
    errors.push(`PHASE_2_EVALUATION_FRAMEWORK.md does not enumerate safety-critical class: ${sc}`);
  }
}
if (!errors.some(e => e.includes('PHASE_2_EVALUATION_FRAMEWORK.md'))) {
  console.log(`    ✓ PHASE_2_EVALUATION_FRAMEWORK.md explicitly covers all 9 safety-critical classes.`);
}

// 4. Verify PHASE_2_DATA_CONTRACTS.md contains all 25 subcategories in enum
console.log(`\n[4] Data Contracts Canonical Subcategory Enum Coverage:`);
const contractsPath = path.join(docsPhase2Dir, 'PHASE_2_DATA_CONTRACTS.md');
const contractsContent = fs.readFileSync(contractsPath, 'utf8');

for (const subcat of canonicalSubcategories) {
  if (!contractsContent.includes(`'${subcat}'`) && !contractsContent.includes(`"${subcat}"`)) {
    errors.push(`PHASE_2_DATA_CONTRACTS.md missing subcategory from enum: ${subcat}`);
  }
}
if (!errors.some(e => e.includes('PHASE_2_DATA_CONTRACTS.md'))) {
  console.log(`    ✓ PHASE_2_DATA_CONTRACTS.md enum contains all 25 canonical subcategories.`);
}

console.log('\n==================================================');
if (errors.length > 0) {
  console.error(`VALIDATION FAILED with ${errors.length} error(s):`);
  errors.forEach(e => console.error(`  ✖ ${e}`));
  process.exit(1);
} else {
  console.log(`VALIDATION PASSED: 0 errors detected across all Phase 2 documentation.`);
  process.exit(0);
}

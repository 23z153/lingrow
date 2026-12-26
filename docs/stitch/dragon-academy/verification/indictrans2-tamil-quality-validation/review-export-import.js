'use strict';

/**
 * Reviewer export / import CLI for tamil-reference-dataset.json.
 *
 * Commands (from repo root):
 *   node review-export-import.js status [dataset]
 *   node review-export-import.js export-json [dataset] [out.json]
 *   node review-export-import.js export-csv [dataset] [out.csv]
 *   node review-export-import.js import-json <dataset> <review.json> <out-dataset.json>
 *   node review-export-import.js import-csv <dataset> <review.csv> <out-dataset.json>
 *   node review-export-import.js incorporation-preview [dataset]
 *
 * The import commands validate IDs, immutable provenance/output fields, the
 * strict reviewer status enum, reviewer identity/timestamp and never allow
 * automatic approval. Original IndicTrans2 output and enhanced output are
 * preserved verbatim. No database or production registry writes occur.
 */

const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '../../../../..');
const BACKEND = path.join(REPO, 'backend');
const workflow = require(path.join(BACKEND, 'src/services/tamilReviewWorkflow'));

const DEFAULT_DATASET = path.join(__dirname, 'tamil-reference-dataset.json');

function usage() {
  console.log([
    'Usage:',
    '  review-export-import.js status [dataset]',
    '  review-export-import.js export-json [dataset] [out.json]',
    '  review-export-import.js export-csv [dataset] [out.csv]',
    '  review-export-import.js import-json <dataset> <review.json> <out-dataset.json>',
    '  review-export-import.js import-csv <dataset> <review.csv> <out-dataset.json>',
    '  review-export-import.js incorporation-preview [dataset]',
  ].join('\n'));
}

function readDataset(file) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (Array.isArray(parsed)) return { metadata: {}, records: parsed };
  if (!parsed || !Array.isArray(parsed.records)) {
    throw new Error(`Dataset ${file} must be an array or an object with a records array`);
  }
  return parsed;
}

function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  if (!command || command === '--help' || command === '-h') {
    usage();
    return;
  }

  if (command === 'status') {
    const dataset = readDataset(args[1] || DEFAULT_DATASET);
    const validationErrors = [];
    const ids = new Set();
    for (const record of dataset.records) {
      if (ids.has(record.id)) validationErrors.push({ id: record.id, errors: ['duplicate id'] });
      ids.add(record.id);
      const result = workflow.validateReferenceRecord(record);
      const reviewer = workflow.validateReviewerFields(record);
      for (const error of [...result.errors, ...reviewer]) {
        validationErrors.push({ id: record.id || null, errors: [error] });
      }
    }
    console.log(JSON.stringify({
      dataset: path.basename(args[1] || DEFAULT_DATASET),
      recordCount: dataset.records.length,
      statusCounts: workflow.statusCounts(dataset.records),
      validationErrorCount: validationErrors.length,
      validationErrors: validationErrors.slice(0, 20),
      humanReviewCompleted: workflow.statusCounts(dataset.records).APPROVED > 0,
    }, null, 2));
    if (validationErrors.length) process.exitCode = 1;
    return;
  }

  if (command === 'export-json') {
    const dataset = readDataset(args[1] || DEFAULT_DATASET);
    const out = args[2] || path.join(__dirname, 'tamil-reference-review.json');
    const exported = workflow.buildReviewExportJson(dataset.records, {
      title: 'Tamil educational translation human-review sheet (JSON)',
      exportedAt: new Date().toISOString(),
    });
    fs.writeFileSync(out, JSON.stringify(exported, null, 2) + '\n', 'utf8');
    console.log(`Exported JSON review sheet (${dataset.records.length} records) -> ${out}`);
    return;
  }

  if (command === 'export-csv') {
    const dataset = readDataset(args[1] || DEFAULT_DATASET);
    const out = args[2] || path.join(__dirname, 'tamil-reference-review.csv');
    const csv = workflow.buildReviewExportCsv(dataset.records);
    fs.writeFileSync(out, csv, 'utf8');
    console.log(`Exported CSV review sheet (${dataset.records.length} records) -> ${out}`);
    return;
  }

  if (command === 'import-json' || command === 'import-csv') {
    const datasetFile = args[1];
    const importFile = args[2];
    const outFile = args[3];
    if (!datasetFile || !importFile || !outFile) {
      throw new Error(`${command} requires <dataset> <review-file> <out-dataset>`);
    }
    const dataset = readDataset(datasetFile);
    const format = command === 'import-json' ? 'json' : 'csv';
    const importedRecords = workflow.parseReviewImport(fs.readFileSync(importFile, 'utf8'), format);
    const merged = workflow.mergeReviewImport(dataset.records, importedRecords);
    const metadata = {
      ...dataset.metadata,
      lastReviewImportAt: new Date().toISOString(),
      lastReviewImportFormat: format,
      lastReviewImportChangedIds: merged.changedIds,
      statusCounts: merged.statusCounts,
    };
    const out = { metadata, records: merged.records };
    fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify({
      output: outFile,
      changedCount: merged.changedIds.length,
      changedIds: merged.changedIds,
      statusCounts: merged.statusCounts,
    }, null, 2));
    return;
  }

  if (command === 'incorporation-preview') {
    const dataset = readDataset(args[1] || DEFAULT_DATASET);
    const result = workflow.promoteApprovedRecords(dataset.records, []);
    console.log(JSON.stringify({
      humanApprovedPromotable: result.promotedCount,
      pendingOrUnchanged: result.pendingOrUnchangedCount,
      conflicts: result.conflicts,
      nonGlossaryCorrections: result.nonGlossaryCorrections,
      activeMappings: result.activeMappings,
      decisions: result.decisions,
    }, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${command}\n${usage()}`);
}

try {
  main();
} catch (err) {
  if (err && err.code === 'REVIEW_IMPORT_INVALID') {
    console.error(err.message);
    console.error(JSON.stringify(err.errors, null, 2));
  } else {
    console.error((err && err.stack) || err);
  }
  process.exitCode = 1;
}

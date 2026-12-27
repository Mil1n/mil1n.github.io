// Public API for scripts and the test suite. Only the browser loads the UI.
export { calculate, state, validateExpressionPreview, compileGraph, notebookResults } from './src/math.js';
// Keep the pre-2.0 entry points for consumers of the original engine.
export { calculate as evaluateMathExpression, calculate as solveLinearEquation } from './src/math.js';
export { parseLocaleInput } from './src/parser.js';
export { unitFactors } from './src/units.js';
export { buildHistoryCsv, buildHistoryJson } from './src/history.js';
export { serializeTemplates, importTemplatesData } from './src/templates.js';

if (typeof document !== 'undefined') import('./src/ui.js');

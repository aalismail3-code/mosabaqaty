import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const indexPath = path.join(rootDir, 'index.html');
const outputPath = path.join(rootDir, 'shared', 'question-counts.generated.js');

const ROOT_ENTRIES = new Map(
  fs.readdirSync(rootDir).map((entry) => [entry.toLowerCase(), entry])
);

const ROUTE_COUNT_EXPRESSIONS = {
  'currency.html': 'currencyCategory.levels.reduce((total, _level, levelIndex) => total + currencyCategory.boardColumns.reduce((count, _column, colIndex) => count + (questionsData.getQuestion(colIndex, levelIndex) ? 1 : 0), 0), 0)',
  'crossword.html': 'groupsData.length',
  'famous.html': 'famousFiles.length',
  'music.html': 'allMovieFiles.length',
  'sports.html': 'questionsBank.length'
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractBracketed(text, startIndex, openChar, closeChar) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escape = false;
  let templateDepth = 0;
  const openIndex = text.indexOf(openChar, startIndex);

  if (openIndex === -1) {
    return null;
  }

  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (inLineComment) {
      if (char === '\n') inLineComment = false;
      continue;
    }

    if (inBlockComment) {
      if (char === '*' && nextChar === '/') {
        inBlockComment = false;
        index += 1;
      }
      continue;
    }

    if (inSingle) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === "'") inSingle = false;
      continue;
    }

    if (inDouble) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === '"') inDouble = false;
      continue;
    }

    if (inTemplate) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === '`' && templateDepth === 0) inTemplate = false;
      else if (char === '$' && nextChar === '{') {
        templateDepth += 1;
        index += 1;
      } else if (char === '{' && templateDepth > 0) {
        templateDepth += 1;
      } else if (char === '}' && templateDepth > 0) {
        templateDepth -= 1;
      }
      continue;
    }

    if (char === '/' && nextChar === '/') {
      inLineComment = true;
      index += 1;
      continue;
    }

    if (char === '/' && nextChar === '*') {
      inBlockComment = true;
      index += 1;
      continue;
    }

    if (char === "'") {
      inSingle = true;
      continue;
    }

    if (char === '"') {
      inDouble = true;
      continue;
    }

    if (char === '`') {
      inTemplate = true;
      continue;
    }

    if (char === openChar) {
      depth += 1;
    } else if (char === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return {
          start: openIndex,
          end: index,
          text: text.slice(openIndex, index + 1)
        };
      }
    }
  }

  return null;
}

function extractExpression(text, startIndex) {
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escape = false;
  let templateDepth = 0;

  for (let index = startIndex; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (inLineComment) {
      if (char === '\n') inLineComment = false;
      continue;
    }

    if (inBlockComment) {
      if (char === '*' && nextChar === '/') {
        inBlockComment = false;
        index += 1;
      }
      continue;
    }

    if (inSingle) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === "'") inSingle = false;
      continue;
    }

    if (inDouble) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === '"') inDouble = false;
      continue;
    }

    if (inTemplate) {
      if (escape) escape = false;
      else if (char === '\\') escape = true;
      else if (char === '`' && templateDepth === 0) inTemplate = false;
      else if (char === '$' && nextChar === '{') {
        templateDepth += 1;
        index += 1;
      } else if (char === '{' && templateDepth > 0) {
        templateDepth += 1;
      } else if (char === '}' && templateDepth > 0) {
        templateDepth -= 1;
      }
      continue;
    }

    if (char === '/' && nextChar === '/') {
      inLineComment = true;
      index += 1;
      continue;
    }

    if (char === '/' && nextChar === '*') {
      inBlockComment = true;
      index += 1;
      continue;
    }

    if (char === "'") {
      inSingle = true;
      continue;
    }

    if (char === '"') {
      inDouble = true;
      continue;
    }

    if (char === '`') {
      inTemplate = true;
      continue;
    }

    if (char === '(') depthParen += 1;
    else if (char === ')') depthParen -= 1;
    else if (char === '{') depthBrace += 1;
    else if (char === '}') depthBrace -= 1;
    else if (char === '[') depthBracket += 1;
    else if (char === ']') depthBracket -= 1;
    else if (char === ';' && depthParen === 0 && depthBrace === 0 && depthBracket === 0) {
      return text.slice(startIndex, index).trim();
    }
  }

  return text.slice(startIndex).trim();
}

function getCategories() {
  const indexText = fs.readFileSync(indexPath, 'utf8');
  const categoriesStart = indexText.indexOf('const categories =');
  const categoriesBlock = extractBracketed(indexText, categoriesStart, '[', ']');

  if (!categoriesBlock) {
    throw new Error('Failed to extract categories array from index.html');
  }

  const context = vm.createContext({
    categoryColors: Array.from({ length: 80 }, (_, index) => `#${(index + 1).toString(16).padStart(6, '0')}`)
  });

  vm.runInContext(`categories = ${categoriesBlock.text};`, context, { timeout: 1000 });
  return context.categories;
}

function resolveRouteFile(route) {
  const directPath = path.join(rootDir, route);
  if (fs.existsSync(directPath)) {
    return directPath;
  }

  const matchedEntry = ROOT_ENTRIES.get(route.toLowerCase());
  return matchedEntry ? path.join(rootDir, matchedEntry) : null;
}

function findDeclarationExpression(text, variableName) {
  const declarationPattern = new RegExp(`(?:const|let|var)\\s+${escapeRegExp(variableName)}\\s*=\\s*`, 'm');
  const match = declarationPattern.exec(text);

  if (!match) {
    return null;
  }

  return extractExpression(text, match.index + match[0].length);
}

function parseMissingReference(error) {
  const message = String(error && error.message ? error.message : '');
  const match = message.match(/^([A-Za-z_$][\w$]*) is not defined$/);
  return match ? match[1] : null;
}

function evaluateVariable(text, variableName, cache = new Map(), stack = []) {
  if (cache.has(variableName)) {
    return cache.get(variableName);
  }

  if (stack.includes(variableName)) {
    throw new Error(`Circular dependency while resolving ${variableName}`);
  }

  const expression = findDeclarationExpression(text, variableName);
  if (!expression) {
    throw new Error(`Declaration not found for ${variableName}`);
  }

  const contextSeed = {
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    JSON,
    Date,
    RegExp
  };

  for (const [key, value] of cache.entries()) {
    contextSeed[key] = value;
  }

  const context = vm.createContext(contextSeed);

  for (let attempt = 0; attempt < 24; attempt += 1) {
    try {
      const value = vm.runInContext(`(${expression})`, context, { timeout: 1000 });
      cache.set(variableName, value);
      return value;
    } catch (error) {
      const missingReference = parseMissingReference(error);
      if (!missingReference) {
        throw error;
      }

      if (missingReference in context) {
        throw error;
      }

      context[missingReference] = evaluateVariable(text, missingReference, cache, [...stack, variableName]);
    }
  }

  throw new Error(`Failed to evaluate ${variableName}`);
}

function evaluateExpression(text, expression, cache = new Map()) {
  const contextSeed = {
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    JSON,
    Date,
    RegExp
  };

  for (const [key, value] of cache.entries()) {
    contextSeed[key] = value;
  }

  const context = vm.createContext(contextSeed);

  for (let attempt = 0; attempt < 24; attempt += 1) {
    try {
      return vm.runInContext(`(${expression})`, context, { timeout: 1000 });
    } catch (error) {
      const missingReference = parseMissingReference(error);
      if (!missingReference) {
        throw error;
      }

      if (missingReference in context) {
        throw error;
      }

      context[missingReference] = evaluateVariable(text, missingReference, cache);
    }
  }

  throw new Error(`Failed to evaluate expression: ${expression}`);
}

function deriveCountFromText(route, text) {
  const cache = new Map();
  const directCountNames = ['TOTAL_QUESTIONS', 'TOTAL_QS', 'totalQuestions'];

  if (ROUTE_COUNT_EXPRESSIONS[route]) {
    const value = evaluateExpression(text, ROUTE_COUNT_EXPRESSIONS[route], cache);
    if (Number.isFinite(value)) {
      return Number(value);
    }
  }

  for (const variableName of directCountNames) {
    try {
      const value = evaluateVariable(text, variableName, cache);
      if (Number.isFinite(value)) {
        return Number(value);
      }
    } catch (error) {
      if (!/Declaration not found/.test(String(error.message || error))) {
        throw error;
      }
    }
  }

  const displayPatterns = [
    /\$\{\s*([A-Za-z_$][\w$]*)\.length\s*\}/g
  ];

  for (const pattern of displayPatterns) {
    for (const match of text.matchAll(pattern)) {
      const variableName = match[1];
      try {
        const value = evaluateVariable(text, variableName, cache);
        if (Array.isArray(value) || typeof value === 'string') {
          return value.length;
        }
        if (Number.isFinite(value)) {
          return Number(value);
        }
      } catch {
        continue;
      }
    }
  }

  throw new Error('No resolvable question count found');
}

function generateCounts() {
  const categories = getCategories();
  const counts = {};
  const unresolved = [];

  for (const category of categories) {
    const filePath = resolveRouteFile(category.route);

    if (!filePath) {
      unresolved.push(`${category.route}: route file not found`);
      continue;
    }

    try {
      const text = fs.readFileSync(filePath, 'utf8');
      counts[category.route] = deriveCountFromText(category.route, text);
    } catch (error) {
      unresolved.push(`${category.route}: ${error.message}`);
    }
  }

  if (unresolved.length) {
    throw new Error(`Unresolved counts:\n- ${unresolved.join('\n- ')}`);
  }

  return counts;
}

function writeGeneratedFile(counts) {
  const entries = Object.entries(counts)
    .map(([route, count]) => `  ${JSON.stringify(route)}: ${count}`)
    .join(',\n');

  const output = `window.actualQuestionCounts = Object.freeze({\n${entries}\n});\n`;
  fs.writeFileSync(outputPath, output, 'utf8');
}

const counts = generateCounts();
writeGeneratedFile(counts);
console.log(`Generated ${Object.keys(counts).length} question counts in ${path.relative(rootDir, outputPath)}`);
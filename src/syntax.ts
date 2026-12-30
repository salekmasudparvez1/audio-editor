import type { CodeThemeId, SupportedLanguage } from './types.ts';

export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'decorator'
  | 'function'
  | 'type'
  | 'operator'
  | 'punctuation';

export interface SyntaxToken {
  kind: TokenKind;
  text: string;
  start: number;
  end: number;
}

export interface CodeTheme {
  id: CodeThemeId;
  label: string;
  isLight: boolean;
  windowBg: string;
  chromeBg: string;
  chromeBorder: string;
  titleText: string;
  lineNumberText: string;
  activeLineBg: string;
  cursorColor: string;
  selectionAccent: string;
  tokens: Record<TokenKind, string>;
}

export const CODE_THEMES: Record<CodeThemeId, CodeTheme> = {
  midnight: {
    id: 'midnight',
    label: 'Midnight Slate',
    isLight: false,
    windowBg: '#0E131B',
    chromeBg: '#151B26',
    chromeBorder: '#263042',
    titleText: '#94A3B8',
    lineNumberText: '#475569',
    activeLineBg: 'rgba(56, 189, 248, 0.08)',
    cursorColor: '#38BDF8',
    selectionAccent: '#38BDF8',
    tokens: {
      plain: '#E2E8F0',
      keyword: '#7DD3FC',
      string: '#86EFAC',
      comment: '#64748B',
      number: '#FDBA74',
      decorator: '#F9A8D4',
      function: '#60A5FA',
      type: '#C4B5FD',
      operator: '#94A3B8',
      punctuation: '#CBD5E1',
    },
  },
  'tokyo-night': {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    isLight: false,
    windowBg: '#1A1B26',
    chromeBg: '#16161E',
    chromeBorder: '#292E42',
    titleText: '#787C99',
    lineNumberText: '#4B526D',
    activeLineBg: 'rgba(122, 162, 247, 0.1)',
    cursorColor: '#7AA2F7',
    selectionAccent: '#7AA2F7',
    tokens: {
      plain: '#C0CAF5',
      keyword: '#BB9AF7',
      string: '#9ECE6A',
      comment: '#565F89',
      number: '#FF9E64',
      decorator: '#F7768E',
      function: '#7AA2F7',
      type: '#2AC3DE',
      operator: '#89DDFF',
      punctuation: '#A9B1D6',
    },
  },
  nord: {
    id: 'nord',
    label: 'Nord Arctic',
    isLight: false,
    windowBg: '#2E3440',
    chromeBg: '#272C36',
    chromeBorder: '#3B4252',
    titleText: '#9AA5B8',
    lineNumberText: '#616E88',
    activeLineBg: 'rgba(136, 192, 208, 0.1)',
    cursorColor: '#88C0D0',
    selectionAccent: '#88C0D0',
    tokens: {
      plain: '#D8DEE9',
      keyword: '#81A1C1',
      string: '#A3BE8C',
      comment: '#6C7A96',
      number: '#B48EAD',
      decorator: '#D08770',
      function: '#88C0D0',
      type: '#8FBCBB',
      operator: '#81A1C1',
      punctuation: '#ECEFF4',
    },
  },
  catppuccin: {
    id: 'catppuccin',
    label: 'Catppuccin Mocha',
    isLight: false,
    windowBg: '#1E1E2E',
    chromeBg: '#181825',
    chromeBorder: '#313244',
    titleText: '#9399B2',
    lineNumberText: '#585B70',
    activeLineBg: 'rgba(137, 180, 250, 0.09)',
    cursorColor: '#F5C2E7',
    selectionAccent: '#CBA6F7',
    tokens: {
      plain: '#CDD6F4',
      keyword: '#CBA6F7',
      string: '#A6E3A1',
      comment: '#6C7086',
      number: '#FAB387',
      decorator: '#F38BA8',
      function: '#89B4FA',
      type: '#F9E2AF',
      operator: '#89DCEB',
      punctuation: '#BAC2DE',
    },
  },
  monokai: {
    id: 'monokai',
    label: 'Monokai Pro',
    isLight: false,
    windowBg: '#221F22',
    chromeBg: '#1B181B',
    chromeBorder: '#363236',
    titleText: '#939293',
    lineNumberText: '#5B595C',
    activeLineBg: 'rgba(255, 216, 102, 0.08)',
    cursorColor: '#FFD866',
    selectionAccent: '#FFD866',
    tokens: {
      plain: '#FCFCFA',
      keyword: '#FF6188',
      string: '#FFD866',
      comment: '#727072',
      number: '#AB9DF2',
      decorator: '#FC9867',
      function: '#A9DC76',
      type: '#78DCE8',
      operator: '#FF6188',
      punctuation: '#C1C0C0',
    },
  },
  'light-paper': {
    id: 'light-paper',
    label: 'Studio Paper',
    isLight: true,
    windowBg: '#FFFFFF',
    chromeBg: '#F4F6F9',
    chromeBorder: '#E2E8F0',
    titleText: '#475569',
    lineNumberText: '#94A3B8',
    activeLineBg: 'rgba(14, 165, 233, 0.08)',
    cursorColor: '#0284C7',
    selectionAccent: '#0284C7',
    tokens: {
      plain: '#1E293B',
      keyword: '#0369A1',
      string: '#15803D',
      comment: '#64748B',
      number: '#B45309',
      decorator: '#BE185D',
      function: '#1D4ED8',
      type: '#6D28D9',
      operator: '#475569',
      punctuation: '#334155',
    },
  },
};

const KEYWORDS: Record<SupportedLanguage, Set<string>> = {
  python: new Set([
    'from', 'import', 'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while',
    'in', 'not', 'and', 'or', 'is', 'None', 'True', 'False', 'async', 'await', 'with',
    'as', 'try', 'except', 'finally', 'raise', 'yield', 'lambda', 'pass', 'break', 'continue',
  ]),
  typescript: new Set([
    'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
    'for', 'while', 'switch', 'case', 'default', 'new', 'class', 'extends', 'implements',
    'interface', 'type', 'enum', 'async', 'await', 'try', 'catch', 'finally', 'throw',
    'true', 'false', 'null', 'undefined', 'typeof', 'keyof', 'readonly', 'as',
  ]),
  javascript: new Set([
    'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
    'for', 'while', 'switch', 'case', 'default', 'new', 'class', 'extends', 'async', 'await',
    'try', 'catch', 'finally', 'throw', 'true', 'false', 'null', 'undefined', 'typeof', 'in', 'of',
  ]),
  rust: new Set([
    'use', 'fn', 'let', 'mut', 'pub', 'struct', 'enum', 'impl', 'trait', 'match', 'if',
    'else', 'for', 'in', 'while', 'loop', 'return', 'async', 'await', 'move', 'where',
    'mod', 'crate', 'true', 'false', 'Ok', 'Err', 'Some', 'None', 'Self', 'const',
  ]),
  go: new Set([
    'package', 'import', 'func', 'var', 'const', 'type', 'struct', 'interface', 'map',
    'chan', 'go', 'defer', 'return', 'if', 'else', 'for', 'range', 'switch', 'case',
    'default', 'select', 'true', 'false', 'nil', 'make', 'new', 'len',
  ]),
  bash: new Set([
    'if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'case',
    'esac', 'function', 'export', 'local', 'return', 'echo', 'cd', 'ls', 'npm', 'python', 'curl', 'git',
  ]),
  json: new Set(['true', 'false', 'null']),
};

const BUILTIN_TYPES = new Set([
  'str', 'int', 'float', 'bool', 'list', 'dict', 'set', 'tuple', 'Any', 'Optional',
  'string', 'number', 'boolean', 'void', 'Promise', 'Record', 'Array', 'Result',
  'Duration', 'String', 'Vec', 'Option', 'i32', 'i64', 'u32', 'u64', 'f64', 'usize',
  'Client', 'WaitGroup', 'error', 'Error', 'FastAPI',
]);

export function detectLanguage(filename: string, code: string): SupportedLanguage {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.rs')) return 'rust';
  if (lower.endsWith('.go')) return 'go';
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'bash';
  if (lower.endsWith('.json')) return 'json';

  if (/\bdef\s+\w+\s*\(/.test(code) || /\bfrom\s+\w+\s+import\b/.test(code)) return 'python';
  if (/\bpackage\s+main\b/.test(code) || /\bfunc\s+\w+\(/.test(code)) return 'go';
  if (/\bfn\s+main\s*\(/.test(code) || /\bimpl\b/.test(code)) return 'rust';
  if (/\binterface\s+\w+/.test(code) || /:\s*(string|number|boolean|T)\b/.test(code)) return 'typescript';
  if (/^\s*\{[\s\S]*\}\s*$/.test(code) && /"[\w-]+"\s*:/.test(code)) return 'json';
  if (/\b(const|let|export|function)\b/.test(code)) return 'javascript';
  return 'python';
}

export function tokenizeLine(line: string, lang: SupportedLanguage): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const kw = KEYWORDS[lang] ?? KEYWORDS.python;
  const n = line.length;
  let i = 0;

  const push = (kind: TokenKind, start: number, end: number) => {
    if (end > start) {
      tokens.push({ kind, text: line.slice(start, end), start, end });
    }
  };

  while (i < n) {
    const ch = line[i];
    const next = line[i + 1] ?? '';

    // Comments
    if ((lang === 'python' || lang === 'bash') && ch === '#') {
      push('comment', i, n);
      break;
    }
    if (lang === 'rust' && ch === '#' && next === '[') {
      let end = i + 2;
      while (end < n && line[end] !== ']') end++;
      push('decorator', i, Math.min(end + 1, n));
      i = Math.min(end + 1, n);
      continue;
    }
    if (
      (lang === 'typescript' || lang === 'javascript' || lang === 'rust' || lang === 'go') &&
      ch === '/' &&
      next === '/'
    ) {
      push('comment', i, n);
      break;
    }

    // Decorators (Python / TS)
    if (ch === '@' && (lang === 'python' || lang === 'typescript')) {
      let end = i + 1;
      while (end < n && /[\w.]/.test(line[end])) end++;
      push('decorator', i, end);
      i = end;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let end = i + 1;
      while (end < n) {
        if (line[end] === '\\') {
          end += 2;
          continue;
        }
        if (line[end] === quote) {
          end++;
          break;
        }
        end++;
      }
      // Check JSON object key styling
      if (lang === 'json' && quote === '"') {
        let peek = end;
        while (peek < n && line[peek] === ' ') peek++;
        if (line[peek] === ':') {
          push('function', i, end);
          i = end;
          continue;
        }
      }
      push('string', i, Math.min(end, n));
      i = Math.min(end, n);
      continue;
    }

    // f-string prefix
    if (lang === 'python' && (ch === 'f' || ch === 'r' || ch === 'b') && (next === '"' || next === "'")) {
      const quote = next;
      let end = i + 2;
      while (end < n) {
        if (line[end] === '\\') {
          end += 2;
          continue;
        }
        if (line[end] === quote) {
          end++;
          break;
        }
        end++;
      }
      push('string', i, Math.min(end, n));
      i = Math.min(end, n);
      continue;
    }

    // Numbers
    if (/\d/.test(ch) && (i === 0 || !/\w/.test(line[i - 1]))) {
      let end = i + 1;
      while (end < n && /[\d._xXbBoOa-fA-F]/.test(line[end])) end++;
      push('number', i, end);
      i = end;
      continue;
    }

    // Identifiers / Keywords / Functions / Types
    if (/[A-Za-z_]/.test(ch)) {
      let end = i + 1;
      while (end < n && /[\w]/.test(line[end])) end++;
      const word = line.slice(i, end);

      let kind: TokenKind = 'plain';
      if (kw.has(word)) {
        kind = 'keyword';
      } else if (BUILTIN_TYPES.has(word) || (/^[A-Z][a-zA-Z0-9]*$/.test(word) && word.length > 1)) {
        kind = 'type';
      } else {
        let peek = end;
        while (peek < n && line[peek] === ' ') peek++;
        if (line[peek] === '(' || line[peek] === '!') {
          kind = 'function';
        }
      }
      push(kind, i, end);
      i = end;
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      let end = i + 1;
      while (end < n && /\s/.test(line[end])) end++;
      push('plain', i, end);
      i = end;
      continue;
    }

    // Operators
    if (/[=+\-*/<>!&|?:~^%]/.test(ch)) {
      push('operator', i, i + 1);
      i++;
      continue;
    }

    // Punctuation
    push('punctuation', i, i + 1);
    i++;
  }

  return tokens;
}

export function getExtensionForLanguage(lang: SupportedLanguage): string {
  switch (lang) {
    case 'python': return 'main.py';
    case 'typescript': return 'index.ts';
    case 'javascript': return 'app.js';
    case 'rust': return 'main.rs';
    case 'go': return 'main.go';
    case 'bash': return 'script.sh';
    case 'json': return 'config.json';
  }
}

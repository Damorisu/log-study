// 외부 라이브러리 없이 19개 언어의 코드를 이스케이프된 HTML로 강조하는 문법 강조기.

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

const ALIASES = Object.assign(Object.create(null), {
  rust: 'rust', rs: 'rust',
  javascript: 'javascript', js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  typescript: 'typescript', ts: 'typescript', mts: 'typescript', cts: 'typescript', tsx: 'typescript',
  python: 'python', py: 'python', py3: 'python', pyw: 'python',
  c: 'c', h: 'c',
  cpp: 'cpp', 'c++': 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp',
  java: 'java',
  kotlin: 'kotlin', kt: 'kotlin', kts: 'kotlin',
  go: 'go', golang: 'go',
  sql: 'sql', postgres: 'sql', postgresql: 'sql', psql: 'sql', sqlite: 'sql', mysql: 'sql',
  shell: 'shell', sh: 'shell', bash: 'shell', zsh: 'shell', console: 'shell', terminal: 'shell', fish: 'shell',
  json: 'json', jsonc: 'json',
  yaml: 'yaml', yml: 'yaml',
  toml: 'toml',
  html: 'html', htm: 'html', xml: 'html', svg: 'html', xhtml: 'html',
  css: 'css', scss: 'css', less: 'css',
  markdown: 'markdown', md: 'markdown', mkd: 'markdown',
  diff: 'diff', patch: 'diff',
  dockerfile: 'dockerfile', docker: 'dockerfile',
});

const LABELS = Object.assign(Object.create(null), {
  rust: 'Rust',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  c: 'C',
  cpp: 'C++',
  java: 'Java',
  kotlin: 'Kotlin',
  go: 'Go',
  sql: 'SQL',
  shell: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  toml: 'TOML',
  html: 'HTML',
  css: 'CSS',
  markdown: 'Markdown',
  diff: 'Diff',
  dockerfile: 'Dockerfile',
});

export function normalizeLang(lang) {
  if (typeof lang !== 'string') return '';
  return ALIASES[lang.trim().toLowerCase()] || '';
}

export function langLabel(lang) {
  const norm = normalizeLang(lang);
  return norm ? LABELS[norm] : '';
}

const isDigit = (c) => c >= 48 && c <= 57;
const isHex = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
const isUpper = (c) => c >= 65 && c <= 90;
const isLower = (c) => c >= 97 && c <= 122;
const isAlpha = (c) => isUpper(c) || isLower(c);
const isIdentStart = (c, dollar) => isAlpha(c) || c === 95 || (dollar && c === 36);
const isIdentPart = (c, dollar) => isAlpha(c) || isDigit(c) || c === 95 || (dollar && c === 36);
const isSpace = (c) => c === 32 || c === 9;
const isWS = (c) => c === 32 || c === 9 || c === 10 || c === 13;

function pushSpan(out, cls, text) {
  if (!text.includes('\n')) {
    out.push(`<span class="${cls}">${escapeHTML(text)}</span>`);
    return;
  }
  const lines = text.split('\n');
  for (let k = 0; k < lines.length; k++) {
    if (k > 0) out.push('\n');
    if (lines[k].length) out.push(`<span class="${cls}">${escapeHTML(lines[k])}</span>`);
  }
}

function createEmitter(src) {
  const out = [];
  let from = 0;
  return {
    token(cls, start, end) {
      if (start < from) start = from;
      if (start > from) out.push(escapeHTML(src.slice(from, start)));
      if (end > start) pushSpan(out, cls, src.slice(start, end));
      if (end > from) from = end;
    },
    raw(start, end, html) {
      if (start < from) start = from;
      if (start > from) out.push(escapeHTML(src.slice(from, start)));
      out.push(html);
      if (end > from) from = end;
    },
    done() {
      if (src.length > from) out.push(escapeHTML(src.slice(from)));
      return out.join('');
    },
  };
}

const RUST_NUM_SUFFIXES = [
  'usize', 'isize', 'u128', 'i128', 'u64', 'i64', 'f64', 'u32', 'i32', 'f32', 'u16', 'i16', 'u8', 'i8',
];

function scanNumber(src, i, suffixMode, dollar) {
  const len = src.length;
  let j = i;
  const c0 = src.charCodeAt(j);

  if (c0 === 48 && j + 1 < len) {
    const c1 = src.charCodeAt(j + 1);
    if ((c1 === 120 || c1 === 88) && j + 2 < len && (isHex(src.charCodeAt(j + 2)) || src.charCodeAt(j + 2) === 95)) {
      j += 2;
      while (j < len && (isHex(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
      if (j < len && src.charCodeAt(j) === 46 && isHex(src.charCodeAt(j + 1))) {
        j++;
        while (j < len && (isHex(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
      }
      if (j < len && (src.charCodeAt(j) === 112 || src.charCodeAt(j) === 80)) {
        let k = j + 1;
        if (k < len && (src.charCodeAt(k) === 43 || src.charCodeAt(k) === 45)) k++;
        if (k < len && isDigit(src.charCodeAt(k))) {
          j = k;
          while (j < len && (isDigit(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
        }
      }
    } else if ((c1 === 98 || c1 === 66) && j + 2 < len && (src.charCodeAt(j + 2) === 48 || src.charCodeAt(j + 2) === 49 || src.charCodeAt(j + 2) === 95)) {
      j += 2;
      while (j < len && (src.charCodeAt(j) === 48 || src.charCodeAt(j) === 49 || src.charCodeAt(j) === 95)) j++;
    } else if ((c1 === 111 || c1 === 79) && j + 2 < len && ((src.charCodeAt(j + 2) >= 48 && src.charCodeAt(j + 2) <= 55) || src.charCodeAt(j + 2) === 95)) {
      j += 2;
      while (j < len && ((src.charCodeAt(j) >= 48 && src.charCodeAt(j) <= 55) || src.charCodeAt(j) === 95)) j++;
    }
  }

  if (j === i) {
    if (c0 === 46) {
      j++;
      while (j < len && (isDigit(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
    } else {
      while (j < len && (isDigit(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
      if (j < len && src.charCodeAt(j) === 46 && isDigit(src.charCodeAt(j + 1))) {
        j++;
        while (j < len && (isDigit(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
      }
    }
    if (j < len && (src.charCodeAt(j) === 101 || src.charCodeAt(j) === 69)) {
      let k = j + 1;
      if (k < len && (src.charCodeAt(k) === 43 || src.charCodeAt(k) === 45)) k++;
      if (k < len && isDigit(src.charCodeAt(k))) {
        j = k;
        while (j < len && (isDigit(src.charCodeAt(j)) || src.charCodeAt(j) === 95)) j++;
      }
    }
  }

  if (suffixMode && j < len) {
    if (suffixMode === 'rust') {
      const tail = src.slice(j, j + 6);
      for (const sfx of RUST_NUM_SUFFIXES) {
        if (tail.startsWith(sfx) && !isIdentPart(src.charCodeAt(j + sfx.length), false)) {
          j += sfx.length;
          break;
        }
      }
    } else if (suffixMode === 'js') {
      if (src.charCodeAt(j) === 110 && !isIdentPart(src.charCodeAt(j + 1), dollar)) j++;
    } else if (suffixMode === 'py') {
      const ch = src.charCodeAt(j);
      if ((ch === 106 || ch === 74) && !isIdentPart(src.charCodeAt(j + 1), false)) j++;
    } else if (suffixMode === 'go') {
      if (src.charCodeAt(j) === 105 && !isIdentPart(src.charCodeAt(j + 1), false)) j++;
    } else if (suffixMode === 'c' || suffixMode === 'jvm') {
      let k = j;
      while (k < len && k - j < 3) {
        const ch = src.charCodeAt(k);
        if (ch === 117 || ch === 85 || ch === 108 || ch === 76 || ch === 102 || ch === 70 || (suffixMode === 'jvm' && (ch === 100 || ch === 68))) k++;
        else break;
      }
      if (k > j && !isIdentPart(src.charCodeAt(k), dollar)) j = k;
    }
  }

  return j;
}

function scanQuoted(src, i, quote, multiline, noEscape) {
  const len = src.length;
  let j = i + 1;
  while (j < len) {
    const c = src.charCodeAt(j);
    if (!noEscape && c === 92) {
      j = Math.min(j + 2, len);
      continue;
    }
    if (c === quote) return j + 1;
    if (!multiline && (c === 10 || c === 13)) return j;
    j++;
  }
  return len;
}

function scanTripleQuoted(src, i, quote, noEscape) {
  const len = src.length;
  let j = i + 3;
  while (j < len) {
    const c = src.charCodeAt(j);
    if (!noEscape && c === 92) {
      j = Math.min(j + 2, len);
      continue;
    }
    if (c === quote && src.charCodeAt(j + 1) === quote && src.charCodeAt(j + 2) === quote) {
      return j + 3;
    }
    j++;
  }
  return len;
}

function scanSqlSingleQuote(src, i, backslashEscape) {
  const len = src.length;
  let j = i + 1;
  while (j < len) {
    const c = src.charCodeAt(j);
    if (backslashEscape && c === 92) {
      j = Math.min(j + 2, len);
      continue;
    }
    if (c === 39) {
      if (src.charCodeAt(j + 1) === 39) {
        j += 2;
        continue;
      }
      return j + 1;
    }
    j++;
  }
  return len;
}

function scanRustChar(src, i) {
  const len = src.length;
  if (i + 2 >= len) return -1;
  const c1 = src.charCodeAt(i + 1);
  if (c1 === 39 || c1 === 10 || c1 === 13) return -1;
  if (c1 === 92) {
    if (i + 3 >= len) return -1;
    const c2 = src.charCodeAt(i + 2);
    if (c2 === 117 && src.charCodeAt(i + 3) === 123) {
      let k = i + 4;
      while (k < len && (isHex(src.charCodeAt(k)) || src.charCodeAt(k) === 95)) k++;
      if (src.charCodeAt(k) === 125 && src.charCodeAt(k + 1) === 39) return k + 2;
      return -1;
    }
    if (c2 === 120 && isHex(src.charCodeAt(i + 3)) && isHex(src.charCodeAt(i + 4)) && src.charCodeAt(i + 5) === 39) {
      return i + 6;
    }
    if (src.charCodeAt(i + 3) === 39) return i + 4;
    return -1;
  }
  if (c1 >= 0xd800 && c1 <= 0xdbff && i + 3 < len && src.charCodeAt(i + 3) === 39) return i + 4;
  if (src.charCodeAt(i + 2) === 39) return i + 3;
  return -1;
}

function isCapitalizedType(word) {
  if (!isUpper(word.charCodeAt(0))) return false;
  if (word.length === 1) return true;
  for (let k = 1; k < word.length; k++) {
    if (isLower(word.charCodeAt(k))) return true;
  }
  return false;
}

const wordSet = (s) => new Set(s.split(' '));

const JS_KW = 'async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield';
const C_KW = 'auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Alignas _Alignof _Atomic _Bool _Complex _Generic _Imaginary _Noreturn _Static_assert _Thread_local';
const C_TYPES = 'void char short int long float double bool signed unsigned size_t ssize_t ptrdiff_t intptr_t uintptr_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t wchar_t char8_t char16_t char32_t FILE';

const CODE_LANGS = {
  rust: {
    keywords: wordSet('as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self static struct super trait type union unsafe use where while yield macro_rules'),
    literals: wordSet('true false None'),
    types: wordSet('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str Self'),
    lineComment: '//',
    blockComment: true,
    nestedBlockComment: true,
    singleQuote: 'rust-char',
    doubleQuote: 'multiline',
    rust: true,
    suffix: 'rust',
  },
  javascript: {
    keywords: wordSet(JS_KW),
    literals: wordSet('true false null undefined NaN Infinity'),
    types: new Set(),
    dollarIdent: true,
    lineComment: '//',
    blockComment: true,
    backtick: 'template',
    decorator: true,
    regex: true,
    suffix: 'js',
  },
  typescript: {
    keywords: wordSet(`${JS_KW} abstract as asserts declare enum implements infer interface is keyof module namespace override private protected public readonly satisfies type unique`),
    literals: wordSet('true false null undefined NaN Infinity'),
    types: wordSet('string number boolean void never unknown any object symbol bigint'),
    dollarIdent: true,
    lineComment: '//',
    blockComment: true,
    backtick: 'template',
    decorator: true,
    regex: true,
    suffix: 'js',
  },
  python: {
    keywords: wordSet('and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return self try while with yield'),
    literals: wordSet('True False None'),
    types: wordSet('int float str bool bytes bytearray list dict set frozenset tuple object type complex range slice memoryview'),
    lineComment: '#',
    tripleDouble: true,
    tripleSingle: true,
    pyPrefix: true,
    decorator: true,
    suffix: 'py',
  },
  c: {
    keywords: wordSet(C_KW),
    literals: wordSet('true false NULL'),
    types: wordSet(C_TYPES),
    lineComment: '//',
    blockComment: true,
    cPreproc: true,
    suffix: 'c',
  },
  cpp: {
    keywords: wordSet(`${C_KW} alignas alignof and and_eq asm bitand bitor catch class co_await co_return co_yield compl concept consteval constexpr constinit const_cast decltype delete dynamic_cast explicit export final friend mutable namespace new noexcept not not_eq operator or or_eq override private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw try typeid typename using virtual xor xor_eq`),
    literals: wordSet('true false nullptr NULL'),
    types: wordSet(`${C_TYPES} string wstring string_view vector map unordered_map set unordered_set pair tuple optional variant unique_ptr shared_ptr weak_ptr span array deque list queue stack`),
    lineComment: '//',
    blockComment: true,
    cPreproc: true,
    cpp: true,
    suffix: 'c',
  },
  java: {
    keywords: wordSet('abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package permits private protected public record return sealed static strictfp super switch synchronized this throw throws transient try var volatile while yield'),
    literals: wordSet('true false null'),
    types: wordSet('boolean byte short int long float double char void'),
    dollarIdent: true,
    lineComment: '//',
    blockComment: true,
    tripleDouble: true,
    decorator: true,
    suffix: 'jvm',
  },
  kotlin: {
    keywords: wordSet('abstract actual annotation as break by catch class companion const constructor continue crossinline data do else enum expect external final finally for fun if import in infix init inline inner interface internal is lateinit noinline object open operator out override package private protected public reified return sealed super suspend tailrec this throw try typealias typeof val var vararg when where while'),
    literals: wordSet('true false null'),
    types: new Set(),
    lineComment: '//',
    blockComment: true,
    nestedBlockComment: true,
    tripleDouble: true,
    tripleDoubleNoEscape: true,
    decorator: true,
    suffix: 'jvm',
  },
  go: {
    keywords: wordSet('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var'),
    literals: wordSet('true false nil iota'),
    types: wordSet('bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable'),
    lineComment: '//',
    blockComment: true,
    backtick: 'raw',
    suffix: 'go',
  },
  sql: {
    keywords: wordSet('select from where insert into values update set delete create alter drop table index view trigger function procedure database schema sequence type extension if exists not and or in is like ilike similar between case when then else end as on using join inner left right full outer cross natural lateral union intersect except all distinct order by asc desc nulls first last group having limit offset fetch next rows only with recursive returning conflict do nothing primary key foreign references unique check default constraint cascade restrict begin commit rollback transaction savepoint grant revoke explain analyze vacuum truncate replace over partition window filter within cast collate generated always stored add column rename to temp temporary unlogged for share nowait skip locked any some each row before after instead of declare returns language plpgsql sql immutable stable volatile strict'),
    literals: wordSet('true false null unknown'),
    types: wordSet('int int2 int4 int8 integer tinyint smallint mediumint bigint serial smallserial bigserial float float4 float8 real double numeric decimal money char character varchar nchar nvarchar text citext clob blob bytea binary varbinary bool boolean bit date time timetz timestamp timestamptz interval uuid json jsonb xml inet cidr macaddr array enum'),
    ci: true,
    lineComment: '--',
    blockComment: true,
    singleQuote: 'sql',
    doubleQuote: 'sql-ident',
    backtick: 'ident',
    sqlDollar: true,
  },
};

const FUNC_DECL_KW = wordSet('fn def function func fun');
const TYPE_DECL_KW = wordSet('class struct enum trait interface type extends implements new union');
const REGEX_KW = wordSet('return case throw in of typeof void delete new yield await else do');
const PY_PREFIXES_1 = new Set(['r', 'b', 'f', 'u']);
const PY_PREFIXES_2 = new Set(['rb', 'br', 'rf', 'fr']);

function scanCode(src, cfg) {
  const len = src.length;
  const emit = createEmitter(src);
  const tplStack = [];
  let i = 0;
  let canRegex = true;
  let lineStart = true;
  let afterDot = false;
  let prevKw = '';

  function scanTemplateChunk(start, hasOpeningTick) {
    let p = hasOpeningTick ? start + 1 : start;
    while (p < len) {
      const ch = src.charCodeAt(p);
      if (ch === 92) {
        p = Math.min(p + 2, len);
        continue;
      }
      if (ch === 96) {
        p++;
        emit.token('hl-s', start, p);
        canRegex = false;
        afterDot = false;
        prevKw = '';
        lineStart = false;
        i = p;
        return;
      }
      if (ch === 36 && src.charCodeAt(p + 1) === 123) {
        if (p > start) emit.token('hl-s', start, p);
        i = p + 2;
        tplStack.push(0);
        canRegex = true;
        afterDot = false;
        prevKw = '';
        lineStart = false;
        return;
      }
      p++;
    }
    if (p > start) emit.token('hl-s', start, p);
    i = p;
  }

  while (i < len) {
    const c = src.charCodeAt(i);

    if (c === 10 || c === 13) {
      lineStart = true;
      afterDot = false;
      prevKw = '';
      i++;
      continue;
    }
    if (isSpace(c)) {
      i++;
      continue;
    }

    if (cfg.lineComment === '//' && c === 47 && src.charCodeAt(i + 1) === 47) {
      let j = i + 2;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      lineStart = false;
      continue;
    }
    if (cfg.lineComment === '#' && c === 35) {
      let j = i + 1;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      lineStart = false;
      continue;
    }
    if (cfg.lineComment === '--' && c === 45 && src.charCodeAt(i + 1) === 45) {
      let j = i + 2;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      lineStart = false;
      continue;
    }
    if (cfg.blockComment && c === 47 && src.charCodeAt(i + 1) === 42) {
      let j;
      if (cfg.nestedBlockComment) {
        let depth = 1;
        j = i + 2;
        while (j < len && depth > 0) {
          if (src.charCodeAt(j) === 47 && src.charCodeAt(j + 1) === 42) {
            depth++;
            j += 2;
          } else if (src.charCodeAt(j) === 42 && src.charCodeAt(j + 1) === 47) {
            depth--;
            j += 2;
          } else {
            j++;
          }
        }
      } else {
        const end = src.indexOf('*/', i + 2);
        j = end === -1 ? len : end + 2;
      }
      emit.token('hl-c', i, j);
      i = j;
      lineStart = false;
      continue;
    }

    if (cfg.cPreproc && lineStart && c === 35) {
      let j = i + 1;
      while (j < len && isSpace(src.charCodeAt(j))) j++;
      let k = j;
      while (k < len && isAlpha(src.charCodeAt(k))) k++;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      if (k > j) {
        const dir = src.slice(j, k);
        emit.token('hl-m', i, k);
        i = k;
        if (dir === 'include' || dir === 'include_next') {
          let s = i;
          while (s < len && isSpace(src.charCodeAt(s))) s++;
          if (src.charCodeAt(s) === 60) {
            let e = s + 1;
            while (e < len && src.charCodeAt(e) !== 62 && src.charCodeAt(e) !== 10 && src.charCodeAt(e) !== 13) e++;
            if (src.charCodeAt(e) === 62) {
              emit.token('hl-s', s, e + 1);
              i = e + 1;
            }
          }
        }
        continue;
      }
      i++;
      continue;
    }

    if (cfg.rust && c === 35) {
      const c1 = src.charCodeAt(i + 1);
      if (c1 === 91 || (c1 === 33 && src.charCodeAt(i + 2) === 91)) {
        let j = c1 === 33 ? i + 3 : i + 2;
        let depth = 1;
        while (j < len && depth > 0) {
          const ch = src.charCodeAt(j);
          if (ch === 34) {
            j = scanQuoted(src, j, 34, true, false);
          } else if (ch === 91) {
            depth++;
            j++;
          } else if (ch === 93) {
            depth--;
            j++;
          } else {
            j++;
          }
        }
        emit.token('hl-m', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
    }

    if (cfg.decorator && c === 64 && (i === 0 || !isIdentPart(src.charCodeAt(i - 1), cfg.dollarIdent)) && isIdentStart(src.charCodeAt(i + 1), cfg.dollarIdent)) {
      let j = i + 1;
      while (j < len) {
        while (j < len && isIdentPart(src.charCodeAt(j), cfg.dollarIdent)) j++;
        if (src.charCodeAt(j) === 46 && isIdentStart(src.charCodeAt(j + 1), cfg.dollarIdent)) j++;
        else break;
      }
      emit.token('hl-m', i, j);
      i = j;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      continue;
    }

    if (cfg.sqlDollar) {
      if (c === 36) {
        if (isDigit(src.charCodeAt(i + 1))) {
          let j = i + 2;
          while (j < len && isDigit(src.charCodeAt(j))) j++;
          emit.token('hl-v', i, j);
          i = j;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
        let k = i + 1;
        if (k < len && isIdentStart(src.charCodeAt(k), false)) {
          while (k < len && isIdentPart(src.charCodeAt(k), false)) k++;
        }
        if (k < len && src.charCodeAt(k) === 36) {
          const tag = src.slice(i, k + 1);
          const end = src.indexOf(tag, k + 1);
          const j = end === -1 ? len : end + tag.length;
          emit.token('hl-s', i, j);
          i = j;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
      }
      if (c === 58 && src.charCodeAt(i + 1) !== 58 && (i === 0 || src.charCodeAt(i - 1) !== 58) && isIdentStart(src.charCodeAt(i + 1), false)) {
        let j = i + 2;
        while (j < len && isIdentPart(src.charCodeAt(j), false)) j++;
        emit.token('hl-v', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
      if ((c === 101 || c === 69) && src.charCodeAt(i + 1) === 39) {
        const j = scanSqlSingleQuote(src, i + 1, true);
        emit.token('hl-s', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
    }

    if (cfg.rust && (c === 114 || c === 98 || c === 99)) {
      const c1 = src.charCodeAt(i + 1);
      if (c === 98 && c1 === 39) {
        const end = scanRustChar(src, i + 1);
        if (end > i) {
          emit.token('hl-s', i, end);
          i = end;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
      }
      if ((c === 98 || c === 99) && c1 === 34) {
        const j = scanQuoted(src, i + 1, 34, true, false);
        emit.token('hl-s', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
      const p = c === 114 ? i + 1 : ((c === 98 || c === 99) && c1 === 114 ? i + 2 : -1);
      if (p !== -1) {
        let q = p;
        while (q < len && src.charCodeAt(q) === 35) q++;
        if (src.charCodeAt(q) === 34) {
          const hashes = q - p;
          let j;
          if (hashes > len - q - 1) {
            j = len;
          } else {
            const close = `"${'#'.repeat(hashes)}`;
            const end = src.indexOf(close, q + 1);
            j = end === -1 ? len : end + close.length;
          }
          emit.token('hl-s', i, j);
          i = j;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
        if (c === 114 && q === p + 1 && isIdentStart(src.charCodeAt(q), false)) {
          let j = q + 1;
          while (j < len && isIdentPart(src.charCodeAt(j), false)) j++;
          i = j;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
      }
    }

    if (cfg.cpp && (c === 82 || c === 76 || c === 117 || c === 85)) {
      let p = i;
      if (c === 117 && src.charCodeAt(i + 1) === 56) p = i + 2;
      else if (c === 76 || c === 117 || c === 85) p = i + 1;
      if (src.charCodeAt(p) === 82 && src.charCodeAt(p + 1) === 34) {
        let lp = p + 2;
        while (lp < len && lp - (p + 2) <= 16) {
          const ch = src.charCodeAt(lp);
          if (ch === 40 || ch === 41 || ch === 92 || isWS(ch)) break;
          lp++;
        }
        if (src.charCodeAt(lp) === 40) {
          const close = `)${src.slice(p + 2, lp)}"`;
          const end = src.indexOf(close, lp + 1);
          const j = end === -1 ? len : end + close.length;
          emit.token('hl-s', i, j);
          i = j;
          lineStart = false;
          afterDot = false;
          prevKw = '';
          continue;
        }
      }
      if (p > i && (src.charCodeAt(p) === 34 || src.charCodeAt(p) === 39)) {
        const j = scanQuoted(src, p, src.charCodeAt(p), false, false);
        emit.token('hl-s', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
    }

    if (cfg.pyPrefix && isAlpha(c)) {
      let qPos = -1;
      const c1 = src.charCodeAt(i + 1);
      if ((c1 === 34 || c1 === 39) && PY_PREFIXES_1.has(src[i].toLowerCase())) {
        qPos = i + 1;
      } else if (i + 2 < len && (src.charCodeAt(i + 2) === 34 || src.charCodeAt(i + 2) === 39) && PY_PREFIXES_2.has(src.slice(i, i + 2).toLowerCase())) {
        qPos = i + 2;
      }
      if (qPos !== -1) {
        const q = src.charCodeAt(qPos);
        const isTriple = src.charCodeAt(qPos + 1) === q && src.charCodeAt(qPos + 2) === q;
        const j = isTriple ? scanTripleQuoted(src, qPos, q, false) : scanQuoted(src, qPos, q, false, false);
        emit.token('hl-s', i, j);
        i = j;
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
    }

    if (c === 34) {
      if (cfg.doubleQuote === 'sql-ident') {
        i = scanQuoted(src, i, 34, false, true);
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
      let j;
      if (cfg.tripleDouble && src.charCodeAt(i + 1) === 34 && src.charCodeAt(i + 2) === 34) {
        j = scanTripleQuoted(src, i, 34, !!cfg.tripleDoubleNoEscape);
      } else {
        j = scanQuoted(src, i, 34, cfg.doubleQuote === 'multiline', false);
      }
      emit.token('hl-s', i, j);
      i = j;
      canRegex = false;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      continue;
    }

    if (c === 39) {
      if (cfg.singleQuote === 'rust-char') {
        const end = scanRustChar(src, i);
        if (end > i) {
          emit.token('hl-s', i, end);
          i = end;
        } else if (isIdentStart(src.charCodeAt(i + 1), false)) {
          let j = i + 2;
          while (j < len && isIdentPart(src.charCodeAt(j), false)) j++;
          emit.token('hl-v', i, j);
          i = j;
        } else {
          i++;
        }
        lineStart = false;
        afterDot = false;
        prevKw = '';
        continue;
      }
      let j;
      if (cfg.singleQuote === 'sql') {
        j = scanSqlSingleQuote(src, i, false);
      } else if (cfg.tripleSingle && src.charCodeAt(i + 1) === 39 && src.charCodeAt(i + 2) === 39) {
        j = scanTripleQuoted(src, i, 39, false);
      } else {
        j = scanQuoted(src, i, 39, false, false);
      }
      emit.token('hl-s', i, j);
      i = j;
      canRegex = false;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      continue;
    }

    if (c === 96 && cfg.backtick) {
      if (cfg.backtick === 'template') {
        scanTemplateChunk(i, true);
        continue;
      }
      if (cfg.backtick === 'raw') {
        const j = scanQuoted(src, i, 96, true, true);
        emit.token('hl-s', i, j);
        i = j;
      } else {
        i = scanQuoted(src, i, 96, false, true);
      }
      canRegex = false;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      continue;
    }

    if (isDigit(c)) {
      const j = scanNumber(src, i, cfg.suffix, cfg.dollarIdent);
      emit.token('hl-n', i, j);
      i = j;
      canRegex = false;
      lineStart = false;
      afterDot = false;
      prevKw = '';
      continue;
    }

    if (isIdentStart(c, cfg.dollarIdent)) {
      let j = i + 1;
      while (j < len && isIdentPart(src.charCodeAt(j), cfg.dollarIdent)) j++;
      const word = src.slice(i, j);
      const key = cfg.ci ? word.toLowerCase() : word;
      let cls = '';
      let nextKw = '';
      let nextRegex = false;

      if (!afterDot && cfg.keywords.has(key)) {
        cls = 'hl-k';
        if (FUNC_DECL_KW.has(key)) nextKw = 'fn';
        else if (TYPE_DECL_KW.has(key)) nextKw = 'type';
        nextRegex = REGEX_KW.has(key);
      } else if (!afterDot && cfg.literals.has(key)) {
        cls = 'hl-b';
      } else if (cfg.types.has(key)) {
        cls = 'hl-t';
      } else if (prevKw === 'fn') {
        cls = 'hl-f';
      } else if (prevKw === 'type') {
        cls = 'hl-t';
      } else if (cfg.rust && src.charCodeAt(j) === 33 && src.charCodeAt(j + 1) !== 61) {
        cls = 'hl-f';
        j++;
      } else {
        let k = j;
        while (k < len && isSpace(src.charCodeAt(k))) k++;
        if (src.charCodeAt(k) === 40) cls = 'hl-f';
        else if (!cfg.ci && isCapitalizedType(word)) cls = 'hl-t';
      }

      if (cls) emit.token(cls, i, j);
      i = j;
      prevKw = nextKw;
      canRegex = nextRegex;
      afterDot = false;
      lineStart = false;
      continue;
    }

    if (c === 46) {
      const prev = i > 0 ? src.charCodeAt(i - 1) : 0;
      if (isDigit(src.charCodeAt(i + 1)) && !isIdentPart(prev, cfg.dollarIdent) && !isDigit(prev) && prev !== 46 && prev !== 41 && prev !== 93) {
        const j = scanNumber(src, i, cfg.suffix, cfg.dollarIdent);
        emit.token('hl-n', i, j);
        i = j;
        canRegex = false;
        afterDot = false;
      } else if (src.charCodeAt(i + 1) === 46) {
        while (i < len && src.charCodeAt(i) === 46) i++;
        canRegex = true;
        afterDot = false;
      } else {
        i++;
        canRegex = false;
        afterDot = true;
      }
      prevKw = '';
      lineStart = false;
      continue;
    }

    if (c === 123) {
      if (tplStack.length) tplStack[tplStack.length - 1]++;
      i++;
      canRegex = true;
      afterDot = false;
      prevKw = '';
      lineStart = false;
      continue;
    }

    if (c === 125) {
      if (tplStack.length) {
        if (tplStack[tplStack.length - 1] > 0) {
          tplStack[tplStack.length - 1]--;
          i++;
          canRegex = false;
          afterDot = false;
          prevKw = '';
          lineStart = false;
        } else {
          tplStack.pop();
          i++;
          scanTemplateChunk(i, false);
        }
        continue;
      }
      i++;
      canRegex = true;
      afterDot = false;
      prevKw = '';
      lineStart = false;
      continue;
    }

    if (c === 41 || c === 93) {
      i++;
      canRegex = false;
      afterDot = false;
      prevKw = '';
      lineStart = false;
      continue;
    }

    if ((c === 43 && src.charCodeAt(i + 1) === 43) || (c === 45 && src.charCodeAt(i + 1) === 45)) {
      i += 2;
      canRegex = false;
      afterDot = false;
      prevKw = '';
      lineStart = false;
      continue;
    }

    if (c === 47 && cfg.regex && canRegex) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len) {
        const rc = src.charCodeAt(j);
        if (rc === 10 || rc === 13) break;
        if (rc === 92) {
          j = Math.min(j + 2, len);
          continue;
        }
        if (rc === 91) inClass = true;
        else if (rc === 93) inClass = false;
        else if (rc === 47 && !inClass) {
          j++;
          closed = true;
          break;
        }
        j++;
      }
      if (closed) {
        while (j < len && isAlpha(src.charCodeAt(j))) j++;
        emit.token('hl-s', i, j);
        i = j;
        canRegex = false;
        afterDot = false;
        prevKw = '';
        lineStart = false;
        continue;
      }
    }

    i++;
    canRegex = true;
    afterDot = false;
    prevKw = '';
    lineStart = false;
  }

  return emit.done();
}

const SHELL_KW_KEEP_CMD = wordSet('if elif then else do while until time coproc !');
const SHELL_KW_ASSIGN = wordSet('export local readonly declare typeset');
const SHELL_KW = wordSet('for in case esac fi done function select return exit break continue unset shift source eval exec trap set');
const SHELL_MID_KW = wordSet('in do then done fi esac');

function scanShellVar(src, i, limit = src.length) {
  if (i + 1 >= limit) return -1;
  const c1 = src.charCodeAt(i + 1);
  if (c1 === 123) {
    let j = i + 2;
    let depth = 1;
    while (j < limit && depth > 0) {
      const ch = src.charCodeAt(j);
      if (ch === 92) {
        j = Math.min(j + 2, limit);
        continue;
      }
      if (ch === 123) depth++;
      else if (ch === 125) depth--;
      j++;
    }
    return j;
  }
  if (isIdentStart(c1, false)) {
    let j = i + 2;
    while (j < limit && isIdentPart(src.charCodeAt(j), false)) j++;
    return j;
  }
  if (isDigit(c1) || c1 === 63 || c1 === 35 || c1 === 64 || c1 === 42 || c1 === 36 || c1 === 33 || c1 === 45) {
    return i + 2;
  }
  return -1;
}

function scanShellDoubleQuote(src, i, emit, limit = src.length) {
  let seg = i;
  i++;
  while (i < limit) {
    const ch = src.charCodeAt(i);
    if (ch === 92) {
      i = Math.min(i + 2, limit);
      continue;
    }
    if (ch === 34) {
      i++;
      emit.token('hl-s', seg, i);
      return i;
    }
    if (ch === 36) {
      const vEnd = scanShellVar(src, i, limit);
      if (vEnd > i) {
        if (i > seg) emit.token('hl-s', seg, i);
        emit.token('hl-v', i, vEnd);
        i = vEnd;
        seg = i;
        continue;
      }
    }
    i++;
  }
  if (i > seg) emit.token('hl-s', seg, i);
  return i;
}

function isShellSep(c) {
  return isWS(c) || c === 124 || c === 38 || c === 59 || c === 40 || c === 41 || c === 60 || c === 62 || c === 34 || c === 39 || c === 96 || c === 36;
}

function isPlainNumber(s) {
  if (!s.length) return false;
  let dots = 0;
  for (let k = 0; k < s.length; k++) {
    const ch = s.charCodeAt(k);
    if (ch === 46) {
      dots++;
      if (dots > 1 || k === 0 || k === s.length - 1) return false;
    } else if (!isDigit(ch)) {
      return false;
    }
  }
  return true;
}

function scanShell(src) {
  const len = src.length;
  const emit = createEmitter(src);
  const heredocs = [];
  let i = 0;
  let cmdPos = true;
  let assignVal = false;
  let inBacktick = false;

  while (i < len) {
    const c = src.charCodeAt(i);

    if (c === 10) {
      i++;
      cmdPos = true;
      assignVal = false;
      for (const hd of heredocs) {
        if (i >= len) break;
        const bodyStart = i;
        let found = false;
        while (i < len) {
          const nl = src.indexOf('\n', i);
          const lineEnd = nl === -1 ? len : nl;
          const visEnd = lineEnd > i && src.charCodeAt(lineEnd - 1) === 13 ? lineEnd - 1 : lineEnd;
          let line = src.slice(i, visEnd);
          if (hd.stripTabs) line = line.replace(/^\t+/, '');
          if (line === hd.delim) {
            if (i > bodyStart) emit.token('hl-s', bodyStart, i);
            emit.token('hl-m', i, visEnd);
            i = nl === -1 ? len : nl + 1;
            found = true;
            break;
          }
          i = nl === -1 ? len : nl + 1;
        }
        if (!found && len > bodyStart) emit.token('hl-s', bodyStart, len);
      }
      heredocs.length = 0;
      continue;
    }

    if (c === 13 || isSpace(c)) {
      i++;
      continue;
    }

    if (c === 92 && (src.charCodeAt(i + 1) === 10 || (src.charCodeAt(i + 1) === 13 && src.charCodeAt(i + 2) === 10))) {
      i += src.charCodeAt(i + 1) === 13 ? 3 : 2;
      continue;
    }

    if (c === 35) {
      let j = i + 1;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }

    if (c === 39) {
      const j = scanQuoted(src, i, 39, true, true);
      emit.token('hl-s', i, j);
      i = j;
      cmdPos = false;
      continue;
    }

    if (c === 34) {
      i = scanShellDoubleQuote(src, i, emit);
      cmdPos = false;
      continue;
    }

    if (c === 96) {
      inBacktick = !inBacktick;
      cmdPos = inBacktick;
      i++;
      continue;
    }

    if (c === 36) {
      const c1 = src.charCodeAt(i + 1);
      if (c1 === 39) {
        const j = scanQuoted(src, i + 1, 39, true, false);
        emit.token('hl-s', i, j);
        i = j;
        cmdPos = false;
        continue;
      }
      if (c1 === 40) {
        if (src.charCodeAt(i + 2) === 40) {
          i += 3;
          cmdPos = false;
        } else {
          i += 2;
          cmdPos = true;
        }
        continue;
      }
      const vEnd = scanShellVar(src, i);
      if (vEnd > i) {
        emit.token('hl-v', i, vEnd);
        i = vEnd;
        cmdPos = false;
        continue;
      }
      i++;
      if (!isSpace(c1)) cmdPos = false;
      continue;
    }

    if ((c === 124 && (src.charCodeAt(i + 1) === 124 || src.charCodeAt(i + 1) === 38)) || (c === 38 && src.charCodeAt(i + 1) === 38)) {
      i += 2;
      cmdPos = true;
      assignVal = false;
      continue;
    }

    if (c === 124 || c === 59 || c === 38 || c === 40 || c === 123) {
      i++;
      cmdPos = true;
      assignVal = false;
      continue;
    }

    if (c === 41 || c === 125) {
      i++;
      cmdPos = false;
      continue;
    }

    if (c === 60 && src.charCodeAt(i + 1) === 60) {
      if (src.charCodeAt(i + 2) === 60) {
        i += 3;
        cmdPos = false;
        continue;
      }
      let j = i + 2;
      let stripTabs = false;
      if (src.charCodeAt(j) === 45) {
        stripTabs = true;
        j++;
      }
      while (j < len && isSpace(src.charCodeAt(j))) j++;
      const dStart = j;
      let delim = '';
      if (j < len && (src.charCodeAt(j) === 39 || src.charCodeAt(j) === 34)) {
        const q = src.charCodeAt(j);
        const dEnd = scanQuoted(src, j, q, false, q === 39);
        delim = src.slice(j + 1, dEnd - (src.charCodeAt(dEnd - 1) === q ? 1 : 0));
        j = dEnd;
      } else {
        while (j < len && !isShellSep(src.charCodeAt(j))) {
          if (src.charCodeAt(j) === 92 && j + 1 < len) {
            delim += src[j + 1];
            j += 2;
          } else {
            delim += src[j];
            j++;
          }
        }
      }
      if (delim) {
        heredocs.push({ delim, stripTabs });
        emit.token('hl-m', dStart, j);
      }
      i = j;
      cmdPos = false;
      continue;
    }

    if (c === 60 || c === 62) {
      i++;
      cmdPos = false;
      continue;
    }

    if ((cmdPos || assignVal) && isIdentStart(c, false)) {
      let nEnd = i + 1;
      while (nEnd < len && isIdentPart(src.charCodeAt(nEnd), false)) nEnd++;
      const eq = src.charCodeAt(nEnd) === 61 ? nEnd : (src.charCodeAt(nEnd) === 43 && src.charCodeAt(nEnd + 1) === 61 ? nEnd + 1 : -1);
      if (eq !== -1) {
        emit.token('hl-v', i, nEnd);
        i = eq + 1;
        while (i < len) {
          const vc = src.charCodeAt(i);
          if (isWS(vc) || vc === 124 || vc === 38 || vc === 59 || vc === 40 || vc === 41 || vc === 60 || vc === 62 || vc === 96) break;
          if (vc === 34) i = scanShellDoubleQuote(src, i, emit);
          else if (vc === 39) {
            const j = scanQuoted(src, i, 39, true, true);
            emit.token('hl-s', i, j);
            i = j;
          } else if (vc === 36) {
            const vEnd = scanShellVar(src, i);
            if (vEnd > i) {
              emit.token('hl-v', i, vEnd);
              i = vEnd;
            } else {
              i++;
            }
          } else if (vc === 92) {
            i = Math.min(i + 2, len);
          } else {
            const wStart = i;
            while (i < len && !isShellSep(src.charCodeAt(i)) && src.charCodeAt(i) !== 92) i++;
            if (i === wStart) i++;
            else if (isPlainNumber(src.slice(wStart, i))) emit.token('hl-n', wStart, i);
          }
        }
        continue;
      }
    }

    let j = i;
    while (j < len && !isShellSep(src.charCodeAt(j))) {
      if (src.charCodeAt(j) === 92) {
        j = Math.min(j + 2, len);
      } else {
        j++;
      }
    }
    if (j === i) {
      i++;
      continue;
    }

    const word = src.slice(i, j);
    if (cmdPos) {
      if (SHELL_KW_KEEP_CMD.has(word)) {
        emit.token('hl-k', i, j);
      } else if (SHELL_KW_ASSIGN.has(word)) {
        emit.token('hl-k', i, j);
        cmdPos = false;
        assignVal = true;
      } else if (SHELL_KW.has(word)) {
        emit.token('hl-k', i, j);
        cmdPos = false;
      } else {
        emit.token('hl-f', i, j);
        cmdPos = false;
      }
    } else if (SHELL_MID_KW.has(word)) {
      emit.token('hl-k', i, j);
      if (word === 'do' || word === 'then') cmdPos = true;
    } else if (word.length > 1 && word !== '--' && word.charCodeAt(0) === 45 && (isAlpha(word.charCodeAt(1)) || word.charCodeAt(1) === 45)) {
      const eq = word.indexOf('=');
      if (eq !== -1) {
        emit.token('hl-a', i, i + eq);
        const val = word.slice(eq + 1);
        if (isPlainNumber(val)) emit.token('hl-n', i + eq + 1, j);
      } else {
        emit.token('hl-a', i, j);
      }
    } else if (isPlainNumber(word)) {
      emit.token('hl-n', i, j);
    }
    i = j;
  }

  return emit.done();
}

function scanJSON(src) {
  const len = src.length;
  const emit = createEmitter(src);
  let i = 0;

  while (i < len) {
    const c = src.charCodeAt(i);
    if (isWS(c)) {
      i++;
      continue;
    }
    if (c === 47 && src.charCodeAt(i + 1) === 47) {
      let j = i + 2;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }
    if (c === 47 && src.charCodeAt(i + 1) === 42) {
      const end = src.indexOf('*/', i + 2);
      const j = end === -1 ? len : end + 2;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }
    if (c === 34) {
      const j = scanQuoted(src, i, 34, false, false);
      let k = j;
      while (k < len && isWS(src.charCodeAt(k))) k++;
      emit.token(src.charCodeAt(k) === 58 ? 'hl-a' : 'hl-s', i, j);
      i = j;
      continue;
    }
    if (isDigit(c) || (c === 45 && isDigit(src.charCodeAt(i + 1)))) {
      const j = scanNumber(src, c === 45 ? i + 1 : i, '', false);
      emit.token('hl-n', i, j);
      i = j;
      continue;
    }
    if (isAlpha(c)) {
      let j = i + 1;
      while (j < len && isAlpha(src.charCodeAt(j))) j++;
      const word = src.slice(i, j);
      if (word === 'true' || word === 'false' || word === 'null') emit.token('hl-b', i, j);
      i = j;
      continue;
    }
    i++;
  }

  return emit.done();
}

const YAML_BOOLS = wordSet('true false null ~ True False Null TRUE FALSE NULL yes no on off Yes No On Off YES NO ON OFF');

function isYamlNumber(s) {
  if (!s.length) return false;
  const low = s.toLowerCase();
  if (low === '.inf' || low === '+.inf' || low === '-.inf' || low === '.nan') return true;
  if (/^[+-]?(0[xX][0-9a-fA-F_]+|0[oO][0-7_]+|\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?)$/.test(s)) return true;
  if (/^\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?([Zz]|[+-]\d{2}:?\d{2})?)?$/.test(s)) return true;
  return false;
}

function scanYamlSingle(src, i, limit) {
  let j = i + 1;
  while (j < limit) {
    if (src.charCodeAt(j) === 39) {
      if (j + 1 < limit && src.charCodeAt(j + 1) === 39) {
        j += 2;
        continue;
      }
      return j + 1;
    }
    j++;
  }
  return limit;
}

function classifyYamlScalar(s) {
  if (YAML_BOOLS.has(s)) return 'hl-b';
  if (isYamlNumber(s)) return 'hl-n';
  return 'hl-s';
}

function scanYamlFlow(src, start, end, emit, state) {
  let p = start;
  while (p < end) {
    const c = src.charCodeAt(p);
    if (isSpace(c)) {
      p++;
      continue;
    }
    if (c === 35 && (p === start || isSpace(src.charCodeAt(p - 1)))) {
      emit.token('hl-c', p, end);
      return;
    }
    if (c === 91 || c === 123) {
      state.flowDepth++;
      p++;
      continue;
    }
    if (c === 93 || c === 125) {
      if (state.flowDepth > 0) state.flowDepth--;
      p++;
      continue;
    }
    if (c === 44 || c === 58) {
      p++;
      continue;
    }
    if (c === 34 || c === 39) {
      const j = c === 39 ? scanYamlSingle(src, p, end) : Math.min(scanQuoted(src, p, 34, false, false), end);
      let k = j;
      while (k < end && isSpace(src.charCodeAt(k))) k++;
      const isKey = k < end && src.charCodeAt(k) === 58 && (k + 1 >= end || isSpace(src.charCodeAt(k + 1)) || src.charCodeAt(k + 1) === 44 || src.charCodeAt(k + 1) === 125);
      emit.token(isKey ? 'hl-a' : 'hl-s', p, j);
      p = j;
      continue;
    }
    if ((c === 38 || c === 42 || c === 33) && p + 1 < end && !isSpace(src.charCodeAt(p + 1))) {
      let j = p + 1;
      while (j < end && !isSpace(src.charCodeAt(j)) && src.charCodeAt(j) !== 44 && src.charCodeAt(j) !== 93 && src.charCodeAt(j) !== 125) j++;
      emit.token(c === 33 ? 'hl-t' : 'hl-m', p, j);
      p = j;
      continue;
    }
    let j = p;
    while (j < end) {
      const ch = src.charCodeAt(j);
      if (ch === 44 || ch === 91 || ch === 93 || ch === 123 || ch === 125) break;
      if (ch === 58 && (j + 1 >= end || isSpace(src.charCodeAt(j + 1)) || src.charCodeAt(j + 1) === 44 || src.charCodeAt(j + 1) === 125)) break;
      if (ch === 35 && j > p && isSpace(src.charCodeAt(j - 1))) break;
      j++;
    }
    let tEnd = j;
    while (tEnd > p && isSpace(src.charCodeAt(tEnd - 1))) tEnd--;
    if (tEnd > p) {
      const isKey = j < end && src.charCodeAt(j) === 58;
      emit.token(isKey ? 'hl-a' : classifyYamlScalar(src.slice(p, tEnd)), p, tEnd);
    }
    p = j > p ? j : p + 1;
  }
}

function scanYAML(src) {
  const len = src.length;
  const emit = createEmitter(src);
  const state = { flowDepth: 0 };
  let blockIndent = -1;
  let i = 0;

  while (i < len) {
    const nl = src.indexOf('\n', i);
    const lineEnd = nl === -1 ? len : nl;
    const visEnd = lineEnd > i && src.charCodeAt(lineEnd - 1) === 13 ? lineEnd - 1 : lineEnd;
    let p = i;
    while (p < visEnd && src.charCodeAt(p) === 32) p++;
    const indent = p - i;

    if (blockIndent >= 0) {
      if (p === visEnd) {
        i = nl === -1 ? len : nl + 1;
        continue;
      }
      if (indent > blockIndent) {
        emit.token('hl-s', p, visEnd);
        i = nl === -1 ? len : nl + 1;
        continue;
      }
      blockIndent = -1;
    }

    if (p === visEnd) {
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if (state.flowDepth > 0) {
      scanYamlFlow(src, p, visEnd, emit, state);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    const first = src.charCodeAt(p);
    if (first === 35) {
      emit.token('hl-c', p, visEnd);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (indent === 0 && (src.startsWith('---', p) || src.startsWith('...', p)) && (p + 3 === visEnd || isSpace(src.charCodeAt(p + 3)))) {
      emit.token('hl-m', p, p + 3);
      p += 3;
      while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
      if (p < visEnd && src.charCodeAt(p) === 35) emit.token('hl-c', p, visEnd);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (indent === 0 && first === 37) {
      emit.token('hl-m', p, visEnd);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    while (p < visEnd && src.charCodeAt(p) === 45 && (p + 1 === visEnd || isSpace(src.charCodeAt(p + 1)))) {
      p++;
      while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
    }
    if (p === visEnd) {
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (src.charCodeAt(p) === 35) {
      emit.token('hl-c', p, visEnd);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    let keyEnd = -1;
    let colonPos = -1;
    const pc = src.charCodeAt(p);
    if (pc === 34 || pc === 39) {
      const qEnd = pc === 39 ? scanYamlSingle(src, p, visEnd) : Math.min(scanQuoted(src, p, 34, false, false), visEnd);
      let k = qEnd;
      while (k < visEnd && isSpace(src.charCodeAt(k))) k++;
      if (k < visEnd && src.charCodeAt(k) === 58 && (k + 1 === visEnd || isSpace(src.charCodeAt(k + 1)))) {
        keyEnd = qEnd;
        colonPos = k;
      }
    } else if (pc !== 91 && pc !== 123 && pc !== 38 && pc !== 42 && pc !== 33 && pc !== 124 && pc !== 62) {
      let k = p;
      while (k < visEnd) {
        const ch = src.charCodeAt(k);
        if (ch === 35 && k > p && isSpace(src.charCodeAt(k - 1))) break;
        if (ch === 58 && (k + 1 === visEnd || isSpace(src.charCodeAt(k + 1)))) {
          colonPos = k;
          break;
        }
        k++;
      }
      if (colonPos !== -1) {
        keyEnd = colonPos;
        while (keyEnd > p && isSpace(src.charCodeAt(keyEnd - 1))) keyEnd--;
      }
    }

    if (colonPos !== -1 && keyEnd > p) {
      emit.token('hl-a', p, keyEnd);
      p = colonPos + 1;
      while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
    }

    while (p < visEnd && (src.charCodeAt(p) === 38 || src.charCodeAt(p) === 42 || src.charCodeAt(p) === 33)) {
      const ch = src.charCodeAt(p);
      let j = p + 1;
      while (j < visEnd && !isSpace(src.charCodeAt(j))) j++;
      if (j > p + 1) {
        emit.token(ch === 33 ? 'hl-t' : 'hl-m', p, j);
        p = j;
        while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
      } else {
        break;
      }
    }

    if (p < visEnd) {
      const vc = src.charCodeAt(p);
      if (vc === 35) {
        emit.token('hl-c', p, visEnd);
      } else if (vc === 124 || vc === 62) {
        let j = p + 1;
        while (j < visEnd && (src.charCodeAt(j) === 45 || src.charCodeAt(j) === 43 || isDigit(src.charCodeAt(j)))) j++;
        let k = j;
        while (k < visEnd && isSpace(src.charCodeAt(k))) k++;
        if (k === visEnd || src.charCodeAt(k) === 35) {
          emit.token('hl-m', p, j);
          if (k < visEnd) emit.token('hl-c', k, visEnd);
          blockIndent = indent;
        } else {
          emit.token('hl-s', p, visEnd);
        }
      } else if (vc === 91 || vc === 123) {
        scanYamlFlow(src, p, visEnd, emit, state);
      } else if (vc === 34 || vc === 39) {
        const qEnd = vc === 39 ? scanYamlSingle(src, p, visEnd) : Math.min(scanQuoted(src, p, 34, false, false), visEnd);
        emit.token('hl-s', p, qEnd);
        let k = qEnd;
        while (k < visEnd && isSpace(src.charCodeAt(k))) k++;
        if (k < visEnd && src.charCodeAt(k) === 35) emit.token('hl-c', k, visEnd);
      } else {
        let cPos = visEnd;
        for (let k = p + 1; k < visEnd; k++) {
          if (src.charCodeAt(k) === 35 && isSpace(src.charCodeAt(k - 1))) {
            cPos = k;
            break;
          }
        }
        let valEnd = cPos;
        while (valEnd > p && isSpace(src.charCodeAt(valEnd - 1))) valEnd--;
        if (valEnd > p) emit.token(classifyYamlScalar(src.slice(p, valEnd)), p, valEnd);
        if (cPos < visEnd) emit.token('hl-c', cPos, visEnd);
      }
    }

    i = nl === -1 ? len : nl + 1;
  }

  return emit.done();
}

function scanTomlTriple(src, i, quote, noEscape) {
  const len = src.length;
  let j = i + 3;
  while (j < len) {
    const c = src.charCodeAt(j);
    if (!noEscape && c === 92) {
      j = Math.min(j + 2, len);
      continue;
    }
    if (c === quote && src.charCodeAt(j + 1) === quote && src.charCodeAt(j + 2) === quote) {
      j += 3;
      let extra = 0;
      while (extra < 2 && j < len && src.charCodeAt(j) === quote) {
        j++;
        extra++;
      }
      return j;
    }
    j++;
  }
  return len;
}

const isTomlBare = (c) => isAlpha(c) || isDigit(c) || c === 95 || c === 45;

function scanTOML(src) {
  const len = src.length;
  const emit = createEmitter(src);
  const stack = [];
  let expectKey = true;
  let i = 0;

  while (i < len) {
    const c = src.charCodeAt(i);
    if (isSpace(c) || c === 13) {
      i++;
      continue;
    }
    if (c === 10) {
      if (stack.length === 0) expectKey = true;
      i++;
      continue;
    }
    if (c === 35) {
      let j = i + 1;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }

    if (expectKey && stack.length === 0 && c === 91) {
      const dbl = src.charCodeAt(i + 1) === 91;
      let j = i + (dbl ? 2 : 1);
      while (j < len) {
        const ch = src.charCodeAt(j);
        if (ch === 10 || ch === 13) break;
        if (ch === 34) {
          j = scanQuoted(src, j, 34, false, false);
        } else if (ch === 39) {
          j = scanQuoted(src, j, 39, false, true);
        } else if (ch === 93) {
          j++;
          if (dbl && src.charCodeAt(j) === 93) j++;
          break;
        } else {
          j++;
        }
      }
      emit.token('hl-m', i, j);
      i = j;
      expectKey = false;
      continue;
    }

    if (expectKey) {
      if (c === 125) {
        stack.pop();
        expectKey = false;
        i++;
        continue;
      }
      if (c === 61) {
        expectKey = false;
        i++;
        continue;
      }
      if (c === 46) {
        i++;
        continue;
      }
      if (c === 34 || c === 39) {
        const j = scanQuoted(src, i, c, false, c === 39);
        emit.token('hl-a', i, j);
        i = j;
        continue;
      }
      if (isTomlBare(c)) {
        let j = i + 1;
        while (j < len && isTomlBare(src.charCodeAt(j))) j++;
        emit.token('hl-a', i, j);
        i = j;
        continue;
      }
      i++;
      continue;
    }

    if (c === 34) {
      const j = src.charCodeAt(i + 1) === 34 && src.charCodeAt(i + 2) === 34
        ? scanTomlTriple(src, i, 34, false)
        : scanQuoted(src, i, 34, false, false);
      emit.token('hl-s', i, j);
      i = j;
      continue;
    }
    if (c === 39) {
      const j = src.charCodeAt(i + 1) === 39 && src.charCodeAt(i + 2) === 39
        ? scanTomlTriple(src, i, 39, true)
        : scanQuoted(src, i, 39, false, true);
      emit.token('hl-s', i, j);
      i = j;
      continue;
    }
    if (c === 91) {
      stack.push('a');
      i++;
      continue;
    }
    if (c === 93) {
      stack.pop();
      i++;
      continue;
    }
    if (c === 123) {
      stack.push('t');
      expectKey = true;
      i++;
      continue;
    }
    if (c === 125) {
      stack.pop();
      i++;
      continue;
    }
    if (c === 44) {
      if (stack[stack.length - 1] === 't') expectKey = true;
      i++;
      continue;
    }

    if (isDigit(c) || ((c === 43 || c === 45) && (isDigit(src.charCodeAt(i + 1)) || src.startsWith('inf', i + 1) || src.startsWith('nan', i + 1)))) {
      let j = i + 1;
      while (j < len) {
        const ch = src.charCodeAt(j);
        if (isAlpha(ch) || isDigit(ch) || ch === 95 || ch === 46 || ch === 43 || ch === 45 || ch === 58) {
          j++;
        } else if (ch === 32 && j - i === 10 && isDigit(src.charCodeAt(j + 1)) && isDigit(src.charCodeAt(j + 2)) && src.charCodeAt(j + 3) === 58) {
          j++;
        } else {
          break;
        }
      }
      emit.token('hl-n', i, j);
      i = j;
      continue;
    }

    if (isAlpha(c)) {
      let j = i + 1;
      while (j < len && isAlpha(src.charCodeAt(j))) j++;
      const word = src.slice(i, j);
      if (word === 'true' || word === 'false') emit.token('hl-b', i, j);
      else if (word === 'inf' || word === 'nan') emit.token('hl-n', i, j);
      i = j;
      continue;
    }

    i++;
  }

  return emit.done();
}

function findHtmlCloseTag(src, from, tagName) {
  const len = src.length;
  const tLen = tagName.length;
  let p = from;
  while (p < len) {
    const idx = src.indexOf('</', p);
    if (idx === -1) return len;
    if (idx + 2 + tLen <= len && src.slice(idx + 2, idx + 2 + tLen).toLowerCase() === tagName) {
      const after = src.charCodeAt(idx + 2 + tLen);
      if (idx + 2 + tLen === len || isWS(after) || after === 62 || after === 47) return idx;
    }
    p = idx + 2;
  }
  return len;
}

const isTagChar = (c) => isAlpha(c) || isDigit(c) || c === 45 || c === 95 || c === 58 || c === 46;

function scanHTML(src) {
  const len = src.length;
  const emit = createEmitter(src);
  let i = 0;

  while (i < len) {
    const c = src.charCodeAt(i);

    if (c === 60) {
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4);
        const j = end === -1 ? len : end + 3;
        emit.token('hl-c', i, j);
        i = j;
        continue;
      }
      if (src.startsWith('<![CDATA[', i)) {
        emit.token('hl-m', i, i + 9);
        const end = src.indexOf(']]>', i + 9);
        if (end === -1) {
          i = len;
        } else {
          emit.token('hl-m', end, end + 3);
          i = end + 3;
        }
        continue;
      }
      if (src.charCodeAt(i + 1) === 33) {
        const end = src.indexOf('>', i + 2);
        const j = end === -1 ? len : end + 1;
        emit.token('hl-m', i, j);
        i = j;
        continue;
      }
      if (src.charCodeAt(i + 1) === 63) {
        const end = src.indexOf('?>', i + 2);
        const j = end === -1 ? len : end + 2;
        emit.token('hl-m', i, j);
        i = j;
        continue;
      }
      const isClose = src.charCodeAt(i + 1) === 47;
      const nameStart = isClose ? i + 2 : i + 1;
      if (nameStart < len && isAlpha(src.charCodeAt(nameStart))) {
        let nameEnd = nameStart + 1;
        while (nameEnd < len && isTagChar(src.charCodeAt(nameEnd))) nameEnd++;
        const tagName = src.slice(nameStart, nameEnd).toLowerCase();
        emit.token('hl-g', nameStart, nameEnd);
        i = nameEnd;

        let selfClose = false;
        let scriptType = '';
        while (i < len) {
          while (i < len && isWS(src.charCodeAt(i))) i++;
          if (i >= len) break;
          const tc = src.charCodeAt(i);
          if (tc === 62) {
            i++;
            break;
          }
          if (tc === 47 && src.charCodeAt(i + 1) === 62) {
            selfClose = true;
            i += 2;
            break;
          }
          if (tc === 60) break;

          const aStart = i;
          while (i < len) {
            const ac = src.charCodeAt(i);
            if (isWS(ac) || ac === 61 || ac === 47 || ac === 62 || ac === 60 || ac === 34 || ac === 39) break;
            i++;
          }
          if (i > aStart) {
            const attrName = src.slice(aStart, i).toLowerCase();
            emit.token('hl-a', aStart, i);
            while (i < len && isWS(src.charCodeAt(i))) i++;
            if (src.charCodeAt(i) === 61) {
              i++;
              while (i < len && isWS(src.charCodeAt(i))) i++;
              const vc = src.charCodeAt(i);
              if (vc === 34 || vc === 39) {
                const vStart = i;
                const end = src.indexOf(vc === 34 ? '"' : "'", i + 1);
                i = end === -1 ? len : end + 1;
                if (attrName === 'type') scriptType = src.slice(vStart + 1, end === -1 ? len : end).toLowerCase();
                emit.token('hl-s', vStart, i);
              } else {
                const vStart = i;
                while (i < len) {
                  const ch = src.charCodeAt(i);
                  if (isWS(ch) || ch === 62 || ch === 60 || (ch === 47 && src.charCodeAt(i + 1) === 62)) break;
                  i++;
                }
                if (i > vStart) {
                  if (attrName === 'type') scriptType = src.slice(vStart, i).toLowerCase();
                  emit.token('hl-s', vStart, i);
                }
              }
            }
          } else {
            i++;
          }
        }

        if (!isClose && !selfClose && (tagName === 'script' || tagName === 'style')) {
          const bodyEnd = findHtmlCloseTag(src, i, tagName);
          if (bodyEnd > i) {
            const body = src.slice(i, bodyEnd);
            if (tagName === 'style') emit.raw(i, bodyEnd, scanCSS(body));
            else if (scriptType.includes('json')) emit.raw(i, bodyEnd, scanJSON(body));
            else if (!scriptType || scriptType.includes('javascript') || scriptType === 'module') emit.raw(i, bodyEnd, scanCode(body, CODE_LANGS.javascript));
            i = bodyEnd;
          }
        }
        continue;
      }
    }

    if (c === 38) {
      let j = i + 1;
      if (src.charCodeAt(j) === 35) {
        j++;
        if (src.charCodeAt(j) === 120 || src.charCodeAt(j) === 88) {
          j++;
          while (j < len && j - i < 12 && isHex(src.charCodeAt(j))) j++;
        } else {
          while (j < len && j - i < 12 && isDigit(src.charCodeAt(j))) j++;
        }
      } else {
        while (j < len && j - i < 12 && (isAlpha(src.charCodeAt(j)) || isDigit(src.charCodeAt(j)))) j++;
      }
      if (j > i + 1 && src.charCodeAt(j) === 59) {
        emit.token('hl-b', i, j + 1);
        i = j + 1;
        continue;
      }
    }

    i++;
  }

  return emit.done();
}

const isCssIdent = (c) => isAlpha(c) || isDigit(c) || c === 45 || c === 95;

function cssDeclarationModes(src) {
  const len = src.length;
  const modes = new Uint8Array(len + 1), closes = new Uint32Array(len + 1);
  closes[len] = len;
  let lineEnd = len, blockNext = len, blockAfter = len;
  let singleNext = len, singleAfter = len, doubleNext = len, doubleAfter = len;
  for (let i = len - 1; i >= 0; i--) {
    const c = src.charCodeAt(i), following = src.charCodeAt(i + 1);
    const block = c === 47 && following === 42;
    const line = c === 47 && following === 47 && (i === 0 || src.charCodeAt(i - 1) !== 58);
    const doubleColon = c === 58 && following === 58;
    let next = i + 1;
    if (block) next = blockAfter;
    else if (line) next = lineEnd;
    else if (c === 34) next = doubleNext;
    else if (c === 39) next = singleNext;
    else if (c === 40) next = closes[i + 1] < len ? closes[i + 1] + 1 : len;
    else if (doubleColon) next = i + 2;
    closes[i] = c === 41 ? i : closes[next];
    modes[i] = block || line || c === 34 || c === 39 || c === 40 || doubleColon
      ? modes[next]
      : c === 123 ? 2
      : c === 59 || c === 125 ? 0
      : c === 58 && modes[next] !== 2 ? 1 : modes[next];
    const newline = c === 10 || c === 13;
    const single = c === 92 ? singleAfter : c === 39 ? i + 1 : newline ? i : singleNext;
    const double = c === 92 ? doubleAfter : c === 34 ? i + 1 : newline ? i : doubleNext;
    singleAfter = singleNext;
    singleNext = single;
    doubleAfter = doubleNext;
    doubleNext = double;
    blockAfter = blockNext;
    if (c === 42 && following === 47) blockNext = i + 2;
    if (c === 10) lineEnd = i;
  }
  return modes;
}

function scanCssNumber(src, i) {
  const len = src.length;
  let j = i;
  if (src.charCodeAt(j) === 45 || src.charCodeAt(j) === 43) j++;
  while (j < len && isDigit(src.charCodeAt(j))) j++;
  if (src.charCodeAt(j) === 46 && isDigit(src.charCodeAt(j + 1))) {
    j++;
    while (j < len && isDigit(src.charCodeAt(j))) j++;
  }
  if (src.charCodeAt(j) === 37) {
    j++;
  } else {
    while (j < len && isAlpha(src.charCodeAt(j))) j++;
  }
  return j;
}

function scanCSS(src) {
  const len = src.length;
  const emit = createEmitter(src);
  let i = 0;
  let depth = 0;
  let parenDepth = 0;
  let inAttr = false;
  let stmtStart = true;
  let mode = 'sel';
  let declarationModes = null;

  while (i < len) {
    const c = src.charCodeAt(i);
    if (isWS(c)) {
      i++;
      continue;
    }
    if (c === 47 && src.charCodeAt(i + 1) === 42) {
      const end = src.indexOf('*/', i + 2);
      const j = end === -1 ? len : end + 2;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }
    if (c === 47 && src.charCodeAt(i + 1) === 47 && (i === 0 || src.charCodeAt(i - 1) !== 58)) {
      let j = i + 2;
      while (j < len && src.charCodeAt(j) !== 10 && src.charCodeAt(j) !== 13) j++;
      emit.token('hl-c', i, j);
      i = j;
      continue;
    }
    if (c === 34 || c === 39) {
      const j = scanQuoted(src, i, c, false, false);
      emit.token('hl-s', i, j);
      i = j;
      stmtStart = false;
      continue;
    }

    if (stmtStart) {
      stmtStart = false;
      if (depth > 0 && !declarationModes) declarationModes = cssDeclarationModes(src);
      mode = depth > 0 && declarationModes[i] === 1 ? 'prop' : 'sel';
    }

    if (c === 123) {
      depth++;
      stmtStart = true;
      mode = 'sel';
      i++;
      continue;
    }
    if (c === 125) {
      if (depth > 0) depth--;
      stmtStart = true;
      mode = 'sel';
      i++;
      continue;
    }
    if (c === 59) {
      stmtStart = true;
      mode = 'sel';
      i++;
      continue;
    }
    if (c === 40) {
      parenDepth++;
      i++;
      continue;
    }
    if (c === 41) {
      if (parenDepth > 0) parenDepth--;
      i++;
      continue;
    }
    if (c === 91) {
      inAttr = true;
      i++;
      continue;
    }
    if (c === 93) {
      inAttr = false;
      i++;
      continue;
    }

    if (c === 64 && isCssIdent(src.charCodeAt(i + 1))) {
      let j = i + 2;
      while (j < len && isCssIdent(src.charCodeAt(j))) j++;
      emit.token('hl-m', i, j);
      i = j;
      continue;
    }

    if (mode === 'prop') {
      if (c === 58) {
        mode = 'val';
        i++;
        continue;
      }
      if (c === 45 && src.charCodeAt(i + 1) === 45 && isCssIdent(src.charCodeAt(i + 2))) {
        let j = i + 3;
        while (j < len && isCssIdent(src.charCodeAt(j))) j++;
        emit.token('hl-v', i, j);
        i = j;
        continue;
      }
      if (isCssIdent(c)) {
        let j = i + 1;
        while (j < len && isCssIdent(src.charCodeAt(j))) j++;
        emit.token('hl-a', i, j);
        i = j;
        continue;
      }
      i++;
      continue;
    }

    if (mode === 'val' || (mode === 'sel' && parenDepth > 0 && !inAttr)) {
      if (c === 33 && src.slice(i + 1, i + 10).toLowerCase() === 'important' && !isCssIdent(src.charCodeAt(i + 10))) {
        emit.token('hl-k', i, i + 10);
        i += 10;
        continue;
      }
      if (c === 35 && isHex(src.charCodeAt(i + 1))) {
        let j = i + 2;
        while (j < len && isHex(src.charCodeAt(j))) j++;
        emit.token('hl-n', i, j);
        i = j;
        continue;
      }
      if (c === 45 && src.charCodeAt(i + 1) === 45 && isCssIdent(src.charCodeAt(i + 2))) {
        let j = i + 3;
        while (j < len && isCssIdent(src.charCodeAt(j))) j++;
        emit.token('hl-v', i, j);
        i = j;
        continue;
      }
      if (
        isDigit(c) ||
        (c === 46 && isDigit(src.charCodeAt(i + 1))) ||
        ((c === 45 || c === 43) && (isDigit(src.charCodeAt(i + 1)) || (src.charCodeAt(i + 1) === 46 && isDigit(src.charCodeAt(i + 2)))))
      ) {
        const j = scanCssNumber(src, i);
        emit.token('hl-n', i, j);
        i = j;
        continue;
      }
      if (isAlpha(c) || c === 95 || (c === 45 && isAlpha(src.charCodeAt(i + 1)))) {
        let j = i + 1;
        while (j < len && isCssIdent(src.charCodeAt(j))) j++;
        if (src.charCodeAt(j) === 40) {
          emit.token('hl-f', i, j);
        } else if (mode === 'sel' && parenDepth > 0) {
          let k = j;
          while (k < len && isSpace(src.charCodeAt(k))) k++;
          if (src.charCodeAt(k) === 58) emit.token('hl-a', i, j);
        }
        i = j;
        continue;
      }
      if (mode === 'val') {
        i++;
        continue;
      }
    }

    if (inAttr && isCssIdent(c)) {
      let j = i + 1;
      while (j < len && isCssIdent(src.charCodeAt(j))) j++;
      emit.token('hl-a', i, j);
      i = j;
      continue;
    }

    if ((c === 46 || c === 35) && isCssIdent(src.charCodeAt(i + 1))) {
      let j = i + 2;
      while (j < len && isCssIdent(src.charCodeAt(j))) j++;
      emit.token('hl-t', i, j);
      i = j;
      continue;
    }

    if (c === 58) {
      let j = i + 1;
      if (src.charCodeAt(j) === 58) j++;
      if (isAlpha(src.charCodeAt(j)) || src.charCodeAt(j) === 45) {
        while (j < len && isCssIdent(src.charCodeAt(j))) j++;
        emit.token('hl-k', i, j);
        i = j;
        continue;
      }
      i++;
      continue;
    }

    if (isDigit(c)) {
      const j = scanCssNumber(src, i);
      emit.token('hl-n', i, j);
      i = j;
      continue;
    }

    if (isAlpha(c)) {
      let j = i + 1;
      while (j < len && isCssIdent(src.charCodeAt(j))) j++;
      emit.token('hl-g', i, j);
      i = j;
      continue;
    }

    i++;
  }

  return emit.done();
}

function findTwo(src, c1, c2, from, end) {
  for (let k = from; k + 1 < end; k++) {
    if (src.charCodeAt(k) === c1 && src.charCodeAt(k + 1) === c2) return k;
  }
  return -1;
}

function hasCharInRange(src, ch, from, end) {
  for (let k = from; k < end; k++) {
    if (src.charCodeAt(k) === ch) return true;
  }
  return false;
}

function indexMdParens(src, start, end) {
  const closes = new Map(), stack = [];
  for (let p = start; p < end; p++) {
    const c = src.charCodeAt(p);
    if (c === 92) p++;
    else if (c === 40) stack.push(p);
    else if (c === 41 && stack.length) closes.set(stack.pop(), p);
  }
  return closes;
}

function indexMdTicks(src, start, end) {
  const runs = new Map();
  let p = start;
  while (p < end) {
    if (src.charCodeAt(p) !== 96) {
      p++;
      continue;
    }
    let q = p + 1;
    while (q < end && src.charCodeAt(q) === 96) q++;
    const length = q - p;
    if (!runs.has(length)) runs.set(length, { ends: [], next: 0 });
    runs.get(length).ends.push(q);
    p = q;
  }
  return runs;
}

function scanMdInline(src, start, end, emit, state) {
  let tickRuns = null;
  let parens = null;
  let failBold = false;
  let failStrike = false;
  let failStar = false;
  let p = start;

  while (p < end) {
    const c = src.charCodeAt(p);
    if (c === 92) {
      p = Math.min(p + 2, end);
      continue;
    }
    if (c === 60 && src.startsWith('<!--', p)) {
      const cEnd = src.indexOf('-->', p + 4);
      if (cEnd !== -1 && cEnd + 3 <= end) {
        emit.token('hl-c', p, cEnd + 3);
        p = cEnd + 3;
        continue;
      }
      emit.token('hl-c', p, end);
      state.commentEnd = cEnd === -1 ? src.length : cEnd + 3;
      return;
    }
    if (c === 96) {
      let q = p;
      while (q < end && src.charCodeAt(q) === 96) q++;
      const ticks = q - p;
      if (!tickRuns) tickRuns = indexMdTicks(src, start, end);
      const run = tickRuns.get(ticks);
      if (run) {
        while (run.next < run.ends.length && run.ends[run.next] <= q) run.next++;
        if (run.next < run.ends.length) {
          const found = run.ends[run.next++];
          emit.token('hl-s', p, found);
          p = found;
          continue;
        }
      }
      p = q;
      continue;
    }
    if (c === 91 || (c === 33 && p + 1 < end && src.charCodeAt(p + 1) === 91)) {
      const bStart = c === 33 ? p + 1 : p;
      let j = bStart + 1;
      while (j < end) {
        const ch = src.charCodeAt(j);
        if (ch === 92) {
          j = Math.min(j + 2, end);
          continue;
        }
        if (ch === 91 || ch === 93) break;
        j++;
      }
      if (j + 1 < end && src.charCodeAt(j) === 93 && src.charCodeAt(j + 1) === 40) {
        if (!parens) parens = indexMdParens(src, start, end);
        const u = parens.get(j + 1);
        if (u !== undefined) {
          emit.token('hl-a', p, j + 1);
          if (u > j + 2) emit.token('hl-s', j + 2, u);
          p = u + 1;
          continue;
        }
      }
      p++;
      continue;
    }
    if (c === 42 && p + 1 < end && src.charCodeAt(p + 1) === 42) {
      if (!failBold) {
        const bEnd = findTwo(src, 42, 42, p + 2, end);
        if (bEnd > p + 2) {
          emit.token('hl-k', p, bEnd + 2);
          p = bEnd + 2;
          continue;
        }
        failBold = true;
      }
      p += 2;
      continue;
    }
    if (c === 126 && p + 1 < end && src.charCodeAt(p + 1) === 126) {
      if (!failStrike) {
        const sEnd = findTwo(src, 126, 126, p + 2, end);
        if (sEnd > p + 2) {
          emit.token('hl-c', p, sEnd + 2);
          p = sEnd + 2;
          continue;
        }
        failStrike = true;
      }
      p += 2;
      continue;
    }
    if (c === 42 && p + 1 < end && !isSpace(src.charCodeAt(p + 1))) {
      if (!failStar) {
        let k = p + 1;
        let found = -1;
        while (k < end) {
          const ch = src.charCodeAt(k);
          if (ch === 92) {
            k = Math.min(k + 2, end);
            continue;
          }
          if (ch === 42 && (k + 1 >= end || src.charCodeAt(k + 1) !== 42) && !isSpace(src.charCodeAt(k - 1))) {
            found = k;
            break;
          }
          k++;
        }
        if (found !== -1) {
          emit.token('hl-t', p, found + 1);
          p = found + 1;
          continue;
        }
        failStar = true;
      }
      p++;
      continue;
    }
    if (c === 104 && (src.startsWith('https://', p) || src.startsWith('http://', p))) {
      let u = p + 7;
      while (u < end) {
        const ch = src.charCodeAt(u);
        if (isWS(ch) || ch === 60 || ch === 62 || ch === 34 || ch === 39 || ch === 41 || ch === 93) break;
        u++;
      }
      while (u > p && (src.charCodeAt(u - 1) === 46 || src.charCodeAt(u - 1) === 44 || src.charCodeAt(u - 1) === 59)) u--;
      emit.token('hl-s', p, u);
      p = u;
      continue;
    }
    p++;
  }
}

function isMdRule(src, p, end) {
  const ch = src.charCodeAt(p);
  if (ch !== 45 && ch !== 42 && ch !== 95) return false;
  let count = 0;
  for (let k = p; k < end; k++) {
    const c = src.charCodeAt(k);
    if (c === ch) count++;
    else if (!isSpace(c)) return false;
  }
  return count >= 3;
}

const MD_CALLOUTS = ['[!NOTE]', '[!TIP]', '[!IMPORTANT]', '[!WARNING]', '[!CAUTION]'];

function scanMarkdown(src) {
  const len = src.length;
  const emit = createEmitter(src);
  const state = { commentEnd: -1 };
  let fenceChar = 0;
  let fenceLen = 0;
  let i = 0;

  while (i < len) {
    const nl = src.indexOf('\n', i);
    const lineEnd = nl === -1 ? len : nl;
    const visEnd = lineEnd > i && src.charCodeAt(lineEnd - 1) === 13 ? lineEnd - 1 : lineEnd;

    if (state.commentEnd !== -1) {
      if (state.commentEnd <= visEnd) {
        const cEnd = state.commentEnd;
        emit.token('hl-c', i, cEnd);
        state.commentEnd = -1;
        scanMdInline(src, cEnd, visEnd, emit, state);
      } else {
        emit.token('hl-c', i, visEnd);
      }
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    let p = i;
    while (p < visEnd && src.charCodeAt(p) === 32) p++;
    const indent = p - i;

    if (fenceChar !== 0) {
      let q = p;
      while (q < visEnd && src.charCodeAt(q) === fenceChar) q++;
      let r = q;
      while (r < visEnd && isSpace(src.charCodeAt(r))) r++;
      if (indent <= 3 && q - p >= fenceLen && r === visEnd) {
        emit.token('hl-m', i, visEnd);
        fenceChar = 0;
        fenceLen = 0;
      } else {
        emit.token('hl-s', i, visEnd);
      }
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if (p === visEnd) {
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    const first = src.charCodeAt(p);
    if (indent <= 3 && (first === 96 || first === 126)) {
      let q = p;
      while (q < visEnd && src.charCodeAt(q) === first) q++;
      if (q - p >= 3 && (first === 126 || !hasCharInRange(src, 96, q, visEnd))) {
        emit.token('hl-m', i, visEnd);
        fenceChar = first;
        fenceLen = q - p;
        i = nl === -1 ? len : nl + 1;
        continue;
      }
    }

    if (indent <= 3 && first === 35) {
      let q = p;
      while (q < visEnd && src.charCodeAt(q) === 35 && q - p < 6) q++;
      if (q === visEnd || isSpace(src.charCodeAt(q))) {
        emit.token('hl-k', i, visEnd);
        i = nl === -1 ? len : nl + 1;
        continue;
      }
    }

    if (indent <= 3 && isMdRule(src, p, visEnd)) {
      emit.token('hl-m', i, visEnd);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if (indent <= 3 && first === 62) {
      let q = p;
      while (q < visEnd && (src.charCodeAt(q) === 62 || isSpace(src.charCodeAt(q)))) q++;
      emit.token('hl-m', p, q);
      for (const tag of MD_CALLOUTS) {
        if (src.startsWith(tag, q)) {
          emit.token('hl-m', q, q + tag.length);
          q += tag.length;
          break;
        }
      }
      scanMdInline(src, q, visEnd, emit, state);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if ((first === 45 || first === 42 || first === 43) && p + 1 < visEnd && isSpace(src.charCodeAt(p + 1))) {
      emit.token('hl-k', p, p + 1);
      let q = p + 1;
      while (q < visEnd && isSpace(src.charCodeAt(q))) q++;
      if (q + 3 <= visEnd && src.charCodeAt(q) === 91 && src.charCodeAt(q + 2) === 93 && (src.charCodeAt(q + 1) === 32 || src.charCodeAt(q + 1) === 120 || src.charCodeAt(q + 1) === 88) && (q + 3 === visEnd || isSpace(src.charCodeAt(q + 3)))) {
        emit.token('hl-b', q, q + 3);
        q += 3;
      }
      scanMdInline(src, q, visEnd, emit, state);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if (isDigit(first)) {
      let q = p + 1;
      while (q < visEnd && isDigit(src.charCodeAt(q))) q++;
      if (q < visEnd && (src.charCodeAt(q) === 46 || src.charCodeAt(q) === 41) && q + 1 < visEnd && isSpace(src.charCodeAt(q + 1))) {
        emit.token('hl-n', p, q + 1);
        scanMdInline(src, q + 1, visEnd, emit, state);
        i = nl === -1 ? len : nl + 1;
        continue;
      }
    }

    scanMdInline(src, i, visEnd, emit, state);
    i = nl === -1 ? len : nl + 1;
  }

  return emit.done();
}

function scanDiff(src) {
  const len = src.length;
  const emit = createEmitter(src);
  let inHunk = false;
  let i = 0;

  while (i < len) {
    const nl = src.indexOf('\n', i);
    const lineEnd = nl === -1 ? len : nl;
    const visEnd = lineEnd > i && src.charCodeAt(lineEnd - 1) === 13 ? lineEnd - 1 : lineEnd;
    if (visEnd > i) {
      const c = src.charCodeAt(i);
      if (c === 64 && src.charCodeAt(i + 1) === 64) {
        inHunk = true;
        emit.token('hl-hunk', i, visEnd);
      } else if (
        src.startsWith('diff ', i) ||
        src.startsWith('index ', i) ||
        src.startsWith('new file mode ', i) ||
        src.startsWith('deleted file mode ', i) ||
        src.startsWith('old mode ', i) ||
        src.startsWith('new mode ', i) ||
        src.startsWith('rename ', i) ||
        src.startsWith('similarity index ', i)
      ) {
        inHunk = false;
        emit.token('hl-m', i, visEnd);
      } else if (!inHunk && (src.startsWith('--- ', i) || src.startsWith('+++ ', i))) {
        emit.token('hl-m', i, visEnd);
      } else if (c === 43) {
        emit.token('hl-ins', i, visEnd);
      } else if (c === 45) {
        emit.token('hl-del', i, visEnd);
      } else if (c === 92 && src.startsWith('\\ No newline', i)) {
        emit.token('hl-c', i, visEnd);
      }
    }
    i = nl === -1 ? len : nl + 1;
  }

  return emit.done();
}

const DOCKER_INSTR = wordSet('FROM RUN CMD LABEL MAINTAINER EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL');

function scanDockerArgs(src, start, end, emit, inst, isFirstLine) {
  let p = start;
  let firstArg = isFirstLine;
  let inValue = false;
  while (p < end) {
    const c = src.charCodeAt(p);
    if (isSpace(c)) {
      inValue = false;
      p++;
      continue;
    }
    if (c === 34) {
      p = scanShellDoubleQuote(src, p, emit, end);
      firstArg = false;
      continue;
    }
    if (c === 39) {
      const j = Math.min(scanQuoted(src, p, 39, false, true), end);
      emit.token('hl-s', p, j);
      p = j;
      firstArg = false;
      continue;
    }
    if (c === 36) {
      const vEnd = scanShellVar(src, p, end);
      if (vEnd > p) {
        emit.token('hl-v', p, vEnd);
        p = vEnd;
        firstArg = false;
        continue;
      }
      p++;
      continue;
    }
    if (!inValue && c === 45 && p + 2 < end && src.charCodeAt(p + 1) === 45 && isAlpha(src.charCodeAt(p + 2))) {
      let j = p + 2;
      while (j < end && !isSpace(src.charCodeAt(j)) && src.charCodeAt(j) !== 61) j++;
      emit.token('hl-a', p, j);
      if (j < end && src.charCodeAt(j) === 61) {
        j++;
        inValue = true;
      }
      p = j;
      continue;
    }

    let j = p;
    while (j < end && !isSpace(src.charCodeAt(j)) && src.charCodeAt(j) !== 34 && src.charCodeAt(j) !== 39 && src.charCodeAt(j) !== 36 && src.charCodeAt(j) !== 91 && src.charCodeAt(j) !== 93 && src.charCodeAt(j) !== 44) {
      if (!inValue && src.charCodeAt(j) === 61) break;
      j++;
    }
    if (j === p) {
      p++;
      continue;
    }
    const word = src.slice(p, j);
    if (inst === 'FROM' && !inValue && word.toUpperCase() === 'AS') {
      emit.token('hl-k', p, j);
    } else if (!inValue && (inst === 'ENV' || inst === 'ARG' || inst === 'LABEL') && ((j < end && src.charCodeAt(j) === 61) || ((inst === 'ENV' || inst === 'ARG') && firstArg))) {
      emit.token('hl-a', p, j);
      if (j < end && src.charCodeAt(j) === 61) {
        j++;
        inValue = true;
      }
    } else if (inst === 'EXPOSE') {
      const slash = word.indexOf('/');
      const numPart = slash === -1 ? word : word.slice(0, slash);
      if (isPlainNumber(numPart)) emit.token('hl-n', p, p + numPart.length);
    } else if (isPlainNumber(word)) {
      emit.token('hl-n', p, j);
    }
    firstArg = false;
    p = j;
  }
}

function lineContEnd(src, start, visEnd) {
  let k = visEnd;
  while (k > start && isSpace(src.charCodeAt(k - 1))) k--;
  if (k > start && src.charCodeAt(k - 1) === 92) return k - 1;
  return -1;
}

function scanDockerfile(src) {
  const len = src.length;
  const emit = createEmitter(src);
  let atTop = true;
  let contInst = '';
  let i = 0;

  while (i < len) {
    const nl = src.indexOf('\n', i);
    const lineEnd = nl === -1 ? len : nl;
    const visEnd = lineEnd > i && src.charCodeAt(lineEnd - 1) === 13 ? lineEnd - 1 : lineEnd;
    let p = i;
    while (p < visEnd && isSpace(src.charCodeAt(p))) p++;

    if (p === visEnd) {
      contInst = '';
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    if (src.charCodeAt(p) === 35) {
      let d = p + 1;
      while (d < visEnd && isSpace(src.charCodeAt(d))) d++;
      const rest = src.slice(d, visEnd).toLowerCase();
      if (atTop && (rest.startsWith('syntax=') || rest.startsWith('escape=') || rest.startsWith('check='))) {
        emit.token('hl-m', p, visEnd);
      } else {
        emit.token('hl-c', p, visEnd);
      }
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    atTop = false;
    let inst = contInst;
    const isFirstLine = !contInst;
    if (!contInst) {
      let wEnd = p;
      while (wEnd < visEnd && isAlpha(src.charCodeAt(wEnd))) wEnd++;
      const upper = src.slice(p, wEnd).toUpperCase();
      if (wEnd > p && DOCKER_INSTR.has(upper) && (wEnd === visEnd || isSpace(src.charCodeAt(wEnd)))) {
        emit.token('hl-k', p, wEnd);
        inst = upper;
        p = wEnd;
        if (inst === 'ONBUILD') {
          while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
          let nEnd = p;
          while (nEnd < visEnd && isAlpha(src.charCodeAt(nEnd))) nEnd++;
          const sub = src.slice(p, nEnd).toUpperCase();
          if (nEnd > p && DOCKER_INSTR.has(sub) && (nEnd === visEnd || isSpace(src.charCodeAt(nEnd)))) {
            emit.token('hl-k', p, nEnd);
            inst = sub;
            p = nEnd;
          }
        }
      }
    }

    if (inst === 'RUN' && isFirstLine) {
      while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
      while (p < visEnd && src.charCodeAt(p) === 45 && src.charCodeAt(p + 1) === 45 && isAlpha(src.charCodeAt(p + 2))) {
        let fEnd = p + 2;
        while (fEnd < visEnd && !isSpace(src.charCodeAt(fEnd)) && src.charCodeAt(fEnd) !== 61) fEnd++;
        emit.token('hl-a', p, fEnd);
        p = fEnd;
        while (p < visEnd && !isSpace(src.charCodeAt(p))) p++;
        while (p < visEnd && isSpace(src.charCodeAt(p))) p++;
      }
      if (p < visEnd && src.charCodeAt(p) !== 91) {
        let blockEnd = visEnd;
        let curNl = nl;
        let curStart = i;
        let curVis = visEnd;
        let needNext = lineContEnd(src, curStart, curVis) !== -1;
        while (needNext && curNl !== -1 && curNl + 1 < len) {
          curStart = curNl + 1;
          curNl = src.indexOf('\n', curStart);
          const nextEnd = curNl === -1 ? len : curNl;
          curVis = nextEnd > curStart && src.charCodeAt(nextEnd - 1) === 13 ? nextEnd - 1 : nextEnd;
          blockEnd = curVis;
          let cp = curStart;
          while (cp < curVis && isSpace(src.charCodeAt(cp))) cp++;
          if (cp < curVis && src.charCodeAt(cp) === 35) continue;
          needNext = lineContEnd(src, curStart, curVis) !== -1;
        }
        if (blockEnd > p) emit.raw(p, blockEnd, scanShell(src.slice(p, blockEnd)));
        contInst = '';
        i = curNl === -1 ? len : curNl + 1;
        continue;
      }
    }

    const contPos = lineContEnd(src, i, visEnd);
    const argEnd = contPos !== -1 ? contPos : visEnd;
    if (argEnd > p) scanDockerArgs(src, p, argEnd, emit, inst, isFirstLine);
    contInst = contPos !== -1 ? inst : '';
    i = nl === -1 ? len : nl + 1;
  }

  return emit.done();
}

export function highlight(code, lang) {
  const src = code == null ? '' : String(code);
  if (!src) return '';
  const norm = normalizeLang(lang);
  if (!norm) return escapeHTML(src);
  if (norm === 'diff') return scanDiff(src);
  if (norm === 'shell') return scanShell(src);
  if (norm === 'json') return scanJSON(src);
  if (norm === 'yaml') return scanYAML(src);
  if (norm === 'toml') return scanTOML(src);
  if (norm === 'html') return scanHTML(src);
  if (norm === 'css') return scanCSS(src);
  if (norm === 'markdown') return scanMarkdown(src);
  if (norm === 'dockerfile') return scanDockerfile(src);
  return scanCode(src, CODE_LANGS[norm]);
}

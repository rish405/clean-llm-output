export type CleanOptions = {
  stripMarkdown?: boolean;
  stripQuotes?: boolean;
  trimLines?: boolean;
  collapseWhitespace?: boolean;
};

const defaults: Required<CleanOptions> = {
  stripMarkdown: true,
  stripQuotes: true,
  trimLines: true,
  collapseWhitespace: false,
};

function norm(s: string): string {
  return (s ?? "").replace(/\r\n?/g, "\n");
}

function stripOuterQuotes(s: string): string {
  let t = s.trim();
  const pairs: [string, string][] = [["'", "'"], ['"', '"'], ["“", "”"], ["‘", "’"]];
  let changed = true;
  while (changed) {
    changed = false;
    for (const [l, r] of pairs) {
      if (t.startsWith(l) && t.endsWith(r)) {
        t = t.slice(l.length, t.length - r.length).trim();
        changed = true;
      }
    }
  }
  return t;
}

function unwrapCodeFences(s: string): string {
  let t = s.replace(/^\s*```[a-z0-9_-]*\s*\n([\s\S]*?)\n```/gim, (_, inner) => inner);
  t = t.replace(/^\s*```[a-z0-9_-]*\s*$/gim, "");
  t = t.replace(/^\s*```\s*$/gim, "");
  t = t.replace(/`+/g, "");
  return t;
}

function trimLines(s: string): string {
  const lines = s.split("\n").map(l => l.trim());
  const out: string[] = [];
  for (const l of lines) {
    if (l === "" && out[out.length - 1] === "") continue;
    out.push(l);
  }
  return out.join("\n").trim();
}

function collapseSpaces(s: string): string {
  return s.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n");
}

function removeIntro(s: string): string {
  const lines = s.split("\n");
  let i = 0;
  while (i < lines.length) {
    const l = lines[i].trim();
    if (l === "") { i++; continue; }
    if (/^((here('?|’)?s|below|the|output|result|json|response)[^:]*:|explanation:)$/i.test(l)) { i++; continue; }
    break;
  }
  return lines.slice(i).join("\n").trim();
}

function fixTrailingCommas(s: string): string {
  return s.replace(/,\s*(?=[}\]])/g, "");
}

function maybeFixJsonCommas(s: string): string {
  return /[\{\[]/.test(s) && /[\}\]]/.test(s) ? fixTrailingCommas(s) : s;
}

export function cleanText(input: string, opts: CleanOptions = {}): string {
  const o = { ...defaults, ...opts };
  let t = norm(input);
  if (o.stripMarkdown) t = unwrapCodeFences(t);
  t = removeIntro(t);
  if (o.stripQuotes) t = stripOuterQuotes(t);
  if (o.trimLines) t = trimLines(t);
  t = maybeFixJsonCommas(t);
  if (o.collapseWhitespace) t = collapseSpaces(t);
  return t;
}

function removeComments(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function extractJson(s: string): string | null {
  const startBrace = s.indexOf("{");
  const startBracket = s.indexOf("[");
  const start = startBrace === -1 ? startBracket : startBracket === -1 ? startBrace : Math.min(startBrace, startBracket);
  if (start < 0) return null;
  let stack: string[] = [];
  let inStr = false;
  let quote = '';
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (!esc && ch === quote) { inStr = false; quote = ''; }
      esc = !esc && ch === '\\';
    } else {
      if (ch === '"' || ch === "'") { inStr = true; quote = ch; esc = false; }
      else if (ch === '{' || ch === '[') stack.push(ch);
      else if (ch === '}' || ch === ']') {
        const last = stack[stack.length - 1];
        if ((last === '{' && ch === '}') || (last === '[' && ch === ']')) stack.pop();
        if (stack.length === 0) return s.slice(start, i + 1);
      }
    }
  }
  return s.slice(start);
}

export function cleanJson<T = unknown>(input: string, opts: CleanOptions = {}): T {
  const base = cleanText(input, { ...opts, collapseWhitespace: false });
  const extracted = extractJson(base) ?? base;
  let s = removeComments(extracted);
  s = fixTrailingCommas(s);
  s = s.trim();
  try {
    return JSON.parse(s) as T;
  } catch {
    s = s.replace(/([a-zA-Z0-9_]+)\s*:/g, (_, k) => '"' + k + '":').replace(/'([^']*)'/g, (_, v) => JSON.stringify(v));
    s = fixTrailingCommas(s);
    return JSON.parse(s) as T;
  }
}

export default { cleanText, cleanJson };

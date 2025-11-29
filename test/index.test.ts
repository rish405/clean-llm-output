import { describe, it, expect } from 'vitest';
import { cleanText, cleanJson } from '../src/index';

describe('cleanText', () => {
  it('removes code fences, backticks, and fixes trailing commas', () => {
    const messy = "```json\n{\n  \"a\": 1,\n}\n```";
    const cleaned = cleanText(messy);
    expect(cleaned).toMatch(/^\{\n?"a": 1\n?\}$/);
  });

  it('strips outer quotes including smart quotes', () => {
    expect(cleanText(' "hello" ')).toBe('hello');
    expect(cleanText('“world”')).toBe('world');
  });

  it('trims lines and collapses whitespace when enabled', () => {
    const messy = "one\n\n\n   two   three\n";
    const cleaned = cleanText(messy, { collapseWhitespace: true });
    expect(cleaned).toBe('one\ntwo three');
  });

  it('keeps fences when stripMarkdown=false', () => {
    const messy = "```\nabc\n```";
    const cleaned = cleanText(messy, { stripMarkdown: false });
    expect(cleaned).toBe('```\nabc\n```');
  });
});

describe('cleanJson', () => {
  it('parses JSON inside fences with trailing commas', () => {
    const messy = "Here is the JSON:\n```json\n{ \n  \"a\": 1, \n  \"b\": [2, 3,],\n}\n```";
    const obj = cleanJson(messy) as any;
    expect(obj).toEqual({ a: 1, b: [2, 3] });
  });

  it('removes comments and fixes commas', () => {
    const messy = "{\n  \"a\": 1, // comment\n  \"b\": 2 /* block */,\n}";
    const obj = cleanJson(messy) as any;
    expect(obj).toEqual({ a: 1, b: 2 });
  });

  it('handles single quotes and unquoted keys', () => {
    const messy = "{ a: 'x', b: [1,2,], }";
    const obj = cleanJson(messy) as any;
    expect(obj).toEqual({ a: 'x', b: [1, 2] });
  });
});

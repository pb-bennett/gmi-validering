// Fail-closed size tokens (2026-12-03 consolidated styling repair). Every use of a size token carries its Standard
// value as a literal fallback, so a missing or late token block degrades to the accepted laptop geometry instead of
// auto widths, content-sized inspectors or unstyled footers. Source contracts that pin a token use compare the
// source with the fallbacks removed; tests/designTokensContract.test.mjs checks the fallbacks themselves.

// Scalar size tokens and their Standard values (globals.css). The frame and inspector tokens are expressions; their
// fallbacks are checked where they are used.
export const SIZE_TOKEN_STANDARD = Object.freeze({
  'font-table': '10px', 'font-caption': '11px', 'font-compact': '12px', 'font-body': '13px', 'font-heading-sm': '14px',
  'font-heading': '16px', 'font-title': '18px', 'control-dense': '24px', 'control-compact': '28px', 'control': '32px',
  'control-footer': '40px', 'map-control': '36px', 'icon-step': '0px', 'icon-dense': '14px', 'icon': '16px',
  'icon-close': '20px', 'wizard-margin-x': '16px', 'wizard-margin-y': '16px', 'sidebar-default': '380px',
});

// Every var(--gmi-<name>, <fallback>) in the text, with balanced parentheses in the fallback.
export function sizeTokenUses(text) {
  const uses = [];
  const pattern = /var\(--gmi-([\w-]+)(,)?/g;
  for (let match; (match = pattern.exec(text));) {
    let depth = 1, end = pattern.lastIndex;
    for (; end < text.length && depth; end++) {
      if (text[end] === '(') depth++;
      else if (text[end] === ')') depth--;
    }
    uses.push({ name: match[1], fallback: match[2] ? text.slice(pattern.lastIndex, end - 1).trim() : null, start: match.index, end });
  }
  return uses;
}

// The text as it was written before the fallbacks: var(--gmi-x, V) → var(--gmi-x), and the Tailwind arbitrary value
// prop-[var(--gmi-x)] → the shorthand prop-(--gmi-x).
export function withoutSizeTokenFallbacks(text) {
  let out = '', at = 0;
  for (const use of sizeTokenUses(text)) {
    if (use.start < at) continue;
    out += text.slice(at, use.start) + (use.fallback === null ? text.slice(use.start, use.end) : `var(--gmi-${use.name})`);
    at = use.end;
  }
  out += text.slice(at);
  return out.replace(/-\[var\((--gmi-[\w-]+)\)\]/g, '-($1)');
}

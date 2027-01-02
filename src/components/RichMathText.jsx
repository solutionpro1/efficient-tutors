import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatPlainSegment(text = "") {
  let safe = escapeHtml(text);
  // Bold (**text**), Italic (*text*), Underline (__text__), Superscript (^2^), Subscript (~2~)
  safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/\*(.+?)\*/g, "<em>$1</em>");
  safe = safe.replace(/__(.+?)__/g, "<u>$1</u>");
  safe = safe.replace(/\n/g, "<br/>");
  return safe;
}

function renderLatex(expr, displayMode) {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return `<span class="text-rose-600 font-mono text-xs">${escapeHtml(expr)}</span>`;
  }
}

/**
 * Renders mixed plain text, simple formatting (**bold**, *italic*, __underline__),
 * inline LaTeX ($...$), and block LaTeX ($$...$$) with mobile overflow protection.
 */
export default function RichMathText({ text = "", className = "" }) {
  const html = useMemo(() => {
    const raw = String(text || "");
    if (!raw) return "";

    // Split on $$...$$ (block math) or $...$ (inline math)
    const tokenRegex = /(\$\$[\s\S]+?\$\$|\$(?!\$)[^$\n]+?\$)/g;
    const parts = raw.split(tokenRegex);

    return parts
      .map((part) => {
        if (!part) return "";
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const inner = part.slice(2, -2);
          return `<span class="block my-2 overflow-x-auto py-1">${renderLatex(
            inner,
            true
          )}</span>`;
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const inner = part.slice(1, -1);
          return `<span class="inline-block align-middle max-w-full overflow-x-auto">${renderLatex(
            inner,
            false
          )}</span>`;
        }
        return formatPlainSegment(part);
      })
      .join("");
  }, [text]);

  return (
    <span
      className={`leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
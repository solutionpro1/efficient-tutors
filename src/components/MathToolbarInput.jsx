import { useRef, useState } from "react";
import { Bold, Italic, Underline, Sigma, Eye } from "lucide-react";
import RichMathText from "./RichMathText";

const QUICK_MATH = [
  { label: "a/b", title: "Fraction", insert: "$\\frac{a}{b}$", select: [7, 8] },
  { label: "√x", title: "Square Root / Surd", insert: "$\\sqrt{x}$", select: [7, 8] },
  { label: "ⁿ√x", title: "nth Root", insert: "$\\sqrt[3]{x}$", select: [10, 11] },
  { label: "xⁿ", title: "Power / Index", insert: "$x^{2}$", select: [4, 5] },
  { label: "xₙ", title: "Subscript", insert: "$x_{1}$", select: [4, 5] },
  { label: "∫", title: "Integral", insert: "$\\int_{a}^{b} x\\,dx$" },
  { label: "∑", title: "Summation", insert: "$\\sum_{i=1}^{n} x_i$" },
];

const GREEK_AND_SYMBOLS = [
  { label: "α", title: "Alpha", insert: "$\\alpha$" },
  { label: "β", title: "Beta", insert: "$\\beta$" },
  { label: "γ", title: "Gamma", insert: "$\\gamma$" },
  { label: "δ", title: "Delta", insert: "$\\delta$" },
  { label: "Δ", title: "Capital Delta", insert: "$\\Delta$" },
  { label: "ε", title: "Epsilon", insert: "$\\varepsilon$" },
  { label: "η", title: "Eta", insert: "$\\eta$" },
  { label: "θ", title: "Theta", insert: "$\\theta$" },
  { label: "λ", title: "Lambda", insert: "$\\lambda$" },
  { label: "μ", title: "Mu", insert: "$\\mu$" },
  { label: "π", title: "Pi", insert: "$\\pi$" },
  { label: "Ω", title: "Omega", insert: "$\\Omega$" },
  { label: "±", title: "Plus-Minus", insert: "$\\pm$" },
  { label: "×", title: "Multiply", insert: "$\\times$" },
  { label: "÷", title: "Divide", insert: "$\\div$" },
  { label: "≤", title: "Less or Equal", insert: "$\\leq$" },
  { label: "≥", title: "Greater or Equal", insert: "$\\geq$" },
  { label: "≠", title: "Not Equal", insert: "$\\neq$" },
  { label: "≈", title: "Approx", insert: "$\\approx$" },
  { label: "°", title: "Degrees", insert: "$^\\circ$" },
  { label: "→", title: "Reaction Arrow", insert: "$\\rightarrow$" },
  { label: "⇌", title: "Equilibrium", insert: "$\\rightleftharpoons$" },
];

export default function MathToolbarInput({
  label,
  value = "",
  onChange,
  placeholder = "",
  multiline = false,
  rows = 3,
  required = false,
  compact = false,
}) {
  const inputRef = useRef(null);
  const [showSymbols, setShowSymbols] = useState(false);

  function wrapSelection(prefix, suffix, fallbackText = "text") {
    const el = inputRef.current;
    const current = String(value || "");
    if (!el) {
      onChange(`${current}${prefix}${fallbackText}${suffix}`);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || fallbackText;
    const next =
      current.slice(0, start) + prefix + selected + suffix + current.slice(end);
    onChange(next);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    });
  }

  function insertSnippet(snippet, selectRange = null) {
    const el = inputRef.current;
    const current = String(value || "");
    if (!el) {
      onChange(`${current}${snippet}`);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    onChange(next);

    requestAnimationFrame(() => {
      el.focus();
      if (selectRange) {
        el.setSelectionRange(start + selectRange[0], start + selectRange[1]);
      } else {
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      }
    });
  }

  const hasRichContent = /\$|\*\*|\*|__/.test(String(value || ""));

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
          {label}
        </label>
      )}

      <div className="rounded-xl border border-navy/15 bg-white focus-within:border-gold overflow-hidden">
        {/* Formatting & Math Toolbar */}
        <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-cream/70 border-b border-navy/10">
          <button
            type="button"
            title="Bold"
            onClick={() => wrapSelection("**", "**", "bold")}
            className="p-1.5 rounded-lg hover:bg-navy/10 text-navy"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Italic"
            onClick={() => wrapSelection("*", "*", "italic")}
            className="p-1.5 rounded-lg hover:bg-navy/10 text-navy"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Underline"
            onClick={() => wrapSelection("__", "__", "underlined")}
            className="p-1.5 rounded-lg hover:bg-navy/10 text-navy"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-navy/15 mx-0.5" />

          {(compact ? QUICK_MATH.slice(0, 5) : QUICK_MATH).map((item) => (
            <button
              key={item.title}
              type="button"
              title={item.title}
              onClick={() => insertSnippet(item.insert, item.select)}
              className="px-2 py-1 rounded-lg bg-white border border-navy/10 hover:border-gold text-[11px] font-bold text-navy transition-colors"
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowSymbols((s) => !s)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              showSymbols
                ? "bg-navy text-gold border-navy"
                : "bg-white text-navy border-navy/10 hover:border-gold"
            }`}
          >
            <Sigma className="w-3 h-3" /> Symbols
          </button>
        </div>

        {/* Collapsible Greek & Math Symbols Drawer */}
        {showSymbols && (
          <div className="flex flex-wrap gap-1 p-2 bg-slate-50 border-b border-navy/10">
            {GREEK_AND_SYMBOLS.map((sym) => (
              <button
                key={sym.title}
                type="button"
                title={sym.title}
                onClick={() => insertSnippet(sym.insert)}
                className="w-7 h-7 rounded-lg bg-white border border-navy/10 hover:border-gold hover:bg-cream text-xs font-bold text-navy flex items-center justify-center"
              >
                {sym.label}
              </button>
            ))}
          </div>
        )}

        {/* Input / Textarea */}
        {multiline ? (
          <textarea
            ref={inputRef}
            rows={rows}
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 text-sm text-navy focus:outline-none resize-y"
          />
        ) : (
          <input
            ref={inputRef}
            type="text"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-2 text-sm text-navy focus:outline-none"
          />
        )}

        {/* Live Student Preview */}
        {hasRichContent && (
          <div className="px-3.5 py-2 bg-emerald-50/60 border-t border-emerald-200/70 text-xs text-navy">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800 mr-2">
              <Eye className="w-3 h-3" /> Preview:
            </span>
            <RichMathText text={value} className="text-sm text-navy" />
          </div>
        )}
      </div>
    </div>
  );
}
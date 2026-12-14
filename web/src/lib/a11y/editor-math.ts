// Some rich-text editors discard MathML tags but keep their children, e.g. x² becomes x2.
// Only transform clipboard HTML. The standalone page and ZIP keep native MathML.
const escapeText = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function linear(node: Element): string {
  const children = Array.from(node.children);
  const parts = children.map(linear);
  const name = node.localName;
  if (node.hasAttribute("mathvariant") || node.hasAttribute("linethickness")) {
    throw Error("Ambiguous mathematical notation");
  }
  if (!parts.length && ["mi", "mn", "mo", "mtext"].includes(name)) return escapeText(node.textContent ?? "");
  if (name === "mspace") return " ";
  if (name === "math" || name === "mrow") return parts.join("");
  if (name === "msqrt") return "√(" + parts.join("") + ")";
  if (parts.length === 2) {
    if (name === "mfrac") return `((${parts[0]})/(${parts[1]}))`;
    if (name === "mroot") return `<sup>${parts[1]}</sup>√(${parts[0]})`;
    if (name === "msub" || name === "msup") {
      const tag = name === "msub" ? "sub" : "sup";
      const base = children[0].localName === "mrow" ? `(${parts[0]})` : parts[0];
      return `${base}<${tag}>${parts[1]}</${tag}>`;
    }
  }
  throw Error("Unsupported formula structure");
}

export function editorCopy(html: string) {
  if (!/<math[\s>]/i.test(html)) return { html, math: false };
  const doc = new DOMParser().parseFromString(html, "text/html");
  const formulas = doc.querySelectorAll("math");
  for (const formula of formulas) {
    const wrapper = formula.parentElement;
    if (!wrapper?.matches('[role="math"]') || !wrapper.getAttribute("aria-label")?.trim()) {
      throw Error("Missing formula label");
    }
    const text = linear(formula);
    if (!text.trim()) throw Error("Empty formula");
    const visual = doc.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    visual.innerHTML = text;
    // Orca traverses a math role looking for MathML children. A linear rendering
    // has none, so expose it as one named graphic, with the original spoken text.
    wrapper.setAttribute("role", "img");
    formula.replaceWith(visual);
  }
  return { html: doc.body.innerHTML, math: true };
}

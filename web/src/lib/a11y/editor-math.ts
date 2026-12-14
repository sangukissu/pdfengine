// Some rich-text editors discard MathML tags but keep their children, e.g. x² becomes x2.
// Only transform clipboard HTML. The standalone page and ZIP keep native MathML.
const escapeText = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const OVER_BARS = new Set(["¯", "‾", "―", "—", "-", "\u0304", "\u0305"]);

// Keep row and cell boundaries even if the destination strips all styling.
// Only handle fenced rectangular arrays. Other MathML tables can encode layout.
function linearGrid(node: Element): string {
  const left = node.previousElementSibling?.textContent;
  const right = node.nextElementSibling?.textContent;
  const cases = left === "{" && !right;
  const pair = (left ?? "") + (right ?? "");
  const rows = Array.from(node.children);
  const width = rows[0]?.childElementCount;
  if ((!cases && !["()", "[]", "{}", "||", "‖‖"].includes(pair)) ||
      !width || (cases && width !== 2) || node.querySelector("[columnspan],[rowspan],mtable")) {
    throw Error("Unsupported formula structure");
  }
  return rows.map(row => {
    if (row.localName !== "mtr" || row.childElementCount !== width) throw Error("Unsupported formula structure");
    const cells = Array.from(row.children, cell => {
      if (cell.localName !== "mtd" || !cell.children.length) throw Error("Unsupported formula structure");
      const value = Array.from(cell.children, linear).join("");
      if (!value.trim()) throw Error("Unsupported formula structure");
      return value;
    });
    return cases ? cells.join(", ") : "[" + cells.join(", ") + "]";
  }).join("; ");
}

function linear(node: Element): string {
  const children = Array.from(node.children);
  const name = node.localName;
  if (node.hasAttribute("mathvariant") || node.hasAttribute("linethickness")) {
    throw Error("Ambiguous mathematical notation");
  }
  if (name === "mtable") return linearGrid(node);
  const parts = children.map(linear);
  if (!parts.length && ["mi", "mn", "mo", "mtext"].includes(name)) return escapeText(node.textContent ?? "");
  if (name === "mspace") return " ";
  if (name === "math" || name === "mrow") return parts.join("");
  if (name === "msqrt") return "√(" + parts.join("") + ")";
  const wrapBase = (child: Element, text: string) =>
    child.localName === "mrow" && !(text.startsWith("(") && text.endsWith(")")) ? `(${text})` : text;
  if (parts.length === 2) {
    if (name === "mfrac") return `((${parts[0]})/(${parts[1]}))`;
    if (name === "mroot") return `<sup>${parts[1]}</sup>√(${parts[0]})`;
    if (name === "msub" || name === "msup") {
      const tag = name === "msub" ? "sub" : "sup";
      return `${wrapBase(children[0], parts[0])}<${tag}>${parts[1]}</${tag}>`;
    }
    if (name === "munder") return `${wrapBase(children[0], parts[0])}<sub>${parts[1]}</sub>`;
    if (name === "mover") {
      const accent = (children[1].textContent ?? "").trim();
      if (OVER_BARS.has(accent)) return `${parts[0]}\u0304`;
      if (accent === "^" || accent === "ˆ") return `${parts[0]}\u0302`;
      if (accent === "~" || accent === "˜") return `${parts[0]}\u0303`;
      return `${wrapBase(children[0], parts[0])}<sup>${parts[1]}</sup>`;
    }
  }
  if (parts.length === 3 && (name === "msubsup" || name === "munderover")) {
    return `${wrapBase(children[0], parts[0])}<sub>${parts[1]}</sub><sup>${parts[2]}</sup>`;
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

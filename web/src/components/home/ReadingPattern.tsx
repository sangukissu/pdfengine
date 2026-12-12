import { Mark } from "./Mark";
import "./reading-pattern.css";

// Each row converges on the mark, then branches into a tagged PDF element.
// In the shared 300-unit view, the mark sits at y=186 (62%).
const rows = [
  { tag: "H1", edge: 51, center: 162 },
  { tag: "P", edge: 120, center: 178 },
  { tag: "Table", edge: 189, center: 194 },
  { tag: "Figure", edge: 258, center: 210 },
];

const fragments = [
  "12 4 2 4 4 5 18 3 7 4 1 3",
  "1 3 3 3 9 4 2 5 1 4 6 4",
  "4 5 13 4 1 4 9 3 3 6",
  "18 4 6 3 2 4 5 5 1 4",
  "3 3 2 5 3 4 10 4 6 5",
  "8 4 2 4 5 3 12 4 1 3",
  "2 4 13 4 5 4 1 4 12 5",
];

function SourceText() {
  return (
    <svg className="reading-source" viewBox="0 0 600 300" preserveAspectRatio="none">
      {rows.map(({ tag, edge, center }, row) => (
        <g key={tag}>
          {fragments.map((dash, i) => {
            const y = edge + (i - 3) * 6;
            const end = center + (i - 3) * 1.2;
            const x = 64 + ((row * 53 + i * 37) % 108);
            return (
              <path key={dash} d={`M0 ${y} H${x} C370 ${y} 398 ${end} 600 ${end}`}
                strokeDasharray={dash} strokeDashoffset={row * 17} opacity={0.5 - Math.abs(i - 3) * 0.08} />
            );
          })}
        </g>
      ))}
    </svg>
  );
}

// Small typographic samples use a common baseline at y=0.
function Sample({ tag }: { tag: string }) {
  switch (tag) {
    case "H1":
      return <path d="M4 0h64m15 0h32m15 0h79m15 0h49" strokeWidth="6" />;
    case "P":
      return (
        <path d="M2 -10h298 M2 -3h298 M2 4h298 M2 11h172"
          strokeDasharray="25 9 43 8 14 7 30 8 37 8 22 7 29 8 20 8 14 8" strokeWidth="2.6" />
      );
    case "Table":
      return (
        <g strokeWidth="4" strokeDasharray="34 12">
          <path d="M3 -9h297" />
          <path d="M3 0h297 M3 9h297" opacity=".54" />
        </g>
      );
    case "Figure":
      return (
        <path strokeWidth="3" d={[12, 21, 15, 8, 5, 9, 18, 29, 21, 27, 35, 24, 14, 10, 7, 13, 18, 22, 27, 19, 25, 32, 17, 9, 14, 18, 24, 32, 28, 15, 20, 11, 8, 13, 16, 26, 20, 18]
          .map((h, i) => `M${i * 8 + 3} 16v-${h}`).join(" ")} />
      );
  }
}

export function ReadingPattern() {
  return (
    <div className="hero-pattern" aria-hidden="true">
      <SourceText />
      <Mark className="reading-mark" />
      <svg className="reading-branches" viewBox="0 0 300 300" preserveAspectRatio="none">
        {rows.map(({ tag, edge, center }) => (
          <path key={tag} d={`M0 ${center} C160 ${center} 155 ${edge} 300 ${edge}`} />
        ))}
      </svg>
      <div className="reading-tags">
        {rows.map(({ tag, edge }) => (
          <div key={tag} className="reading-tag" style={{ top: edge / 3 + "%" }}>
            <span>{`<${tag}>`}</span>
            <svg viewBox="0 -20 300 40" preserveAspectRatio="none"><Sample tag={tag} /></svg>
          </div>
        ))}
      </div>
    </div>
  );
}

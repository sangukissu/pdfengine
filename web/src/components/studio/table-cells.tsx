import type { TableBlock } from "@/lib/a11y/ast-schema";
import { HELP } from "@/components/app/ui";
import { hasNotation, NotationFields } from "./notation-fields";

type Rows = TableBlock["rows"];

/** An earlier row can occupy the first column of a later row. */
export function tableLayout(rows: Rows) {
  const until: number[] = [];
  const columns = rows.map((row, i) => {
    let x = 0;
    return row.map(cell => {
      while (until[x] > i) x++;
      const position = x;
      for (let k = 0; k < cell.colspan; k++) until[x++] = i + cell.rowspan;
      return position;
    });
  });
  return { columns, width: until.length };
}

export function TableCells({ block, onChange }: { block: TableBlock; onChange: (b: TableBlock) => void }) {
  const { columns, width } = tableLayout(block.rows);
  function update(row: number, column: number, patch: Partial<Rows[number][number]>) {
    const rows = block.rows.map((r, i) => i !== row ? r :
      r.map((cell, j) => j !== column ? cell : { ...cell, ...patch }));
    onChange({ ...block, rows });
  }
  return (
    <>
      <div tabIndex={0} role="region" aria-label={block.caption ? `Cells of ${block.caption}` : "Table cells"}
        className="plate-corners-xs max-h-72 overflow-auto bg-surface-2 p-1 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/35">
        <table className="w-full border-separate border-spacing-0.5 text-left text-[13px]">
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => {
                  const label = `Row ${i+1}, column ${columns[i][j]+1}`;
                  const text = cell.runs?.length ? cell.runs.map(r => r.text).join("") : cell.text;
                  const heading = i < block.header_rows || cell.is_header || (block.has_row_headers && columns[i][j] === 0);
                  return (
                    <td key={j} colSpan={cell.colspan} rowSpan={cell.rowspan} className="p-0">
                      {cell.runs && hasNotation(cell.runs) ? (
                        <NotationFields label={label} runs={cell.runs}
                          onChange={runs => update(i, j, { runs, text: runs.map(r => r.math_latex || r.text).join("") })} />
                      ) : (
                        <textarea aria-label={label} rows={Math.min(5, text.split("\n").length)}
                          value={text} onChange={e => update(i, j, { text: e.target.value, runs: null })}
                          className={`block w-full min-w-[84px] resize-y rounded-[8px] px-2 py-1.5 text-[13px] text-ink outline-none focus:shadow-[0_0_0_2px_var(--primary)] ${heading ? "bg-surface-4 font-medium" : "bg-surface"}`} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={HELP}>{block.rows.length} rows × {width} columns</p>
    </>
  );
}

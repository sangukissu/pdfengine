"use client";

import { Plus, Trash2 } from "lucide-react";
import type { FormFieldBlock } from "@/lib/a11y/ast-schema";
import { FIELD_TYPE_LABELS } from "./block-editor-card";
import { FIELD_SM, ICON_BTN_SM, LABEL, ON_PLATE_SM, SELECT_SM } from "@/components/app/ui";

export function FormTab({
  fields,
  previewSrcDoc,
  onAdd,
  onUpdate,
  onRemove,
}: {
  fields: FormFieldBlock[];
  previewSrcDoc: string;
  onAdd: () => void;
  onUpdate: (next: FormFieldBlock) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] leading-[1.55] text-ink-5">
          These become the questions on your web form.
        </p>
        <button type="button" onClick={onAdd} className={ON_PLATE_SM}>
          <Plus className="size-4" aria-hidden="true" />
          Add a question
        </button>
      </div>

      {fields.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-ink-6">No questions yet.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {fields.map((ff, i) => (
            <li
              key={ff.id}
              className="plate-corners-sm grid gap-3 bg-surface p-3.5 shadow-[var(--plate-shadow),0_0_0_1px_rgb(var(--edge-rgb)/0.06)] sm:grid-cols-2 sm:p-4"
            >
              <label className={LABEL}>
                Question {i + 1}
                <input
                  type="text"
                  value={ff.label}
                  onChange={(e) => onUpdate({ ...ff, label: e.target.value })}
                  className={`${FIELD_SM} mt-1.5`}
                />
              </label>
              <label className={LABEL}>
                Answer type
                <select
                  value={ff.field_type}
                  onChange={(e) => onUpdate({ ...ff, field_type: e.target.value as FormFieldBlock["field_type"] })}
                  className={`${SELECT_SM} mt-1.5`}
                >
                  {Object.entries(FIELD_TYPE_LABELS).map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Section <span className="font-normal text-ink-6">(optional)</span>
                <input
                  type="text"
                  value={ff.section || ""}
                  onChange={(e) => onUpdate({ ...ff, section: e.target.value || null })}
                  className={`${FIELD_SM} mt-1.5`}
                />
              </label>
              <label className={LABEL}>
                Hint <span className="font-normal text-ink-6">(optional)</span>
                <input
                  type="text"
                  value={ff.help_text || ""}
                  onChange={(e) => onUpdate({ ...ff, help_text: e.target.value || null })}
                  className={`${FIELD_SM} mt-1.5`}
                />
              </label>
              {(ff.field_type === "radio" || ff.field_type === "select") && (
                <label className={`${LABEL} sm:col-span-2`}>
                  Choices, separated by commas
                  <input
                    type="text"
                    value={ff.options.join(", ")}
                    onChange={(e) =>
                      onUpdate({
                        ...ff,
                        options: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className={`${FIELD_SM} mt-1.5`}
                  />
                </label>
              )}
              <div className="flex items-center justify-between sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
                  <input
                    type="checkbox"
                    className="app-check"
                    checked={ff.required}
                    onChange={(e) => onUpdate({ ...ff, required: e.target.checked })}
                  />
                  Required
                </label>
                <button
                  type="button"
                  onClick={() => onRemove(ff.id)}
                  aria-label={`Remove question ${i + 1}`}
                  className={ICON_BTN_SM}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <h3 className="px-1 text-[15.5px] font-medium tracking-[-0.015em] text-ink">Preview</h3>
        <div className="plate-corners-sm mt-2 overflow-hidden bg-white shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
          <iframe title="Web form preview" sandbox="" srcDoc={previewSrcDoc} className="h-96 w-full bg-white" />
        </div>
      </div>
    </div>
  );
}

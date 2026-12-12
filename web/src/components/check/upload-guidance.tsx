import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheckIcon } from "@/components/icons";
import { FOCUS, INLINE_LINK } from "@/components/app/ui";

/** Only the picker needs this notice. Remember the first view per account on this device. */
export function UploadGuidance({ accountId }: { accountId: string }) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const key = `pdftoua:upload-guidance:v1:${accountId}`;
    try {
      if (localStorage.getItem(key)) return;
      setExpanded(true);
      localStorage.setItem(key, "seen");
    } catch {
      setExpanded(true);
    }
  }, [accountId]);

  return (
    <div className="text-[13.5px] leading-[1.55] text-ink-5">
      <button
        type="button"
        aria-controls="upload-guidance"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className={`touch-target relative inline-flex items-center gap-2 rounded-md text-ink-4 hover:text-ink ${FOCUS}`}
      >
        <ShieldCheckIcon size={16} />
        Upload guidelines
        <span aria-hidden="true" className="text-base text-ink-6">{expanded ? "−" : "+"}</span>
      </button>
      <div id="upload-guidance" hidden={!expanded} className="mt-2 max-w-[68ch] pl-6">
        <p>
          <strong className="font-medium text-ink">Your files stay private</strong> (we delete uploads after 14 days.
          You can delete them sooner. Never used for AI training). Do not upload sensitive personal records — no patient
          health info (HIPAA/PHI), private student records (FERPA), or Social Security numbers.{" "}
          <Link href="/privacy" className={INLINE_LINK}>Privacy</Link>
          {" · "}
          <Link href="/terms" className={INLINE_LINK}>Terms</Link>
        </p>
      </div>
    </div>
  );
}

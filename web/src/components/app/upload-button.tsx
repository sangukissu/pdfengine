import Link from "next/link";
import { FilePlusIcon } from "@/components/icons";
import { PRIMARY_PLAIN_SM } from "./ui";

/** Routes every "Fix another PDF" / "Upload again" action to the single /fix upload flow. */
export function UploadButton({ label = "Fix a PDF" }: { label?: string }) {
  return (
    <Link href="/fix" className={PRIMARY_PLAIN_SM}>
      <FilePlusIcon size={16} className="size-4" />
      {label}
    </Link>
  );
}

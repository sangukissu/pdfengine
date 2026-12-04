"use client";

import { useRouter } from "next/navigation";
import { DeleteDocumentButton } from "./delete-document-modal";

export function DashboardDeleteAction({
  documentId,
  filename,
}: {
  documentId: string;
  filename: string;
}) {
  const router = useRouter();
  return (
    <DeleteDocumentButton
      documentId={documentId}
      filename={filename}
      variant="compact"
      onDeleted={() => router.refresh()}
    />
  );
}

import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream } from "pdf-lib";

export interface FormReport {
  xfa: boolean;
  hasFields: boolean;
}

// Do not call getForm(). It removes XFA packets from the document.
// Inspect only the catalog and form dictionary. No XML or field values are read.
export async function inspectFormKind(data: ArrayBuffer): Promise<FormReport> {
  const doc = await PDFDocument.load(data, { updateMetadata: false, throwOnInvalidObject: true });
  if (!doc.getPageCount() || doc.getPageCount() > 150) throw new Error("Unsupported page count");
  const form = doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
  const packet = form?.lookup(PDFName.of("XFA"));
  const fields = form?.lookupMaybe(PDFName.of("Fields"), PDFArray);
  if (packet && !(packet instanceof PDFStream || packet instanceof PDFArray)) {
    throw new Error("Invalid form data");
  }
  return {
    xfa: packet instanceof PDFStream || (packet instanceof PDFArray && packet.size() > 0),
    hasFields: (fields?.size() ?? 0) > 0,
  };
}

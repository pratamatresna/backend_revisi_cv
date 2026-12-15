import { renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import { CvPdf } from "../../templates/pdf/CvPdf";
import type { CV } from "../../types/cv";
import { applyDecisions } from "./exportCv";

export async function generatePdf(cv: CV, order: string[]) {
  const result = applyDecisions(cv, order);
  const buffer = await renderToBuffer(
    <CvPdf cv={result.cv} order={result.order} />,
  );
  const pdf = await PDFDocument.load(buffer);

  return {
    buffer,
    pageCount: pdf.getPageCount(),
  };
}

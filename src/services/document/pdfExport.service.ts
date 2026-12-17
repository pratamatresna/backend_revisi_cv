import React from "react";
import type { ReactElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import { CvPdf } from "../../templates/pdf/CvPdf.js";
import type { CV } from "../../types/cv.js";
import { applyDecisions } from "./exportCv.js";

export async function generatePdf(cv: CV, order: string[]) {
  const result = applyDecisions(cv, order);
  const element = React.createElement(CvPdf, {
    cv: result.cv,
    order: result.order,
  }) as unknown as ReactElement<DocumentProps>;
  const buffer = await renderToBuffer(element);
  const pdf = await PDFDocument.load(buffer);

  return {
    buffer,
    pageCount: pdf.getPageCount(),
  };
}

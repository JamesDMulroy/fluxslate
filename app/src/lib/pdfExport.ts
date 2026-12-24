/**
 * PDF Export Utility
 * Generates PDF files from FluxSlate documents (Notes, Documents, Code)
 */

import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import type { Tab } from "../types";
import { PAGE_SIZES, inToPx } from "../types";

export interface PDFExportOptions {
  /** Include headers/footers (Doc mode only) */
  includeHeadersFooters?: boolean;
  /** PDF filename (without .pdf extension) */
  filename?: string;
  /** Page size override (default: from tab settings or Letter) */
  pageSize?: "letter" | "a4" | "legal" | "a5" | "b5" | "tabloid";
  /** Orientation */
  orientation?: "portrait" | "landscape";
  /** Quality (0.1-1.0, higher = better quality but larger file) */
  quality?: number;
}

/**
 * Export a tab to PDF
 * @param tab - The tab to export
 * @param options - PDF export options
 */
export async function exportToPDF(
  tab: Tab,
  options: PDFExportOptions = {}
): Promise<void> {
  try {
    // For rich text (notes/docs), render the editor content
    if (tab.language === "fluxslate") {
      await exportRichTextToPDF(tab, options);
    } else {
      // For code, render as plain text with syntax highlighting
      await exportCodeToPDF(tab, options);
    }
  } catch (error) {
    console.error("PDF export failed:", error);
    throw new Error(`PDF export failed: ${error}`);
  }
}

/**
 * Export rich text (Notes/Document mode) to PDF
 */
async function exportRichTextToPDF(
  tab: Tab,
  options: PDFExportOptions
): Promise<void> {
  const { filename = tab.title || "document", quality = 0.95 } = options;

  // Find the rich editor element
  const editorElement = document.querySelector(".ProseMirror") as HTMLElement;
  if (!editorElement) {
    throw new Error("Editor content not found");
  }

  // Determine page size
  const pageSize = options.pageSize || tab.pageSize || "letter";
  const pageDimensions = PAGE_SIZES[pageSize];
  const orientation =
    options.orientation ||
    (pageDimensions.widthIn > pageDimensions.heightIn
      ? "landscape"
      : "portrait");

  // Create jsPDF instance
  const pdf = new jsPDF({
    orientation,
    unit: "in",
    format: [pageDimensions.widthIn, pageDimensions.heightIn],
  });

  // Clone the editor content to avoid modifying the live editor
  const clone = editorElement.cloneNode(true) as HTMLElement;
  clone.style.position = "absolute";
  clone.style.left = "-9999px";
  clone.style.top = "0";
  clone.style.width = `${inToPx(pageDimensions.widthIn)}px`;
  document.body.appendChild(clone);

  try {
    // Render to canvas
    const canvas = await html2canvas(clone, {
      scale: 2, // Higher scale = better quality
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: inToPx(pageDimensions.widthIn),
    });

    // Calculate dimensions
    const imgWidth = pageDimensions.widthIn;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const pageHeight = pageDimensions.heightIn;

    let position = 0;
    let pageCount = 1;

    // Add pages
    while (position < imgHeight) {
      if (pageCount > 1) {
        pdf.addPage();
      }

      // Add image to page
      const imgData = canvas.toDataURL("image/jpeg", quality);
      pdf.addImage(
        imgData,
        "JPEG",
        0,
        -position,
        imgWidth,
        imgHeight,
        undefined,
        "FAST"
      );

      // Add headers/footers if in Doc mode
      if (
        tab.docMode === "doc" &&
        options.includeHeadersFooters !== false
      ) {
        addHeaderFooter(pdf, tab, pageCount, imgHeight / pageHeight);
      }

      position += pageHeight;
      pageCount++;
    }

    // Save PDF
    pdf.save(`${filename}.pdf`);
  } finally {
    // Cleanup
    document.body.removeChild(clone);
  }
}

/**
 * Export code editor content to PDF
 */
async function exportCodeToPDF(
  tab: Tab,
  options: PDFExportOptions
): Promise<void> {
  const { filename = tab.title || "code", orientation = "portrait" } = options;

  // Create PDF with A4 page size
  const pdf = new jsPDF({
    orientation,
    unit: "in",
    format: "a4",
  });

  // Use monospace font
  pdf.setFont("courier");
  pdf.setFontSize(10);

  const lines = tab.content.split("\n");
  const pageHeight = 11; // A4 height in inches
  const lineHeight = 0.18; // inches per line
  const margin = 0.5;
  const maxLinesPerPage = Math.floor((pageHeight - 2 * margin) / lineHeight);

  let currentLine = 0;
  let pageCount = 1;

  while (currentLine < lines.length) {
    if (pageCount > 1) {
      pdf.addPage();
    }

    // Add filename header
    pdf.setFontSize(8);
    pdf.setTextColor(128, 128, 128);
    pdf.text(`${tab.title} (${tab.language})`, margin, margin / 2);

    // Reset font for content
    pdf.setFontSize(10);
    pdf.setTextColor(0, 0, 0);

    // Add lines for this page
    const endLine = Math.min(currentLine + maxLinesPerPage, lines.length);
    for (let i = currentLine; i < endLine; i++) {
      const y = margin + (i - currentLine) * lineHeight;
      pdf.text(lines[i] || " ", margin, y);
    }

    // Page number footer
    pdf.setFontSize(8);
    pdf.setTextColor(128, 128, 128);
    pdf.text(
      `Page ${pageCount}`,
      pdf.internal.pageSize.width / 2,
      pageHeight - margin / 2,
      { align: "center" }
    );

    currentLine = endLine;
    pageCount++;
  }

  pdf.save(`${filename}.pdf`);
}

/**
 * Add header and footer to PDF page
 */
function addHeaderFooter(
  pdf: jsPDF,
  tab: Tab,
  pageNumber: number,
  totalPages: number
): void {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginTop = tab.marginTop || 1;
  const marginBottom = tab.marginBottom || 1;

  pdf.setFontSize(10);
  pdf.setTextColor(128, 128, 128);

  // Header
  if (tab.headerText) {
    const headerText = tab.headerText;
    const headerAlign = tab.headerAlign || "center";
    const headerY = marginTop * 0.5;

    if (headerAlign === "left") {
      pdf.text(headerText, 0.5, headerY);
    } else if (headerAlign === "center") {
      pdf.text(headerText, pageWidth / 2, headerY, { align: "center" });
    } else {
      pdf.text(headerText, pageWidth - 0.5, headerY, { align: "right" });
    }
  }

  // Footer
  if (tab.footerText) {
    let footerText = tab.footerText;
    // Replace tokens
    footerText = footerText
      .replace(/\{page\}/g, pageNumber.toString())
      .replace(/\{pages\}/g, Math.ceil(totalPages).toString());

    const footerAlign = tab.footerAlign || "center";
    const footerY = pageHeight - marginBottom * 0.5;

    if (footerAlign === "left") {
      pdf.text(footerText, 0.5, footerY);
    } else if (footerAlign === "center") {
      pdf.text(footerText, pageWidth / 2, footerY, { align: "center" });
    } else {
      pdf.text(footerText, pageWidth - 0.5, footerY, { align: "right" });
    }
  }
}

/**
 * Export all open tabs to PDF (batch export)
 */
export async function exportAllTabsToPDF(
  tabs: Tab[],
  options: PDFExportOptions = {}
): Promise<void> {
  for (const tab of tabs) {
    try {
      await exportToPDF(tab, {
        ...options,
        filename: tab.title || `document-${tab.id}`,
      });
    } catch (error) {
      console.error(`Failed to export tab ${tab.id}:`, error);
    }
  }
}

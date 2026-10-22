import { Injectable } from "@nestjs/common";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const PDFDocument = require("pdfkit");

export interface WageSlipInput {
  payment: any;
  workerName: string;
  workerEmail?: string;
  workerPhone?: string;
  farmerName: string;
  farmName?: string;
}

export interface FinanceReportInput {
  farmerName: string;
  farmName?: string;
  rangeLabel: string;
  currency: string;
  totals: { revenue: number; expenses: number; netIncome: number };
  transactions: any[];
  generatedAt?: Date;
}

/**
 * Server-side PDF generation for wage slips and finance reports (Feature 5).
 * Everything is rendered from the same records the UI reads — no separate
 * numbers are computed here.
 */
@Injectable()
export class PdfService {
  private render(build: (doc: any) => void): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 48 });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (error: Error) => reject(error));
      try {
        build(doc);
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  private money(value: any, currency = "INR"): string {
    const amount = Number(value || 0);
    const formatted = Number.isFinite(amount)
      ? amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "0.00";
    return `${currency === "INR" ? "₹" : currency + " "}${formatted}`;
  }

  private heading(doc: any, title: string, subtitle?: string) {
    doc.fillColor("#14532d").fontSize(20).text(title);
    if (subtitle) {
      doc.moveDown(0.2);
      doc.fillColor("#6b7280").fontSize(9).text(subtitle);
    }
    doc.moveDown(0.8);
    doc.fillColor("#111827");
  }

  private keyValue(doc: any, rows: Array<[string, string]>) {
    const startY = doc.y;
    let y = startY;
    const left = 48;
    const right = 300;
    for (const [label, value] of rows) {
      doc.fontSize(9).fillColor("#6b7280").text(label, left, y, { width: 120 });
      doc.fontSize(10).fillColor("#111827").text(value || "—", 180, y, { width: 340 });
      y += 18;
    }
    doc.y = y + 6;
  }

  private footer(doc: any, note: string) {
    doc.fontSize(8).fillColor("#9ca3af").text(note, 48, 780, { width: 500 });
  }

  async wageSlip(input: WageSlipInput): Promise<Buffer> {
    const { payment } = input;
    const currency = payment.currency || "INR";
    return this.render((doc) => {
      this.heading(
        doc,
        "ByteFlow — Wage Slip",
        `Slip #${payment.id} · Generated ${new Date().toLocaleString("en-IN")}`,
      );

      this.keyValue(doc, [
        ["Worker", input.workerName || `Worker #${payment.workerId}`],
        ["Worker contact", input.workerEmail || input.workerPhone || "—"],
        ["Farmer", input.farmerName || `Farmer #${payment.farmerId}`],
        ["Farm", input.farmName || "—"],
        ["Pay period", `${payment.periodStart || "—"} to ${payment.periodEnd || "—"}`],
        ["Status", String(payment.status || "pending").toUpperCase()],
        ["Payment date", payment.paymentDate || "—"],
        ["Payment method", payment.paymentMethod || "—"],
        ["Transaction reference", payment.transactionRef || "—"],
      ]);

      doc.moveDown(0.4);
      doc.fontSize(12).fillColor("#14532d").text("Earnings breakdown");
      doc.moveDown(0.4);

      const rows: Array<[string, string]> = [
        ["Daily wage rate", this.money(payment.wageRate, currency)],
        ["Eligible days", String(payment.eligibleDays ?? 0)],
        ["Hours worked", String(payment.totalHoursWorked ?? 0)],
        ["Calculated amount", this.money(payment.calculatedAmount, currency)],
        ["Adjustments / actual amount", this.money(payment.actualAmount ?? payment.calculatedAmount, currency)],
        ["Deductions recorded", this.money(payment.deductions ?? 0, currency)],
      ];
      const startY = doc.y;
      let y = startY;
      for (const [label, value] of rows) {
        doc.fontSize(10).fillColor("#374151").text(label, 48, y, { width: 300 });
        doc.fontSize(10).fillColor("#111827").text(value, 380, y, { width: 160, align: "right" });
        y += 18;
      }
      doc.y = y + 8;

      const net = Number(payment.actualAmount ?? payment.calculatedAmount ?? 0);
      doc
        .rect(48, doc.y, 500, 34)
        .fillAndStroke("#f0fdf4", "#bbf7d0");
      const boxY = doc.y + 10;
      doc.fillColor("#14532d").fontSize(11).text("Net payable", 60, boxY);
      doc
        .fillColor("#14532d")
        .fontSize(13)
        .text(this.money(net, currency), 380, boxY - 1, { width: 150, align: "right" });
      doc.y = boxY + 40;

      if (payment.notes) {
        doc.fillColor("#374151").fontSize(9).text(`Notes: ${payment.notes}`, 48, doc.y, { width: 500 });
      }
      this.footer(
        doc,
        "Generated from ByteFlow wage records. This slip is an internal record and is not a bank statement or proof of transfer.",
      );
    });
  }

  async financeReport(input: FinanceReportInput): Promise<Buffer> {
    const generatedAt = input.generatedAt || new Date();
    const currency = input.currency || "INR";
    return this.render((doc) => {
      this.heading(
        doc,
        "ByteFlow — Finance Report",
        `${input.farmerName || "Farmer"}${input.farmName ? " · " + input.farmName : ""} · ${input.rangeLabel} · Generated ${generatedAt.toLocaleString("en-IN")}`,
      );

      doc.fontSize(11).fillColor("#14532d").text("Summary");
      doc.moveDown(0.3);
      this.keyValue(doc, [
        ["Revenue", this.money(input.totals.revenue, currency)],
        ["Expenses", this.money(input.totals.expenses, currency)],
        ["Net income", this.money(input.totals.netIncome, currency)],
        ["Transactions listed", String((input.transactions || []).length)],
      ]);

      doc.fontSize(11).fillColor("#14532d").text("Transactions");
      doc.moveDown(0.4);

      const columns = [
        { key: "date", label: "Date", width: 78 },
        { key: "type", label: "Type", width: 110 },
        { key: "recipient", label: "Counterparty", width: 150 },
        { key: "amount", label: "Amount", width: 90, align: "right" },
        { key: "status", label: "Status", width: 70 },
      ];
      let y = doc.y;
      const headerY = y;
      doc.fontSize(8).fillColor("#6b7280");
      let x = 48;
      for (const col of columns) {
        doc.text(col.label.toUpperCase(), x, headerY, { width: col.width, align: col.align || "left" });
        x += col.width;
      }
      y += 14;
      doc
        .moveTo(48, y)
        .lineTo(548, y)
        .strokeColor("#e5e7eb")
        .stroke();
      y += 6;

      for (const row of input.transactions || []) {
        if (y > 740) {
          doc.addPage();
          y = 48;
        }
        const values = [
          String(row.date || "").slice(0, 10),
          row.subtype || row.type || "",
          row.recipient || row.category || "—",
          this.money(row.amount, currency),
          String(row.status || ""),
        ];
        doc.fontSize(8).fillColor("#111827");
        x = 48;
        values.forEach((value, index) => {
          doc.text(String(value), x, y, {
            width: columns[index].width,
            align: columns[index].align || "left",
            ellipsis: true,
          });
          x += columns[index].width;
        });
        y += 15;
      }

      this.footer(
        doc,
        "Generated from ByteFlow finance records. Figures reflect recorded transactions only and exclude unrecorded cash movements.",
      );
    });
  }
}

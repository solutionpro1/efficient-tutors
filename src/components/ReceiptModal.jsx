import { jsPDF } from "jspdf";
import { Download, Printer, X, CheckCircle2, Clock } from "lucide-react";
import { SITE } from "../data/siteContent";

function formatNairaHtml(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatNgnPdf(amount) {
  return `NGN ${Number(amount || 0).toLocaleString("en-NG")}`;
}

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  const receiptNo = receipt.receipt_number || receipt.invoice_number || "RECEIPT";
  const paidDateText = receipt.paid_at
    ? new Date(receipt.paid_at).toLocaleString()
    : "Confirmed";
  const channelLabel =
    receipt.payment_channel === "test_bypass"
      ? "PAID (Test Mode)"
      : receipt.payment_channel === "manual_admin"
      ? "PAID (Manual Confirmation)"
      : "PAID (Paystack)";

  function handleDownloadPdf() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;

    // Navy Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 38, "F");

    doc.setTextColor(212, 175, 55);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(
      `${SITE.brandName.toUpperCase()}  •  OFFICIAL PAYMENT RECEIPT`,
      margin,
      14
    );

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text(String(receiptNo), margin, 24);

    doc.setTextColor(203, 213, 225);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Paid on: ${paidDateText}`, margin, 31);

    // Info Cards
    let y = 46;
    const colWidth = (contentWidth - 6) / 2;

    // Left: Billed To
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, colWidth, 28, 3, 3, "FD");

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("BILLED TO", margin + 4, y + 7);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(String(receipt.student_name || "Student"), margin + 4, y + 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      String(receipt.student_email || "—").slice(0, 38),
      margin + 4,
      y + 21
    );

    // Right: Payment Confirmation
    const rightX = margin + colWidth + 6;
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(rightX, y, colWidth, 28, 3, 3, "FD");

    doc.setTextColor(6, 95, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("PAYMENT CONFIRMATION", rightX + 4, y + 7);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`Status: ${channelLabel}`, rightX + 4, y + 13);
    doc.text(
      `Invoice: ${receipt.invoice_number || "—"}`,
      rightX + 4,
      y + 18.5
    );
    doc.text(
      `Ref: ${String(receipt.paystack_reference || "—").slice(0, 30)}`,
      rightX + 4,
      y + 24
    );

    // Table Header
    y = 84;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 9, "F");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("SUBJECT & 1-HOUR APPOINTMENTS", margin + 3, y + 6);
    doc.text("FREQUENCY", margin + 115, y + 6);
    doc.text("HOURS", pageWidth - margin - 3, y + 6, { align: "right" });

    y += 14;

    // Table Rows
    (receipt.items || []).forEach((item) => {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(String(item.subject_name || "Subject"), margin + 3, y);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const freqText = `${item.contacts_count} / ${
        item.frequency_type === "weekly" ? "week" : "month"
      }`;
      doc.text(freqText, margin + 115, y);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(`${item.monthly_hours} hrs`, pageWidth - margin - 3, y, {
        align: "right",
      });

      y += 5;

      // Appointment slots under each subject
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      (item.appointments || []).forEach((a) => {
        if (y > 265) {
          doc.addPage();
          y = 20;
        }
        const when =
          a.frequency_type === "weekly"
            ? `Every ${a.day_of_week}`
            : a.appointment_date;
        const slotLine = `• ${when} (${format12Hour(a.start_time)} - ${format12Hour(a.end_time)})`;
        doc.text(slotLine, margin + 5, y);
        y += 4.5;
      });

      // Row divider
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
      y += 6.5;
    });

    if (y > 245) {
      doc.addPage();
      y = 24;
    }

    // Total Summary Box
    y += 3;
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, y, contentWidth, 22, 3, 3, "F");

    doc.setTextColor(203, 213, 225);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      `Total Hours: ${receipt.total_hours} hrs/month @ ${formatNgnPdf(receipt.hourly_rate_ngn)}/hr`,
      margin + 5,
      y + 13
    );

    doc.setTextColor(212, 175, 55);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("TOTAL PAID", pageWidth - margin - 5, y + 8, { align: "right" });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text(formatNgnPdf(receipt.amount_ngn), pageWidth - margin - 5, y + 16, {
      align: "right",
    });

    y += 30;

    if (receipt.admin_note) {
      doc.setTextColor(71, 85, 105);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      const wrappedNote = doc.splitTextToSize(
        `Note: ${receipt.admin_note}`,
        contentWidth
      );
      doc.text(wrappedNote, margin, y);
      y += wrappedNote.length * 4.5 + 6;
    }

    // Footer
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8);
    doc.text(
      `${SITE.brandName} • www.efficientscholars.com • Official Electronic Receipt`,
      pageWidth / 2,
      286,
      { align: "center" }
    );

    const safeFileName = `Efficient-Tutors-${String(receiptNo).replace(/[^a-zA-Z0-9-_]/g, "")}.pdf`;
    doc.save(safeFileName);
  }

  function handlePrintStandalone() {
    const rowsHtml = (receipt.items || [])
      .map((item) => {
        const slots = (item.appointments || [])
          .map((a) => {
            const when =
              a.frequency_type === "weekly"
                ? `Every ${escapeHtml(a.day_of_week)}`
                : escapeHtml(a.appointment_date);
            return `<div>${when} • ${format12Hour(a.start_time)} – ${format12Hour(a.end_time)}</div>`;
          })
          .join("");

        return `
          <tr>
            <td style="padding:12px 8px;border-bottom:1px solid #e2e8f0;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(item.subject_name)}</div>
              <div style="font-size:12px;color:#475569;margin-top:4px;">${slots}</div>
            </td>
            <td style="padding:12px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">
              ${item.contacts_count} / ${item.frequency_type === "weekly" ? "week" : "month"}
            </td>
            <td style="padding:12px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#0f172a;">
              ${item.monthly_hours} hrs
            </td>
          </tr>
        `;
      })
      .join("");

    const printHtml = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Receipt ${escapeHtml(receiptNo)} — ${escapeHtml(SITE.brandName)}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 0; padding: 24px; background: #f8fafc; color: #0f172a; }
      .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
      .header { background: #0f172a; color: #fff; padding: 24px 28px; }
      .brand { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d4af37; font-weight: 700; margin: 0; }
      .title { font-size: 24px; margin: 8px 0 4px; }
      .sub { font-size: 12px; color: #cbd5e1; margin: 0; }
      .body { padding: 24px 28px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 22px; }
      .box { padding: 14px; border-radius: 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-size: 13px; }
      .box-paid { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
      th { text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b; padding: 10px 8px; border-bottom: 2px solid #cbd5e1; }
      .total-bar { display: flex; justify-content: space-between; align-items: center; padding-top: 16px; border-top: 2px solid #0f172a; }
      .actions { max-width: 720px; margin: 0 auto 14px; text-align: right; }
      .btn { background: #0f172a; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; }
      @media print { body { background: #fff; padding: 0; } .card { border: none; border-radius: 0; } .actions { display: none; } }
    </style>
  </head>
  <body>
    <div class="actions">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <div class="card">
      <div class="header">
        <p class="brand">${escapeHtml(SITE.brandName)} • Official Payment Receipt</p>
        <h1 class="title">${escapeHtml(receiptNo)}</h1>
        <p class="sub">Paid on ${escapeHtml(paidDateText)}</p>
      </div>
      <div class="body">
        <div class="grid">
          <div class="box">
            <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Billed To</div>
            <div style="font-weight:700;">${escapeHtml(receipt.student_name || "Student")}</div>
            <div style="font-size:12px;color:#475569;">${escapeHtml(receipt.student_email || "—")}</div>
          </div>
          <div class="box box-paid">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:6px;">Payment Confirmation</div>
            <div><strong>Status:</strong> ${escapeHtml(channelLabel)}</div>
            <div><strong>Invoice:</strong> ${escapeHtml(receipt.invoice_number || "—")}</div>
            <div style="font-family:monospace;font-size:11px;"><strong>Ref:</strong> ${escapeHtml(receipt.paystack_reference || "—")}</div>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Subject &amp; 1-Hour Slots</th>
              <th>Frequency</th>
              <th style="text-align:right;">Monthly Hours</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="total-bar">
          <div style="font-size:13px;color:#475569;">
            Total: <strong>${receipt.total_hours} hrs/month</strong> @ ${formatNairaHtml(receipt.hourly_rate_ngn)}/hr
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Total Paid</div>
            <div style="font-size:24px;font-weight:700;color:#0f172a;">${formatNairaHtml(receipt.amount_ngn)}</div>
          </div>
        </div>
      </div>
    </div>
    <script>
      window.addEventListener("load", function () {
        setTimeout(function () { window.focus(); window.print(); }, 250);
      });
    </script>
  </body>
</html>`;

    const printWin = window.open("", "_blank");
    if (printWin) {
      printWin.document.open();
      printWin.document.write(printHtml);
      printWin.document.close();
      return;
    }

    // Fallback if browser blocks popups: download the PDF directly
    handleDownloadPdf();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-navy/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-navy/15 shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-navy text-cream p-6 sm:p-7 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
              {SITE.brandName} • Official Payment Receipt
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">{receiptNo}</h2>
            <p className="text-xs text-cream/75 mt-1">Paid on {paidDateText}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="self-end sm:self-start p-2 rounded-xl bg-white/10 text-cream hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="px-6 sm:px-7 py-4 bg-cream/70 border-b border-navy/10 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors"
          >
            <Download className="w-4 h-4 text-gold" /> Download PDF Receipt
          </button>

          <button
            type="button"
            onClick={handlePrintStandalone}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-navy/20 bg-white text-navy text-xs sm:text-sm font-bold hover:border-gold transition-colors"
          >
            <Printer className="w-4 h-4 text-gold" /> Print Receipt
          </button>
        </div>

        {/* Receipt Body */}
        <div className="p-6 sm:p-7 space-y-6">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-1">
              <p className="text-[11px] uppercase font-bold text-navy/60">
                Billed To
              </p>
              <p className="font-bold text-navy">
                {receipt.student_name || "Student"}
              </p>
              <p className="text-xs text-ink/70 break-all">
                {receipt.student_email || "—"}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1 text-xs text-emerald-900">
              <p className="text-[11px] uppercase font-bold text-emerald-800 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Payment Confirmed
              </p>
              <p>
                <strong>Status:</strong> {channelLabel}
              </p>
              <p>
                <strong>Invoice No:</strong> {receipt.invoice_number}
              </p>
              <p className="font-mono break-all">
                <strong>Ref:</strong> {receipt.paystack_reference || "—"}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Activated Subjects &amp; 1-Hour Appointments
            </p>
            {(receipt.items || []).map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-cream/50 border border-navy/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy text-sm">
                      {item.subject_name}
                    </p>
                    <p className="text-xs text-ink/70">
                      {item.contacts_count}{" "}
                      {item.contacts_count === 1 ? "contact" : "contacts"} /{" "}
                      {item.frequency_type === "weekly" ? "week" : "month"} • 1
                      hr each
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-navy/10 text-xs font-bold text-navy">
                    {item.monthly_hours} hrs/mo
                  </span>
                </div>

                <div className="space-y-1">
                  {(item.appointments || []).map((a, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs bg-white px-3 py-1.5 rounded-lg border border-navy/10"
                    >
                      <span className="font-semibold text-navy">
                        {a.frequency_type === "weekly"
                          ? `Every ${a.day_of_week}`
                          : a.appointment_date}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-gold font-bold">
                        <Clock className="w-3 h-3" />
                        {format12Hour(a.start_time)}–{format12Hour(a.end_time)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-navy/10">
            <p className="text-xs text-ink/70">
              Total: <strong>{receipt.total_hours} hrs/month</strong> @{" "}
              {formatNairaHtml(receipt.hourly_rate_ngn)}/hr
            </p>
            <div className="sm:text-right">
              <p className="text-[11px] uppercase font-bold text-navy/60">
                Total Paid
              </p>
              <p className="text-2xl font-bold text-navy">
                {formatNairaHtml(receipt.amount_ngn)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
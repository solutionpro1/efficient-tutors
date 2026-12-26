import { jsPDF } from "jspdf";
import { Download, Printer, X, CheckCircle2, Clock } from "lucide-react";
import { SITE } from "../data/siteContent";

function formatNairaHtml(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatNgnPdf(amount) {
  return `NGN ${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatDurationLabel(mins = 60) {
  const m = Number(mins) || 60;
  if (m === 60) return "1 hr";
  if (m === 90) return "1 hr 30 mins";
  if (m === 120) return "2 hrs";
  if (m % 60 === 0) return `${m / 60} hrs`;
  return `${m} mins`;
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

  const receiptNo =
    receipt.receipt_number || receipt.invoice_number || "RECEIPT";
  const paidDateText = receipt.paid_at
    ? new Date(receipt.paid_at).toLocaleString()
    : "Confirmed";
  const channelLabel =
    receipt.payment_channel === "test_bypass"
      ? "PAID (Test Mode)"
      : receipt.payment_channel === "manual_admin"
      ? "PAID (Manual Confirmation)"
      : "PAID (Paystack)";

  const isGroupReceipt = Boolean(
    receipt.group_enrollment_id ||
      (receipt.enrollment_type && receipt.enrollment_type !== "one_on_one")
  );
  const trackLabel =
    receipt.enrollment_type === "general_class"
      ? "General Class"
      : receipt.enrollment_type === "program"
      ? "Exam Program"
      : "1-on-1 Private";

  const items = receipt.items || [];
  const billingCycleLabel =
    items[0]?.billing_cycle_label || "Fixed Package";

  const footerMetaPdf = isGroupReceipt
    ? `${trackLabel} • ${billingCycleLabel}`
    : `Total Hours: ${receipt.total_hours || 0} hrs/month${
        Number(receipt.hourly_rate_ngn) > 0
          ? ` @ ${formatNgnPdf(receipt.hourly_rate_ngn)}/hr`
          : ""
      }`;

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
    doc.text(`Paid on: ${paidDateText}  •  ${trackLabel}`, margin, 31);

    // Info Cards
    let y = 46;
    const colWidth = (contentWidth - 6) / 2;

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
    doc.text(
      isGroupReceipt
        ? "PROGRAM / CLASS & SCHEDULE"
        : "SUBJECT & SESSION SLOTS",
      margin + 3,
      y + 6
    );
    doc.text(
      isGroupReceipt ? "TRACK" : "SESSIONS",
      margin + 110,
      y + 6
    );
    doc.text(
      isGroupReceipt ? "PLAN" : "HOURS",
      pageWidth - margin - 3,
      y + 6,
      { align: "right" }
    );

    y += 14;

    items.forEach((item) => {
      if (y > 248) {
        doc.addPage();
        y = 20;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(
        String(item.subject_name || receipt.class_title || "Subject"),
        102
      );
      doc.text(titleLines, margin + 3, y);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      const midText = isGroupReceipt
        ? trackLabel
        : `${item.contacts_count}/${
            item.frequency_type === "weekly" ? "wk" : "mo"
          } (${formatDurationLabel(item.duration_minutes)})`;
      doc.text(midText, margin + 110, y);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      const rightText = isGroupReceipt
        ? String(item.billing_cycle_label || "Package")
        : `${item.monthly_hours || 0} hrs`;
      doc.text(rightText, pageWidth - margin - 3, y, {
        align: "right",
      });

      y += Math.max(5, titleLines.length * 4.5 + 1);

      if (
        isGroupReceipt &&
        Array.isArray(item.selected_subjects) &&
        item.selected_subjects.length > 0
      ) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        const subjLines = doc.splitTextToSize(
          `Subjects: ${item.selected_subjects.join(", ")}`,
          contentWidth - 8
        );
        doc.text(subjLines, margin + 5, y);
        y += subjLines.length * 4.2 + 1;
      }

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

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
      y += 6.5;
    });

    if (y > 245) {
      doc.addPage();
      y = 24;
    }

    y += 3;
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, y, contentWidth, 22, 3, 3, "F");

    doc.setTextColor(203, 213, 225);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(footerMetaPdf, margin + 5, y + 13);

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
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(71, 85, 105);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      const wrappedNote = doc.splitTextToSize(
        `Note: ${receipt.admin_note}`,
        contentWidth
      );
      doc.text(wrappedNote, margin, y);
    }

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

  function handlePrintSamePage() {
    const rowsHtml = items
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

        const subjectsLine =
          isGroupReceipt &&
          Array.isArray(item.selected_subjects) &&
          item.selected_subjects.length > 0
            ? `<div style="font-size:12px;color:#0f172a;margin-top:3px;"><strong>Subjects:</strong> ${escapeHtml(item.selected_subjects.join(", "))}</div>`
            : "";

        const midCell = isGroupReceipt
          ? escapeHtml(trackLabel)
          : `${item.contacts_count} / ${
              item.frequency_type === "weekly" ? "week" : "month"
            }<div style="font-size:11px;color:#64748b;">${escapeHtml(
              formatDurationLabel(item.duration_minutes)
            )} each</div>`;

        const rightCell = isGroupReceipt
          ? escapeHtml(item.billing_cycle_label || "Package")
          : `${item.monthly_hours || 0} hrs`;

        return `
          <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(item.subject_name)}</div>
              ${subjectsLine}
              ${slots ? `<div style="font-size:12px;color:#475569;margin-top:4px;">${slots}</div>` : ""}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">
              ${midCell}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#0f172a;">
              ${rightCell}
            </td>
          </tr>
        `;
      })
      .join("");

    const footerMetaHtml = isGroupReceipt
      ? `<strong>${escapeHtml(trackLabel)}</strong> • ${escapeHtml(billingCycleLabel)}`
      : `Total: <strong>${receipt.total_hours || 0} hrs/month</strong>${
          Number(receipt.hourly_rate_ngn) > 0
            ? ` @ ${formatNairaHtml(receipt.hourly_rate_ngn)}/hr`
            : ""
        }`;

    const styleId = "et-receipt-print-style";
    if (!document.getElementById(styleId)) {
      const styleEl = document.createElement("style");
      styleEl.id = styleId;
      styleEl.textContent = `
        @media screen {
          #et-receipt-print-root { display: none !important; }
        }
        @media print {
          body {
            margin: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(#et-receipt-print-root) {
            display: none !important;
          }
          #et-receipt-print-root {
            display: block !important;
            width: 100% !important;
            padding: 16px !important;
            box-sizing: border-box !important;
            font-family: Arial, sans-serif !important;
            color: #0f172a !important;
          }
        }
      `;
      document.head.appendChild(styleEl);
    }

    const oldRoot = document.getElementById("et-receipt-print-root");
    if (oldRoot) oldRoot.remove();

    const printRoot = document.createElement("div");
    printRoot.id = "et-receipt-print-root";
    printRoot.innerHTML = `
      <div style="max-width:720px;margin:0 auto;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:22px 26px;">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d4af37;font-weight:700;">
            ${escapeHtml(SITE.brandName)} • Official Payment Receipt
          </div>
          <div style="font-size:24px;font-weight:700;margin-top:6px;">
            ${escapeHtml(receiptNo)}
          </div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">
            Paid on ${escapeHtml(paidDateText)} • ${escapeHtml(trackLabel)}
          </div>
        </div>
        <div style="padding:22px 26px;">
          <div style="display:flex;gap:14px;margin-bottom:20px;">
            <div style="flex:1;padding:12px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;font-size:13px;">
              <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px;">Billed To</div>
              <div style="font-weight:700;">${escapeHtml(receipt.student_name || "Student")}</div>
              <div style="font-size:12px;color:#475569;">${escapeHtml(receipt.student_email || "—")}</div>
            </div>
            <div style="flex:1;padding:12px;border-radius:10px;border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;font-size:12px;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;margin-bottom:4px;">Payment Confirmation</div>
              <div><strong>Status:</strong> ${escapeHtml(channelLabel)}</div>
              <div><strong>Invoice:</strong> ${escapeHtml(receipt.invoice_number || "—")}</div>
              <div style="font-family:monospace;font-size:11px;"><strong>Ref:</strong> ${escapeHtml(receipt.paystack_reference || "—")}</div>
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
            <thead>
              <tr>
                <th style="text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;padding:8px;border-bottom:2px solid #cbd5e1;">${isGroupReceipt ? "Program / Class &amp; Schedule" : "Subject &amp; Session Slots"}</th>
                <th style="text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;padding:8px;border-bottom:2px solid #cbd5e1;">${isGroupReceipt ? "Track" : "Frequency"}</th>
                <th style="text-align:right;font-size:11px;text-transform:uppercase;color:#64748b;padding:8px;border-bottom:2px solid #cbd5e1;">${isGroupReceipt ? "Plan" : "Monthly Hours"}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:14px;border-top:2px solid #0f172a;">
            <div style="font-size:13px;color:#475569;">
              ${footerMetaHtml}
            </div>
            <div style="text-align:right;">
              <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Total Paid</div>
              <div style="font-size:22px;font-weight:700;color:#0f172a;">${formatNairaHtml(receipt.amount_ngn)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(printRoot);

    const cleanup = () => {
      printRoot.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);

    window.print();
    setTimeout(cleanup, 4000);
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
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <h2 className="text-2xl font-bold text-white">{receiptNo}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-gold text-[10px] font-bold uppercase tracking-wider">
                {trackLabel}
              </span>
            </div>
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
            onClick={handlePrintSamePage}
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
              {isGroupReceipt
                ? "Activated Program / Class & Schedule"
                : "Activated Subjects & Session Appointments"}
            </p>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-cream/50 border border-navy/10 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy text-sm">
                      {item.subject_name}
                    </p>
                    {isGroupReceipt ? (
                      <p className="text-xs text-ink/70 mt-0.5">
                        {Array.isArray(item.selected_subjects) &&
                        item.selected_subjects.length > 0
                          ? `Subjects: ${item.selected_subjects.join(", ")}`
                          : item.billing_cycle_label || "Fixed Package"}
                      </p>
                    ) : (
                      <p className="text-xs text-ink/70 mt-0.5">
                        {item.contacts_count}{" "}
                        {item.contacts_count === 1 ? "session" : "sessions"} /{" "}
                        {item.frequency_type === "weekly" ? "week" : "month"} •{" "}
                        {formatDurationLabel(item.duration_minutes)} each
                      </p>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-navy/10 text-xs font-bold text-navy shrink-0">
                    {isGroupReceipt
                      ? item.billing_cycle_label || "Package"
                      : `${item.monthly_hours || 0} hrs/mo`}
                  </span>
                </div>

                {(item.appointments || []).length > 0 && (
                  <div className="space-y-1">
                    {item.appointments.map((a, i) => (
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
                          {format12Hour(a.start_time)}–
                          {format12Hour(a.end_time)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-navy/10">
            <p className="text-xs text-ink/70">
              {isGroupReceipt ? (
                <>
                  <strong>{trackLabel}</strong> • {billingCycleLabel}
                </>
              ) : (
                <>
                  Total: <strong>{receipt.total_hours || 0} hrs/month</strong>
                  {Number(receipt.hourly_rate_ngn) > 0 &&
                    ` @ ${formatNairaHtml(receipt.hourly_rate_ngn)}/hr`}
                </>
              )}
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
import { useEffect, useState } from "react";
import {
  Mail,
  MessageCircle,
  RefreshCw,
  Download,
  Trash2,
  Inbox,
  Clock,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const STATUS_STYLES = {
  new: "bg-amber-100 text-amber-800 border-amber-200",
  contacted: "bg-sky-100 text-sky-800 border-sky-200",
  enrolled: "bg-emerald-100 text-emerald-800 border-emerald-200",
  archived: "bg-slate-100 text-slate-600 border-slate-200",
};

function buildWhatsAppReplyUrl(phone, name, format) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) {
    digits = `234${digits.slice(1)}`;
  }
  if (digits.length < 10) return null;

  const text = encodeURIComponent(
    `Hello ${name}, thank you for contacting Efficient Tutors about ${
      format || "our classes"
    }. We'd love to help you get started!`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default function LeadsManager() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  async function fetchLeads() {
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await supabase
        .from("inquiries")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (err) {
      setErrorMsg(err.message || "Unable to load leads.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLeads();
  }, []);

  async function updateStatus(id, nextStatus) {
    setUpdatingId(id);
    const { error } = await supabase
      .from("inquiries")
      .update({ status: nextStatus })
      .eq("id", id);

    if (!error) {
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === id ? { ...lead, status: nextStatus } : lead
        )
      );
    }
    setUpdatingId(null);
  }

  async function deleteLead(id) {
    const confirmed = window.confirm("Delete this inquiry permanently?");
    if (!confirmed) return;

    const { error } = await supabase.from("inquiries").delete().eq("id", id);
    if (!error) {
      setLeads((prev) => prev.filter((lead) => lead.id !== id));
    }
  }

  function exportCsv() {
    const headers = [
      "Date",
      "Full Name",
      "Email",
      "Phone",
      "Format",
      "Subject",
      "Age Group",
      "Status",
      "Message",
    ];
    const escapeCell = (val) =>
      `"${String(val ?? "").replace(/"/g, '""').replace(/\n/g, " ")}"`;

    const rows = filteredLeads.map((l) =>
      [
        new Date(l.created_at).toLocaleString(),
        l.full_name,
        l.email,
        l.phone || "",
        l.learning_format,
        l.subject || "",
        l.age_group || "",
        l.status,
        l.message,
      ]
        .map(escapeCell)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `efficient-tutors-leads-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredLeads =
    statusFilter === "all"
      ? leads
      : leads.filter((l) => l.status === statusFilter);

  const counts = {
    all: leads.length,
    new: leads.filter((l) => l.status === "new").length,
    contacted: leads.filter((l) => l.status === "contacted").length,
    enrolled: leads.filter((l) => l.status === "enrolled").length,
  };

  return (
    <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            CRM &amp; Lead Capture
          </span>
          <h2 className="text-2xl font-bold text-navy mt-1">
            Contact &amp; Tutoring Inquiries
          </h2>
          <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
            Track Online, In-Person, and International student leads directly
            from your Contact page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchLeads}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-navy/15 text-xs font-bold text-navy hover:border-gold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={filteredLeads.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-gold" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: `All (${counts.all})` },
          { key: "new", label: `New (${counts.new})` },
          { key: "contacted", label: `Contacted (${counts.contacted})` },
          { key: "enrolled", label: `Enrolled (${counts.enrolled})` },
          { key: "archived", label: "Archived" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
              statusFilter === tab.key
                ? "bg-navy text-cream"
                : "bg-cream text-navy/80 border border-navy/10 hover:border-gold"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {errorMsg}
        </div>
      )}

      {/* Leads List */}
      {loading ? (
        <div className="py-10 text-center text-sm text-navy/60">
          Loading inquiries...
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="py-12 text-center rounded-2xl bg-cream/60 border border-navy/10 space-y-2">
          <Inbox className="w-8 h-8 text-gold mx-auto" />
          <p className="font-bold text-navy text-sm">No inquiries in this view yet.</p>
          <p className="text-xs text-ink/65">
            Submit a test entry on the Contact page to see it appear here live.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredLeads.map((lead) => {
            const waUrl = buildWhatsAppReplyUrl(
              lead.phone,
              lead.full_name,
              lead.learning_format
            );
            return (
              <div
                key={lead.id}
                className="p-5 rounded-2xl bg-cream/50 border border-navy/10 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-navy">
                        {lead.full_name}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-navy/5 text-navy text-[11px] font-bold">
                        {lead.learning_format}
                      </span>
                      {lead.subject && (
                        <span className="px-2.5 py-0.5 rounded-full bg-gold/15 text-navy text-[11px] font-bold">
                          {lead.subject}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink/70">
                      {lead.email}
                      {lead.phone ? ` • ${lead.phone}` : ""}
                      {lead.age_group ? ` • ${lead.age_group}` : ""}
                    </p>
                  </div>

                  {/* Status + Timestamp */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11px] text-ink/60">
                      <Clock className="w-3 h-3" />
                      {new Date(lead.created_at).toLocaleDateString()}
                    </span>

                    <select
                      disabled={updatingId === lead.id}
                      value={lead.status}
                      onChange={(e) => updateStatus(lead.id, e.target.value)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border capitalize focus:outline-none ${
                        STATUS_STYLES[lead.status] || STATUS_STYLES.new
                      }`}
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="enrolled">Enrolled</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <p className="text-sm text-navy/85 bg-white p-3.5 rounded-xl border border-navy/5 leading-relaxed">
                  {lead.message}
                </p>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`mailto:${lead.email}?subject=${encodeURIComponent(
                        `Re: Your Efficient Tutors Inquiry (${lead.learning_format})`
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-navy/15 text-xs font-bold text-navy hover:border-gold transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 text-gold" /> Reply via Email
                    </a>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Lead
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteLead(lead.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
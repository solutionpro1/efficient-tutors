import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

const DEFAULT_SUBJECTS = [
  "Mathematics",
  "English Language",
  "Physics",
  "Chemistry",
  "Biology",
  "Further Mathematics",
  "Economics",
  "Government",
  "Literature-in-English",
  "Accounting",
  "Commerce",
  "Geography",
];

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const START_TIMES = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
];

function toMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

function addOneHour(timeStr) {
  const total = toMinutes(timeStr) + 60;
  const h = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const m = String(total % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function format12Hour(timeStr) {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function getDefaultDate(offsetDays = 1) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().split("T")[0];
}

function buildAppointments(frequencyType, count, existing = []) {
  const slots = [];
  for (let i = 0; i < count; i++) {
    const prev = existing[i];
    if (frequencyType === "weekly") {
      slots.push({
        day_of_week: prev?.day_of_week || DAYS_OF_WEEK[i % 6],
        appointment_date: "",
        start_time: prev?.start_time ? prev.start_time.slice(0, 5) : "16:00",
      });
    } else {
      slots.push({
        day_of_week: "",
        appointment_date: prev?.appointment_date || getDefaultDate(i * 7 + 2),
        start_time: prev?.start_time ? prev.start_time.slice(0, 5) : "16:00",
      });
    }
  }
  return slots;
}

export default function StudyPlanSetup({ onComplete }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(true);
  const [savedPlans, setSavedPlans] = useState([]);

  const [selectedCourses, setSelectedCourses] = useState([]);
  const [customSubject, setCustomSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    loadExistingPlan();
  }, []);

  async function loadExistingPlan() {
    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data: plans, error: planErr } = await supabase
      .from("student_course_plans")
      .select("*, course_appointments(*)")
      .eq("student_id", user.id)
      .order("created_at", { ascending: true });

    if (planErr) {
      setError("Could not load your study plan: " + planErr.message);
      setLoading(false);
      return;
    }

    if (plans && plans.length > 0) {
      setSavedPlans(plans);
      setNotes(plans[0]?.notes || "");
      setSelectedCourses(
        plans.map((p) => ({
          subject_name: p.subject_name,
          frequency_type: p.frequency_type,
          contacts_count: p.contacts_count,
          appointments: buildAppointments(
            p.frequency_type,
            p.contacts_count,
            p.course_appointments || []
          ),
        }))
      );
      setEditing(false);
    } else {
      setEditing(true);
    }

    setLoading(false);
  }

  function toggleSubject(subject) {
    setError("");
    setNotice("");
    const exists = selectedCourses.some((c) => c.subject_name === subject);
    if (exists) {
      setSelectedCourses((prev) =>
        prev.filter((c) => c.subject_name !== subject)
      );
      return;
    }

    setSelectedCourses((prev) => [
      ...prev,
      {
        subject_name: subject,
        frequency_type: "weekly",
        contacts_count: 2,
        appointments: buildAppointments("weekly", 2),
      },
    ]);
  }

  function handleAddCustomSubject(e) {
    e.preventDefault();
    const cleaned = customSubject.trim();
    if (!cleaned) return;
    if (
      selectedCourses.some(
        (c) => c.subject_name.toLowerCase() === cleaned.toLowerCase()
      )
    ) {
      setCustomSubject("");
      return;
    }

    setSelectedCourses((prev) => [
      ...prev,
      {
        subject_name: cleaned,
        frequency_type: "weekly",
        contacts_count: 1,
        appointments: buildAppointments("weekly", 1),
      },
    ]);
    setCustomSubject("");
  }

  function updateCourseFrequency(subjectName, frequencyType) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        const maxCount = frequencyType === "weekly" ? 5 : 12;
        const nextCount = Math.min(course.contacts_count, maxCount);
        return {
          ...course,
          frequency_type: frequencyType,
          contacts_count: nextCount,
          appointments: buildAppointments(
            frequencyType,
            nextCount,
            course.appointments
          ),
        };
      })
    );
  }

  function updateCourseCount(subjectName, count) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        return {
          ...course,
          contacts_count: count,
          appointments: buildAppointments(
            course.frequency_type,
            count,
            course.appointments
          ),
        };
      })
    );
  }

  function updateAppointmentSlot(subjectName, index, field, value) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        const updated = course.appointments.map((slot, i) =>
          i === index ? { ...slot, [field]: value } : slot
        );
        return { ...course, appointments: updated };
      })
    );
  }

  // Detect any overlapping 1-hour appointment windows across courses
  const clashes = useMemo(() => {
    const flat = [];
    selectedCourses.forEach((course) => {
      course.appointments.forEach((slot, idx) => {
        const key =
          course.frequency_type === "weekly"
            ? `weekly:${slot.day_of_week}`
            : `monthly:${slot.appointment_date}`;
        flat.push({
          subject: course.subject_name,
          slotNum: idx + 1,
          key,
          label:
            course.frequency_type === "weekly"
              ? slot.day_of_week
              : slot.appointment_date,
          startMin: toMinutes(slot.start_time),
          startTime: slot.start_time,
        });
      });
    });

    const found = [];
    for (let i = 0; i < flat.length; i++) {
      for (let j = i + 1; j < flat.length; j++) {
        if (
          flat[i].key === flat[j].key &&
          Math.abs(flat[i].startMin - flat[j].startMin) < 60
        ) {
          found.push(
            `${flat[i].subject} (Session ${flat[i].slotNum}) overlaps with ${flat[j].subject} (Session ${flat[j].slotNum}) on ${flat[i].label} at ${format12Hour(flat[i].startTime)}.`
          );
        }
      }
    }
    return found;
  }, [selectedCourses]);

  const summary = useMemo(() => {
    let weeklyHours = 0;
    let monthlyHours = 0;
    selectedCourses.forEach((c) => {
      if (c.frequency_type === "weekly") {
        weeklyHours += c.contacts_count;
      } else {
        monthlyHours += c.contacts_count;
      }
    });
    const estimatedTotalMonthlyHours = weeklyHours * 4 + monthlyHours;
    return {
      subjectCount: selectedCourses.length,
      weeklyHours,
      monthlyHours,
      estimatedTotalMonthlyHours,
    };
  }, [selectedCourses]);

  async function handleSavePlan(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (selectedCourses.length === 0) {
      setError("Select at least one subject to build your contact schedule.");
      return;
    }

    if (clashes.length > 0) {
      setError("Please resolve the overlapping 1-hour appointment times below before saving.");
      return;
    }

    for (const course of selectedCourses) {
      for (const slot of course.appointments) {
        if (course.frequency_type === "monthly" && !slot.appointment_date) {
          setError(`Choose a date for every ${course.subject_name} session.`);
          return;
        }
      }
    }

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Your session expired. Please log in again.");
      setSaving(false);
      return;
    }

    // Replace existing plan cleanly (cascade removes old appointments)
    const { error: deleteErr } = await supabase
      .from("student_course_plans")
      .delete()
      .eq("student_id", user.id);

    if (deleteErr) {
      setError("Could not update your previous plan: " + deleteErr.message);
      setSaving(false);
      return;
    }

    for (const course of selectedCourses) {
      const { data: insertedPlan, error: planErr } = await supabase
        .from("student_course_plans")
        .insert({
          student_id: user.id,
          subject_name: course.subject_name,
          frequency_type: course.frequency_type,
          contacts_count: course.contacts_count,
          duration_minutes: 60,
          status: "pending",
          notes: notes.trim() || null,
        })
        .select()
        .single();

      if (planErr) {
        setError(`Failed saving ${course.subject_name}: ${planErr.message}`);
        setSaving(false);
        return;
      }

      const appointmentRows = course.appointments.map((slot) => ({
        plan_id: insertedPlan.id,
        student_id: user.id,
        subject_name: course.subject_name,
        frequency_type: course.frequency_type,
        day_of_week:
          course.frequency_type === "weekly" ? slot.day_of_week : null,
        appointment_date:
          course.frequency_type === "monthly" ? slot.appointment_date : null,
        start_time: slot.start_time,
        end_time: addOneHour(slot.start_time),
      }));

      const { error: apptErr } = await supabase
        .from("course_appointments")
        .insert(appointmentRows);

      if (apptErr) {
        setError(
          `Saved ${course.subject_name}, but failed saving appointments: ${apptErr.message}`
        );
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setNotice(
      "Your subjects and 1-hour contact appointments have been saved! Our admin team will confirm your tutor schedule shortly."
    );
    await loadExistingPlan();
    if (onComplete) onComplete();
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-ink/70">
        Loading your study plan...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Personalized Learning Schedule
          </span>
          <h1 className="text-3xl font-bold text-navy mt-1">
            {editing
              ? "Choose Your Subjects & Contact Appointments"
              : "My Active Study Plan"}
          </h1>
          <p className="text-sm text-ink/70 mt-1">
            Every contact session runs for <strong>1 hour</strong>. Select each
            subject, choose weekly or monthly contacts, and book its dedicated
            appointment slot.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setNotice("");
            }}
            className="px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors self-start sm:self-auto"
          >
            Edit Subjects & Schedule
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {notice}
        </div>
      )}

      {/* READ-ONLY SAVED VIEW */}
      {!editing && savedPlans.length > 0 && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-navy/10">
              <p className="text-xs uppercase tracking-wider text-ink/60 font-semibold">
                Selected Subjects
              </p>
              <p className="text-2xl font-bold text-navy mt-1">
                {savedPlans.length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-navy/10">
              <p className="text-xs uppercase tracking-wider text-ink/60 font-semibold">
                Session Length
              </p>
              <p className="text-2xl font-bold text-navy mt-1">
                1 Hour / Contact
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-navy/10">
              <p className="text-xs uppercase tracking-wider text-ink/60 font-semibold">
                Est. Monthly Contact Hours
              </p>
              <p className="text-2xl font-bold text-gold mt-1">
                {summary.estimatedTotalMonthlyHours} hrs / month
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {savedPlans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white p-6 rounded-3xl border border-navy/10 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-navy">
                      {plan.subject_name}
                    </h2>
                    <p className="text-xs text-ink/70 mt-0.5">
                      {plan.contacts_count}{" "}
                      {plan.contacts_count === 1 ? "contact" : "contacts"}{" "}
                      {plan.frequency_type === "weekly"
                        ? "per week"
                        : "per month"}{" "}
                      • 1 hr each
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                      plan.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {plan.status === "confirmed"
                      ? "Confirmed"
                      : "Pending Confirmation"}
                  </span>
                </div>

                <div className="space-y-2">
                  {(plan.course_appointments || []).map((appt, idx) => (
                    <div
                      key={appt.id}
                      className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-cream border border-navy/10 text-sm"
                    >
                      <span className="font-semibold text-navy">
                        Session {idx + 1}:{" "}
                        {appt.frequency_type === "weekly"
                          ? `Every ${appt.day_of_week}`
                          : appt.appointment_date}
                      </span>
                      <span className="font-mono text-xs font-bold text-gold">
                        {format12Hour(appt.start_time)} –{" "}
                        {format12Hour(appt.end_time)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FORM BUILDER VIEW */}
      {editing && (
        <form onSubmit={handleSavePlan} className="space-y-8">
          {/* 1. Subject Picker */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-navy/10 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-bold text-navy">
                1. Select the Subject(s) You Want
              </h2>
              <p className="text-xs text-ink/70 mt-0.5">
                Tap as many subjects as you need. You will set each subject&apos;s
                own contact frequency and 1-hour appointment right below.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {DEFAULT_SUBJECTS.map((subject) => {
                const active = selectedCourses.some(
                  (c) => c.subject_name === subject
                );
                return (
                  <button
                    key={subject}
                    type="button"
                    onClick={() => toggleSubject(subject)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                      active
                        ? "bg-navy text-cream border-navy"
                        : "bg-cream text-navy border-navy/15 hover:border-gold"
                    }`}
                  >
                    {active ? "✓ " : "+ "}
                    {subject}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-2 max-w-md">
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="Need another subject? (e.g. IELTS, SAT Math)"
                className="flex-1 px-4 py-2.5 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={handleAddCustomSubject}
                className="px-4 py-2.5 rounded-xl bg-gold/15 text-navy font-bold text-sm hover:bg-gold/25 transition-colors"
              >
                Add
              </button>
            </div>
          </div>

          {/* 2. Per-Course Frequency & 1-Hour Appointments */}
          {selectedCourses.length > 0 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-navy">
                  2. Set Contacts & 1-Hour Appointments Per Course
                </h2>
                <span className="text-xs font-bold text-gold uppercase tracking-wider">
                  1 Hour Fixed Per Contact
                </span>
              </div>

              {selectedCourses.map((course) => {
                const maxContacts =
                  course.frequency_type === "weekly" ? 5 : 12;

                return (
                  <div
                    key={course.subject_name}
                    className="bg-white p-6 sm:p-7 rounded-3xl border border-navy/10 shadow-sm space-y-5"
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/10 pb-4">
                      <div>
                        <h3 className="text-xl font-bold text-navy">
                          {course.subject_name}
                        </h3>
                        <p className="text-xs text-ink/70">
                          {course.contacts_count}{" "}
                          {course.contacts_count === 1
                            ? "contact"
                            : "contacts"}{" "}
                          {course.frequency_type === "weekly"
                            ? "per week"
                            : "per month"}{" "}
                          • 1 hour per session
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSubject(course.subject_name)}
                        className="text-xs font-bold text-red-600 hover:underline"
                      >
                        Remove Subject
                      </button>
                    </div>

                    {/* Frequency & Count Controls */}
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-2">
                          Contact Frequency
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { value: "weekly", label: "Per Week" },
                            { value: "monthly", label: "Per Month" },
                          ].map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                updateCourseFrequency(
                                  course.subject_name,
                                  opt.value
                                )
                              }
                              className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                                course.frequency_type === opt.value
                                  ? "bg-navy text-cream border-navy"
                                  : "bg-cream text-navy border-navy/15 hover:border-gold"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-2">
                          How Many Contacts{" "}
                          {course.frequency_type === "weekly"
                            ? "(Per Week)"
                            : "(Per Month)"}
                        </label>
                        <select
                          value={course.contacts_count}
                          onChange={(e) =>
                            updateCourseCount(
                              course.subject_name,
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                        >
                          {Array.from(
                            { length: maxContacts },
                            (_, i) => i + 1
                          ).map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "contact" : "contacts"}{" "}
                              {course.frequency_type === "weekly"
                                ? "/ week"
                                : "/ month"}{" "}
                              ({n} {n === 1 ? "hr" : "hrs"})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Individual 1-Hour Appointments */}
                    <div className="space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-navy/70">
                        {course.subject_name} Contact Appointments (1 Hour Each)
                      </p>

                      {course.appointments.map((slot, idx) => (
                        <div
                          key={idx}
                          className="grid sm:grid-cols-3 gap-3 items-center p-3.5 rounded-2xl bg-cream border border-navy/10"
                        >
                          <div>
                            <label className="block text-[11px] font-bold text-navy/70 mb-1">
                              {course.frequency_type === "weekly"
                                ? `Session ${idx + 1} Day`
                                : `Session ${idx + 1} Date`}
                            </label>
                            {course.frequency_type === "weekly" ? (
                              <select
                                value={slot.day_of_week}
                                onChange={(e) =>
                                  updateAppointmentSlot(
                                    course.subject_name,
                                    idx,
                                    "day_of_week",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                              >
                                {DAYS_OF_WEEK.map((day) => (
                                  <option key={day} value={day}>
                                    {day}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="date"
                                required
                                value={slot.appointment_date}
                                onChange={(e) =>
                                  updateAppointmentSlot(
                                    course.subject_name,
                                    idx,
                                    "appointment_date",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                              />
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-navy/70 mb-1">
                              Start Time
                            </label>
                            <select
                              value={slot.start_time}
                              onChange={(e) =>
                                updateAppointmentSlot(
                                  course.subject_name,
                                  idx,
                                  "start_time",
                                  e.target.value
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                            >
                              {START_TIMES.map((time) => (
                                <option key={time} value={time}>
                                  {format12Hour(time)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:text-right pt-2 sm:pt-4">
                            <span className="inline-block px-3 py-1.5 rounded-xl bg-white border border-navy/10 font-mono text-xs font-bold text-navy">
                              {format12Hour(slot.start_time)} –{" "}
                              {format12Hour(addOneHour(slot.start_time))} (1 hr)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Clash Warning Box */}
              {clashes.length > 0 && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm space-y-1">
                  <p className="font-bold">Schedule Clash Detected:</p>
                  <ul className="list-disc pl-5 space-y-0.5 text-xs">
                    {clashes.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Exam Goal / Notes */}
              <div className="bg-white p-6 rounded-3xl border border-navy/10 shadow-sm space-y-2">
                <label className="block text-sm font-bold text-navy">
                  Learning Goals or Preferred Tutor Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Preparing for UTME 2027, need extra focus on Calculus and Organic Chemistry."
                  className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
              </div>

              {/* Sticky Summary + Submit */}
              <div className="bg-navy text-cream p-6 sm:p-7 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-widest text-gold font-bold">
                    Schedule Summary
                  </p>
                  <p className="text-lg font-bold">
                    {summary.subjectCount}{" "}
                    {summary.subjectCount === 1 ? "Subject" : "Subjects"} • Est.{" "}
                    {summary.estimatedTotalMonthlyHours} Contact Hours / Month
                  </p>
                  <p className="text-xs text-cream/75">
                    {summary.weeklyHours > 0 &&
                      `${summary.weeklyHours} hr/week recurring`}
                    {summary.weeklyHours > 0 && summary.monthlyHours > 0 && " + "}
                    {summary.monthlyHours > 0 &&
                      `${summary.monthlyHours} hr/month flexible`}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {savedPlans.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-4 py-3 rounded-xl border border-cream/25 text-sm font-semibold hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving || clashes.length > 0}
                    className="px-6 py-3 rounded-xl bg-gold text-navy font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {saving ? "Saving Schedule..." : "Save Study Plan"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, Send, MessageSquare } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

export default function Chat() {
  const { user, profile, loading } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("courses")
      .select("id, title, age_group")
      .order("created_at", { ascending: false })
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else {
          setCourses(data || []);
          if (data?.length) setSelectedCourse(data[0]);
        }
      });
  }, [user]);

  useEffect(() => {
    if (!selectedCourse) return;

    // 1. Load existing messages for this course
    supabase
      .from("messages")
      .select("*")
      .eq("course_id", selectedCourse.id)
      .order("created_at", { ascending: true })
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setMessages(data || []);
      });

    // 2. Subscribe to real-time new messages
    const channel = supabase
      .channel(`course-chat-${selectedCourse.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `course_id=eq.${selectedCourse.id}`,
        },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCourse]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (loading) {
    return <div className="py-24 text-center text-navy font-semibold">Loading chat...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;

  async function handleSend(e) {
    e.preventDefault();
    if (!newMessage.trim() || !selectedCourse) return;
    setError("");

    const content = newMessage.trim();
    setNewMessage("");

    const { error: err } = await supabase.from("messages").insert([
      {
        course_id: selectedCourse.id,
        sender_id: user.id,
        sender_name: profile?.full_name || user.email,
        content,
      },
    ]);

    if (err) setError(err.message);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy/70 hover:text-gold mb-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-navy">In-App Tutor Chat</h1>
        <p className="text-sm text-ink/70 mt-1">
          Ask questions and collaborate with your tutor in real time—all inside Efficient Tutors.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Course Channels */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-navy/10 p-5 space-y-3">
          <h2 className="text-xs uppercase tracking-wider font-bold text-navy/60 px-2">
            Course Channels ({courses.length})
          </h2>
          {courses.length === 0 ? (
            <p className="text-sm text-ink/70 px-2">
              No courses available yet. Create a course in the Learning Hub to start chatting.
            </p>
          ) : (
            courses.map((course) => (
              <button
                key={course.id}
                onClick={() => setSelectedCourse(course)}
                className={`w-full text-left p-4 rounded-2xl transition-colors ${
                  selectedCourse?.id === course.id
                    ? "bg-navy text-cream font-bold"
                    : "bg-cream/60 text-navy hover:bg-gold/15"
                }`}
              >
                <span className="block text-sm">{course.title}</span>
                <span
                  className={`text-[11px] ${
                    selectedCourse?.id === course.id ? "text-gold" : "text-ink/60"
                  }`}
                >
                  {course.age_group}
                </span>
              </button>
            ))
          )}
        </div>

        {/* Right: Real-Time Chat Window */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-navy/10 flex flex-col h-[62vh] min-h-[460px] overflow-hidden shadow-sm">
          {!selectedCourse ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <MessageSquare className="w-10 h-10 text-gold" />
              <h2 className="text-lg font-bold text-navy">Select a Course Channel</h2>
              <p className="text-sm text-ink/70">Pick a course on the left to open its chat.</p>
            </div>
          ) : (
            <>
              {/* Channel Header */}
              <div className="px-6 py-4 bg-navy text-cream flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-white">{selectedCourse.title}</h2>
                  <p className="text-xs text-cream/70">Live academic channel</p>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-cream/40">
                {messages.length === 0 ? (
                  <p className="text-center text-sm text-ink/60 py-10">
                    No messages yet. Say hello or ask your first question!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <span className="text-[11px] font-semibold text-navy/60 mb-1 px-1">
                          {isMine ? "You" : msg.sender_name}
                        </span>
                        <div
                          className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                            isMine
                              ? "bg-navy text-cream rounded-br-sm"
                              : "bg-white text-navy border border-navy/10 rounded-bl-sm"
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Message Input */}
              <form
                onSubmit={handleSend}
                className="p-4 bg-white border-t border-navy/10 flex items-center gap-3"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={`Message ${selectedCourse.title}...`}
                  className="flex-1 px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
                >
                  <Send className="w-4 h-4 text-gold" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
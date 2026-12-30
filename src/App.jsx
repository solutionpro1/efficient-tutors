import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { AuthProvider } from "./lib/AuthContext";
import { ToastProvider } from "./lib/ToastContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import StudyAssistant from "./components/StudyAssistant";
import CookieBanner, { getCookieConsent } from "./components/CookieBanner";
import ProtectedRoute from "./components/ProtectedRoute";
import PaidRoute from "./components/PaidRoute";
import Home from "./pages/Home";
import About from "./pages/About";
import Services from "./pages/Services";
import Portfolio from "./pages/Portfolio";
import Pricing from "./pages/Pricing";
import Resources from "./pages/Resources";
import Contact from "./pages/Contact";
import Legal from "./pages/Legal";
import DeleteAccount from "./pages/DeleteAccount";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/dashboard/Dashboard";
import StudyPlanSetup from "./pages/dashboard/StudyPlanSetup";
import Programs from "./pages/dashboard/Programs";
import Invoices from "./pages/dashboard/Invoices";
import Quizzes from "./pages/dashboard/Quizzes";
import SuperAdmin from "./pages/dashboard/SuperAdmin";
import LiveClasses from "./pages/dashboard/LiveClasses";
import Materials from "./pages/dashboard/Materials";
import Chat from "./pages/dashboard/Chat";
import Profile from "./pages/dashboard/Profile";

export default function App() {
  const [analyticsAllowed, setAnalyticsAllowed] = useState(() =>
    Boolean(getCookieConsent()?.analytics)
  );

  useEffect(() => {
    function syncConsent() {
      setAnalyticsAllowed(Boolean(getCookieConsent()?.analytics));
    }
    window.addEventListener("et-cookie-consent-updated", syncConsent);
    window.addEventListener("storage", syncConsent);
    return () => {
      window.removeEventListener("et-cookie-consent-updated", syncConsent);
      window.removeEventListener("storage", syncConsent);
    };
  }, []);

  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/services" element={<Services />} />
                <Route path="/portfolio" element={<Portfolio />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/resources" element={<Resources />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/legal" element={<Legal />} />
                <Route path="/delete-account" element={<DeleteAccount />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Protected Portal Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/study-plan"
                  element={
                    <ProtectedRoute>
                      <StudyPlanSetup />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/programs"
                  element={
                    <ProtectedRoute>
                      <Programs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/invoices"
                  element={
                    <ProtectedRoute>
                      <Invoices />
                    </ProtectedRoute>
                  }
                />

                {/* Payment-Gated Learning Routes */}
                <Route
                  path="/dashboard/quizzes"
                  element={
                    <ProtectedRoute>
                      <PaidRoute>
                        <Quizzes />
                      </PaidRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/live"
                  element={
                    <ProtectedRoute>
                      <PaidRoute>
                        <LiveClasses />
                      </PaidRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/materials"
                  element={
                    <ProtectedRoute>
                      <PaidRoute>
                        <Materials />
                      </PaidRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/chat"
                  element={
                    <ProtectedRoute>
                      <PaidRoute>
                        <Chat />
                      </PaidRoute>
                    </ProtectedRoute>
                  }
                />

                {/* Admin Route */}
                <Route
                  path="/dashboard/admin"
                  element={
                    <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
                      <SuperAdmin />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback for unknown URLs */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
            <StudyAssistant />
            <CookieBanner />
            {analyticsAllowed && <Analytics />}
          </div>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
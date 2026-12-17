import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./lib/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import About from "./pages/About";
import Services from "./pages/Services";
import Portfolio from "./pages/Portfolio";
import Pricing from "./pages/Pricing";
import Resources from "./pages/Resources";
import Contact from "./pages/Contact";
import Legal from "./pages/Legal";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/dashboard/Dashboard";
import Courses from "./pages/dashboard/Courses";
import SuperAdmin from "./pages/dashboard/SuperAdmin";
import LiveClasses from "./pages/dashboard/LiveClasses";
import Chat from "./pages/dashboard/Chat";
import StudyAssistant from "./components/StudyAssistant";
// 1. Add this import at the top with your other dashboard imports:
import Quizzes from "./pages/dashboard/Quizzes";

// 2. Add this Route inside <Routes> right next to your /dashboard/courses route:
<Route
  path="/dashboard/quizzes"
  element={
    <ProtectedRoute>
      <Quizzes />
    </ProtectedRoute>
  }
/>

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/services" element={<Services />} />
              <Route path="/portfolio" element={<Portfolio />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/legal" element={<Legal />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard/courses" element={<Courses />} />
              <Route path="/dashboard/admin" element={<SuperAdmin />} />
              <Route path="/dashboard/live" element={<LiveClasses />} />
              <Route path="/dashboard/chat" element={<Chat />} />
            </Routes>
          </main>
          <Footer />
          <StudyAssistant />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { SchoolSettingsProvider } from "@/hooks/useSchoolSettings";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import SchoolSettings from "./pages/SchoolSettings";
import UserManagement from "./pages/UserManagement";
import StudentManagement from "./pages/StudentManagement";
import ClassesManagement from "./pages/ClassesManagement";
import SubjectsManagement from "./pages/SubjectsManagement";
import AttendanceManagement from "./pages/AttendanceManagement";
import ExamsManagement from "./pages/ExamsManagement";
import FeesManagement from "./pages/FeesManagement";
import ReportsAnalytics from "./pages/ReportsAnalytics";
import ParentPortal from "./pages/ParentPortal";
import ImportStudents from "./pages/ImportStudents";
import HelpGuide from "./pages/HelpGuide";
import TimetableManagement from "./pages/TimetableManagement";
import Unauthorized from "./pages/Unauthorized";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <SchoolSettingsProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/login" element={<Login />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <SchoolSettings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/students"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <StudentManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/classes"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <ClassesManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/subjects"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <SubjectsManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/attendance"
                element={
                  <ProtectedRoute allowedRoles={["admin", "teacher"]}>
                    <AttendanceManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/exams"
                element={
                  <ProtectedRoute allowedRoles={["admin", "teacher"]}>
                    <ExamsManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/fees"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <FeesManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <ReportsAnalytics />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/parent"
                element={
                  <ProtectedRoute allowedRoles={["parent", "admin"]}>
                    <ParentPortal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/import"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <ImportStudents />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/timetable"
                element={
                  <ProtectedRoute allowedRoles={["admin", "teacher"]}>
                    <TimetableManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/guide"
                element={
                  <ProtectedRoute>
                    <HelpGuide />
                  </ProtectedRoute>
                }
              />
              <Route path="/unauthorized" element={<Unauthorized />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </SchoolSettingsProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

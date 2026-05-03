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
import StudentProfile from "./pages/StudentProfile";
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
import LiveDashboard from "./pages/LiveDashboard";
import TimetableGenerator from "./pages/TimetableGenerator";
import StudentPromotion from "./pages/StudentPromotion";
import TeacherWorkload from "./pages/TeacherWorkload";
import StudentIdCards from "./pages/StudentIdCards";
import DemoDataManager from "./pages/DemoDataManager";
import BackupExport from "./pages/BackupExport";
import Unauthorized from "./pages/Unauthorized";
import NotFound from "./pages/NotFound";
import DemoView from "./pages/DemoView";
import AuditDashboard from "./pages/AuditDashboard";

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
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute allowedRoles={["admin"]}><SchoolSettings /></ProtectedRoute>} />
              <Route path="/users" element={<ProtectedRoute allowedRoles={["admin"]}><UserManagement /></ProtectedRoute>} />
              <Route path="/students" element={<ProtectedRoute allowedRoles={["admin", "viewer"]}><StudentManagement /></ProtectedRoute>} />
              <Route path="/student/:id" element={<ProtectedRoute allowedRoles={["admin", "teacher"]}><StudentProfile /></ProtectedRoute>} />
              <Route path="/classes" element={<ProtectedRoute allowedRoles={["admin"]}><ClassesManagement /></ProtectedRoute>} />
              <Route path="/subjects" element={<ProtectedRoute allowedRoles={["admin"]}><SubjectsManagement /></ProtectedRoute>} />
              <Route path="/attendance" element={<ProtectedRoute allowedRoles={["admin", "teacher", "viewer"]}><AttendanceManagement /></ProtectedRoute>} />
              <Route path="/exams" element={<ProtectedRoute allowedRoles={["admin", "teacher", "viewer"]}><ExamsManagement /></ProtectedRoute>} />
              <Route path="/fees" element={<ProtectedRoute allowedRoles={["admin"]}><FeesManagement /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute allowedRoles={["admin", "viewer"]}><ReportsAnalytics /></ProtectedRoute>} />
              <Route path="/parent" element={<ProtectedRoute allowedRoles={["parent", "admin"]}><ParentPortal /></ProtectedRoute>} />
              <Route path="/import" element={<ProtectedRoute allowedRoles={["admin"]}><ImportStudents /></ProtectedRoute>} />
              <Route path="/timetable" element={<ProtectedRoute allowedRoles={["admin", "teacher", "viewer"]}><TimetableManagement /></ProtectedRoute>} />
              <Route path="/live-dashboard" element={<ProtectedRoute allowedRoles={["admin", "viewer"]}><LiveDashboard /></ProtectedRoute>} />
              <Route path="/timetable-generator" element={<ProtectedRoute allowedRoles={["admin"]}><TimetableGenerator /></ProtectedRoute>} />
              <Route path="/promotion" element={<ProtectedRoute allowedRoles={["admin"]}><StudentPromotion /></ProtectedRoute>} />
              <Route path="/teacher-workload" element={<ProtectedRoute allowedRoles={["admin"]}><TeacherWorkload /></ProtectedRoute>} />
              <Route path="/id-cards" element={<ProtectedRoute allowedRoles={["admin"]}><StudentIdCards /></ProtectedRoute>} />
              <Route path="/demo-data" element={<ProtectedRoute allowedRoles={["admin"]}><DemoDataManager /></ProtectedRoute>} />
              <Route path="/backup" element={<ProtectedRoute allowedRoles={["admin"]}><BackupExport /></ProtectedRoute>} />
              <Route path="/audit" element={<ProtectedRoute allowedRoles={["admin"]}><AuditDashboard /></ProtectedRoute>} />
              <Route path="/guide" element={<ProtectedRoute><HelpGuide /></ProtectedRoute>} />
              <Route path="/demo-view" element={<DemoView />} />
              <Route path="/unauthorized" element={<Unauthorized />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </SchoolSettingsProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

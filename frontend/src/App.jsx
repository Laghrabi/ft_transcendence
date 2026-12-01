import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/auth/Login.jsx";
import Register from "./pages/auth/Register.jsx";
import PrivacyPolicy from "./pages/legal/PrivacyPolicy.jsx";
import TermsOfService from "./pages/legal/TermsOfService.jsx";
import Dashboard from "./pages/dashboard/Dashboard.jsx";
import CasesList from "./pages/cases/CasesList.jsx";
import Users from "./pages/admin/Users.jsx";
import Departments from "./pages/admin/Departments.jsx";
import CreateCase from "./pages/cases/CreateCase.jsx";
import MyTasks from "./pages/my-tasks/MyTasks.jsx";
import Analytics from "./pages/analytics/Analytics.jsx"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/cases" element={<CasesList />} />
        <Route path="/admin/users" element={<Users />} />
        <Route path="/admin/departments" element={<Departments />} />
        <Route path="/cases/new" element={<CreateCase />} />
        <Route path="/my-tasks" element={<MyTasks />} /> 
        <Route path="/analytics" element={<Analytics />} />    

      </Routes>
    </BrowserRouter>
  );
}

export default App;
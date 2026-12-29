import { Routes, Route, Navigate } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout"
import AdminLogin from "./features/Admin/AdminLogin"
import AdminRegister from "./features/Admin/AdminRegister"
import AdminForgotPassword from "./features/Admin/AdminForgotPassword"
import AdminResetPassword from "./features/Admin/AdminResetPassword"
import ProtectedRoute from "./components/admin/ProtectedRoute";
import PaymentSuccess from "./components/shared/PaymentSuccess";


function App() {

  return (
    <>
        <Routes>
            {/* This redirects localhost:3001 -> localhost:3001/admin */}
            <Route path="/" element={<Navigate to="/admin" replace />} />

            {/* Public routes */}
            <Route path="/login" element={<AdminLogin />} />
            <Route path="/register" element={<AdminRegister />} />
            <Route path="/forgot-password" element={<AdminForgotPassword  />} />
            <Route path="/reset-password" element={<AdminResetPassword />} />

            {/* Standalone route for a successful payment */}
            <Route path="/payment/success" element={<PaymentSuccess />} />

            {/* Admin routes */}
            <Route path="/admin/*" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>} />

            {/* Redirect any unmatched route */}
            <Route path="*" element={<AdminLogin />} />
        </Routes>
    </>
  )
}


export default App

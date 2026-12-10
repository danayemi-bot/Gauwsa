import { useContext } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import Register from "./pages/Register";
import { AuthContext } from "./context/AuthContext";
import Layout from "./components/layout/Layout";
import Gallery from "./pages/Gallery";
import Chat from "./pages/Charts";
import Members from "./pages/Members";
import Notifications from "./pages/Notifications";
import NotificationListener  from "./components/NotificationListener";
import { Toaster } from "react-hot-toast";
import AssociationProfile from "./pages/AssociationProfile";
import ResetPassword from "./pages/ResetPassword";
import ErrorBoundary from "./components/ErrorBoundary";

function RootRedirect() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("RootRedirect must be used within AuthProvider");
  }

  if (auth.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-xl font-semibold text-gray-600">Loading...</p>
      </div>
    );
  }

  return <Navigate to={auth.user ? "/dashboard" : "/register"} replace />;
}

function PublicOnlyRoute() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("PublicOnlyRoute must be used within AuthProvider");
  }

  if (auth.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-xl font-semibold text-gray-600">Loading...</p>
      </div>
    );
  }

  if (auth.user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function App(){
  return(
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster position="top-right" />
        <NotificationListener />
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>

              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/members" element={<Members />} /> 
              <Route path="/profile" element={<AssociationProfile />} />
              <Route path="/gallery" element={<Gallery />} /> 
              <Route path="/chat" element={<Chat />} />
              <Route path="/notifications" element={<Notifications />} />


            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;

import { useContext } from "react";
import { Navigate,Outlet } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

export default function ProtectedRoute(){
    const {user, isLoading}=useContext(AuthContext)!;
    //If the context is still checking the localStorage , show the loading screen 
    if (isLoading){
     return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-xl font-semibold text-gray-600">Loading...</p>
      </div>
    );
    }
    //If no user is logged in , redirect to the login page 
    if(!user){
        return <Navigate to="/login" replace />;
    }
    // If user exists render the child routes, (Dashboard)
    return <Outlet />


}
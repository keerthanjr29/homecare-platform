import { useState } from "react";
import { AuthContext } from "./AuthContext.js";
import api from "../services/api";


export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("homecare_user")) || null;
    } catch {
      return null;
    }
  });

  const saveSession = (token, userData) => {
    localStorage.setItem("homecare_token", token);
    localStorage.setItem("homecare_user", JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const { token, user: userData } = response.data;

    saveSession(token, userData);
    return userData;
  };

  const registerCustomer = async (formData) => {
    return api.post("/auth/register", formData);
  };

  const registerProfessional = async (formData) => {
    const response = await api.post("/professionals/register", formData);
    const { token, user: userData, professional } = response.data;

    saveSession(token, {
      ...userData,
      verificationStatus: professional.verificationStatus,
    });

    return response.data;
  };

  const logout = () => {
    localStorage.removeItem("homecare_token");
    localStorage.removeItem("homecare_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        registerCustomer,
        registerProfessional,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

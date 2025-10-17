// src/context/AuthContext.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import { toast } from 'react-toastify';

// Create the Auth Context
const AuthContext = createContext();

// Custom hook to use the Auth context
export const useAuth = () => {
  return useContext(AuthContext);
};

// Auth Provider component to wrap the application
export const AuthProvider = ({ children }) => {
  // State for authentication status, user data, and loading
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Effect to check user status on initial load
  useEffect(() => {
    checkUserStatus();
  }, []);

  // Function to check if a user is currently logged in (e.g., via session/cookie)
  const checkUserStatus = async () => {
    try {
      // API call to fetch user data
      const response = await fetch('http://localhost:5000/api/user');
      const data = await response.json();
      if (data.user) {
        setIsAuthenticated(true);
        setUser(data.user);
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch (error) {
      console.error('Failed to check user status:', error);
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setLoading(false); // Mark loading as complete
    }
  };

  // Function for traditional login (currently not fully used in App.js/Login.js, but kept for context provider completeness)
  const login = async (email, password) => {
    const response = await fetch('http://localhost:5000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Login failed.');
    }
    setIsAuthenticated(true);
    setUser(data.user);
  };

  // Function to handle user logout
  const logout = async () => {
    try {
      // API call to the logout endpoint
      await fetch('http://localhost:5000/api/logout');
      setIsAuthenticated(false);
      setUser(null);
      toast.info('Logout successful.');
    } catch (error) {
      console.error('Failed to log out:', error);
      toast.error('Logout failed.');
    }
  };

  // Context value object
  const value = {
    isAuthenticated,
    user,
    loading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
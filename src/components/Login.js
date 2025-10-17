import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { UserIcon, LockClosedIcon, ArrowRightOnRectangleIcon, GlobeAltIcon } from '@heroicons/react/24/outline';

// Login component for handling user authentication
function Login({ setIsLoggedIn, setUsername }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  // Redirect to home if a token is already present (user is logged in)
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      navigate('/'); // Redirect to home if already logged in
    }
  }, [navigate]);

  // Handles form submission for standard email/password login
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // API call to backend login endpoint
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        // Store token and username locally on successful login
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        // Update parent state and navigate
        setIsLoggedIn(true);
        setUsername(data.username);
        toast.success('تم تسجيل الدخول بنجاح!');
        navigate('/');
      } else {
        // Display error message from the backend
        toast.error(data.message || 'فشل تسجيل الدخول.');
      }
    } catch (error) {
      console.error('Error during login:', error);
      toast.error('حدث خطأ أثناء تسجيل الدخول.');
    }
  };

  // Initiates the Google OAuth flow by redirecting the user
  const handleGoogleLogin = () => {
    window.location.href = 'http://localhost:5000/api/auth/google';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 transition-colors duration-300 p-4">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark w-full max-w-md text-center transition-colors duration-300">
        <h1 className="text-3xl font-extrabold text-gray-800 dark:text-gray-100 mb-2">تسجيل الدخول</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-8">ادخل بياناتك لتسجيل الدخول</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email Input */}
          <div className="relative">
            <input
              type="email"
              className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
              placeholder="البريد الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <UserIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
          {/* Password Input */}
          <div className="relative">
            <input
              type="password"
              className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
              placeholder="كلمة المرور"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <LockClosedIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
          {/* Submit Button */}
          <button
            type="submit"
            className="w-full px-6 py-3 bg-primary-DEFAULT text-white rounded-lg font-semibold hover:bg-primary-dark transition-colors duration-300 shadow-md flex items-center justify-center gap-2"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" /> تسجيل الدخول
          </button>
        </form>

        <div className="my-6 text-gray-500 dark:text-gray-400">أو</div>

        {/* Google Login Button */}
        <button
          onClick={handleGoogleLogin}
          className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors duration-300 shadow-md flex items-center justify-center gap-2"
        >
          <GlobeAltIcon className="h-5 w-5" /> تسجيل الدخول باستخدام جوجل
        </button>

        {/* Link to Register Page */}
        <p className="mt-8 text-gray-600 dark:text-gray-300">
          ليس لديك حساب؟{' '}
          <Link to="/register" className="text-primary-DEFAULT hover:underline font-semibold">
            إنشاء حساب
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { UserIcon, EnvelopeIcon, LockClosedIcon, ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';

// Register component for handling new user account creation
function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const navigate = useNavigate();

  // Redirect to home if a token is already present (user is logged in)
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      navigate('/'); // Redirect to home if already logged in
    }
  }, [navigate]);

  // Handles form submission for user registration
  const handleSubmit = async (e) => {
    e.preventDefault();

    // --- Client-side validation ---
    if (password !== confirmPassword) {
      toast.error('كلمة المرور وتأكيد كلمة المرور غير متطابقين.');
      return;
    }
    if (password.length < 6) {
      toast.error('يجب أن تكون كلمة المرور 6 أحرف على الأقل.');
      return;
    }
    if (username.length < 3) {
      toast.error('يجب أن يكون اسم المستخدم 3 أحرف على الأقل.');
      return;
    }
    if (!/.+@.+\..+/.test(email)) {
      toast.error('الرجاء إدخال بريد إلكتروني صالح.');
      return;
    }
    // --- End of validation ---

    try {
      // API call to backend registration endpoint
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        // Assuming the backend returns a token upon successful registration/auto-login
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        toast.success('تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.');
        navigate('/'); // Navigate to the main app after registration
      } else {
        // Display error message (e.g., username or email already exists)
        toast.error(data.message || 'فشل إنشاء الحساب.');
      }
    } catch (error) {
      console.error('Error during registration:', error);
      toast.error('حدث خطأ أثناء إنشاء الحساب.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 transition-colors duration-300 p-4">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark w-full max-w-md text-center transition-colors duration-300">
        <h1 className="text-3xl font-extrabold text-gray-800 dark:text-gray-100 mb-2">إنشاء حساب</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-8">املأ البيانات لإنشاء حساب جديد</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Username Input */}
          <div className="relative">
            <input
              type="text"
              className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
              placeholder="اسم المستخدم"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <UserIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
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
            <EnvelopeIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
          {/* Password Input */}
          <div className="relative">
            <input
              type="password"
              className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
              placeholder="كلمة المرور (6 أحرف على الأقل)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <LockClosedIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
          {/* Confirm Password Input */}
          <div className="relative">
            <input
              type="password"
              className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
              placeholder="تأكيد كلمة المرور"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <LockClosedIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>
          {/* Submit Button */}
          <button
            type="submit"
            className="w-full px-6 py-3 bg-accent-DEFAULT text-white rounded-lg font-semibold hover:bg-accent-dark transition-colors duration-300 shadow-md flex items-center justify-center gap-2"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" /> إنشاء الحساب
          </button>
        </form>

        {/* Link to Login Page */}
        <p className="mt-8 text-gray-600 dark:text-gray-300">
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="text-primary-DEFAULT hover:underline font-semibold">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
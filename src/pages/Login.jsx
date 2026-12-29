import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';
import toast from 'react-hot-toast';
import {
  HiMail,
  HiLockClosed,
  HiEye,
  HiEyeOff,
  HiShieldCheck,
  HiAcademicCap,
  HiCurrencyRupee,
  HiDocumentReport
} from 'react-icons/hi';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();
  const { updateRoleFromLogin } = useRole();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // Try admin login first
      const response = await authAPI.login({ email, password });
      const { token, admin, logId } = response.data;

      if (token) {
        login(admin || { email }, token, logId);
        updateRoleFromLogin(admin || { email, role: 'super_admin' });
        toast.success('Admin login successful!');
        setTimeout(() => {
          navigate('/dashboard');
        }, 800);
        return;
      }
    } catch (adminError) {
      // If admin login fails, try employee login
      try {
        const empResponse = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'https://erabackend.onrender.com/api'}/auth/employee-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const empData = await empResponse.json();

        if (empData.success) {
          login(empData.user, empData.token, empData.logId);
          updateRoleFromLogin(empData.user);
          toast.success('Employee login successful!');
          setTimeout(() => {
            navigate('/dashboard');
          }, 800);
          return;
        }
      } catch (empError) {
        // Ignore and show error below
      }

      const errorMessage = adminError.response?.data?.message || 'Invalid credentials';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-[#081C4C] via-[#0B2666] to-[#009CE5] overflow-hidden">
      {/* Decorative Background Banner Elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#009CE5]/20 blur-3xl"></div>
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#081C4C]/60 blur-3xl"></div>
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.25'%3E%3Ccircle cx='30' cy='30' r='1.5'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        ></div>
      </div>

      {/* Main Container: Back Banner + Login Form */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-white/10 backdrop-blur-md">
        {/* Left Back Banner */}
        <div className="lg:col-span-7 p-6 sm:p-10 text-white flex flex-col justify-between bg-gradient-to-br from-[#081C4C]/95 via-[#0B2666]/90 to-[#009CE5]/80 relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-10 translate-y-10">
            <img src="/logo.png" alt="" className="w-64 h-64 object-contain rounded-full" />
          </div>

          <div>
            <div className="flex items-center space-x-4 mb-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-[#009CE5] shadow-lg bg-[#081C4C] flex-shrink-0">
                <img src="/logo.png" alt="Era University Logo" className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="inline-block px-3 py-1 text-xs font-semibold tracking-wider uppercase rounded-full bg-[#009CE5]/25 text-[#E6F5FC] border border-[#009CE5]/40 mb-1">
                  Official Portal
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  ERA UNIVERSITY
                </h2>
                <p className="text-xs sm:text-sm text-[#E6F5FC]/80">
                  Fee Management &amp; Student Administration System
                </p>
              </div>
            </div>

            <div className="space-y-3 mt-4 hidden sm:block">
              <h3 className="text-lg font-semibold text-[#E6F5FC]">
                Streamlined Campus Finance &amp; Records
              </h3>
              <p className="text-sm text-white/80 leading-relaxed max-w-md">
                Manage student admissions, department seat capacities, fee collection, receipts, and real-time staff approvals from one unified dashboard.
              </p>
            </div>
          </div>

          {/* Feature Highlights */}
          <div className="grid grid-cols-2 gap-3 mt-6 pt-6 border-t border-white/15">
            <div className="flex items-center space-x-2.5 bg-white/10 rounded-xl p-3">
              <HiAcademicCap className="w-6 h-6 text-[#00B4F0] flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">Student Records</p>
                <p className="text-[11px] text-white/75">Departments &amp; Seats</p>
              </div>
            </div>
            <div className="flex items-center space-x-2.5 bg-white/10 rounded-xl p-3">
              <HiCurrencyRupee className="w-6 h-6 text-[#00B4F0] flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">Fee Collection</p>
                <p className="text-[11px] text-white/75">Instant QR Receipts</p>
              </div>
            </div>
            <div className="flex items-center space-x-2.5 bg-white/10 rounded-xl p-3">
              <HiDocumentReport className="w-6 h-6 text-[#00B4F0] flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">Smart Reports</p>
                <p className="text-[11px] text-white/75">Due &amp; Paid Tracking</p>
              </div>
            </div>
            <div className="flex items-center space-x-2.5 bg-white/10 rounded-xl p-3">
              <HiShieldCheck className="w-6 h-6 text-[#00B4F0] flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">Role &amp; Audit Logs</p>
                <p className="text-[11px] text-white/75">Login &amp; Access Control</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-5 p-6 sm:p-10 bg-white flex flex-col justify-center">
          <div className="mb-6 text-center lg:text-left">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[#081C4C] to-[#009CE5] p-0.5 mb-3 shadow-md lg:hidden">
              <img src="/logo.png" alt="Era University Logo" className="w-full h-full object-cover rounded-2xl" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#081C4C]">Welcome Back</h1>
            <p className="text-sm text-gray-500 mt-1">Sign in with your Admin or Employee credentials</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <HiMail className="w-5 h-5 text-[#009CE5]" />
                </div>
                <input
                  type="email"
                  placeholder="admin@erauniversity.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full py-3 pl-11 pr-4 text-sm sm:text-base transition-all duration-200 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#009CE5] focus:border-transparent bg-gray-50 focus:bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <HiLockClosed className="w-5 h-5 text-[#009CE5]" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full py-3 pl-11 pr-11 text-sm sm:text-base transition-all duration-200 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#009CE5] focus:border-transparent bg-gray-50 focus:bg-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 hover:text-[#081C4C] focus:outline-none"
                >
                  {showPassword ? <HiEyeOff className="w-5 h-5" /> : <HiEye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 text-xs sm:text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white py-3 px-4 rounded-xl font-semibold text-base shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none mt-2"
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <svg className="w-5 h-5 mr-2.5 text-white animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Signing In...
                </div>
              ) : (
                'Sign In to Portal'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-gray-400">
            © {new Date().getFullYear()} Era University. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;

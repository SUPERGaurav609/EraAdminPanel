import React, { useState, useEffect } from "react";
import { Outlet, Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import AdminFeeApprovalModal from "../components/AdminFeeApprovalModal";
import { useAuth } from "../context/AuthContext";
import { useRole } from "../context/RoleContext";
import { HiMenu, HiX } from 'react-icons/hi';

const AdminLayout = () => {
  const { admin } = useAuth();
  const { userRole } = useRole();
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile && sidebarOpen) {
        setSidebarOpen(false);
      }
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [sidebarOpen]);

  return (
    <div className="flex h-screen bg-[#EEF4FB]">
      {/* Mobile Sidebar Overlay */}
      {isMobile && (
        <div
          className={`fixed left-0 right-0 bg-black/50 transition-opacity duration-300 z-[9996] ${
            sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            top: '64px',
            bottom: '0'
          }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`bg-[#081C4C] shadow-2xl transition-transform duration-300 ease-in-out ${
          isMobile
            ? `fixed left-0 w-72 z-[9997] ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`
            : 'w-72 flex-shrink-0'
        }`}
        style={{
          top: isMobile ? '64px' : '0',
          height: isMobile ? 'calc(100vh - 64px)' : '100%'
        }}
      >
        <Sidebar onNavigate={() => {}} />
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-[9998] border-b border-t-2 border-t-[#009CE5] shadow-sm bg-white/95 backdrop-blur-md border-slate-200/80">
          <div className="px-3 py-2.5 sm:px-5 lg:px-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {/* Mobile Menu Button */}
                {isMobile && (
                  <button
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="p-2 text-gray-600 rounded-lg hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#009CE5] transition-all duration-200"
                    aria-label="Toggle sidebar"
                  >
                    {sidebarOpen ? <HiX className="w-6 h-6" /> : <HiMenu className="w-6 h-6" />}
                  </button>
                )}

                <div className="hidden md:flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#E6F5FC]/80 border border-[#009CE5]/25">
                  <span className="w-2 h-2 rounded-full bg-[#009CE5]"></span>
                  <span className="text-xs font-semibold text-[#081C4C] tracking-wide">
                    Era University • Fee Management Portal
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-3 sm:space-x-5">
                {/* Time and Date */}
                <div className="flex-col items-end hidden sm:flex">
                  <div className="text-xs font-semibold text-gray-800 sm:text-sm">
                    {currentDateTime.toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: true
                    })}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {currentDateTime.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </div>
                </div>

                {/* Mobile Time Display */}
                <div className="flex flex-col items-end sm:hidden">
                  <div className="text-xs font-semibold text-gray-700">
                    {currentDateTime.toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </div>
                </div>

                {/* Admin Profile */}
                <Link
                  to="/profile"
                  className="flex items-center px-2.5 sm:px-3.5 py-1.5 space-x-2.5 bg-gradient-to-r from-[#081C4C]/10 to-[#009CE5]/10 hover:from-[#081C4C]/15 hover:to-[#009CE5]/20 rounded-xl border border-[#009CE5]/15 transition-colors"
                >
                  <div className="flex items-center justify-center w-8 h-8 text-xs sm:text-sm font-bold text-white rounded-full bg-gradient-to-br from-[#081C4C] to-[#009CE5] shadow-sm">
                    {(admin?.name || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs font-bold text-[#081C4C] sm:text-sm font-ui leading-tight">
                      {admin?.name || (userRole === 'super_admin' ? 'Era Admin' : 'Staff User')}
                    </p>
                    <p className="text-[11px] text-gray-500 font-body leading-tight">
                      {userRole === 'super_admin' ? 'Super Admin' : userRole === 'admin' ? 'Admin' : 'Employee'}
                    </p>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-3 overflow-y-auto sm:p-4 lg:p-5">
          <div className="max-w-full animate-fade-in">
            <Outlet />
          </div>
        </main>

        {/* Global Admin Fee Approval Realtime Modal */}
        <AdminFeeApprovalModal />
      </div>
    </div>
  );
};

export default AdminLayout;

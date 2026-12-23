import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';
import { authAPI } from '../utils/api';
import Swal from 'sweetalert2';
import {
  HiViewGrid,
  HiUsers,
  HiUserAdd,
  HiCurrencyRupee,
  HiPlusCircle,
  HiDocumentReport,
  HiKey,
  HiLogout,
  HiCog,
  HiChevronDown,
  HiChevronRight,
  HiOfficeBuilding,
  HiAcademicCap,
  HiUserGroup,
  HiUserCircle,
  HiClipboardList,
  HiClock
} from 'react-icons/hi';

const Sidebar = ({ onNavigate }) => {
  const { admin, logout } = useAuth();
  const { hasPermission, isSuperAdmin, userRole, isLoaded } = useRole();
  const location = useLocation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [recentLogs, setRecentLogs] = useState([]);
  const [showLogTrack, setShowLogTrack] = useState(false);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    if (onNavigate) {
      onNavigate();
    }
  }, [location.pathname, onNavigate]);

  // Close settings dropdown when navigating
  useEffect(() => {
    setIsSettingsOpen(false);
  }, [location.pathname]);

  // Fetch current user's recent login/logout track
  useEffect(() => {
    let mounted = true;
    const fetchMyLogs = async () => {
      try {
        const res = await authAPI.getMyLogs();
        if (mounted && res.data?.data) {
          setRecentLogs(res.data.data.slice(0, 4));
        }
      } catch (err) {
        // Ignore silently
      }
    };
    if (isLoaded) {
      fetchMyLogs();
    }
    return () => { mounted = false; };
  }, [isLoaded]);

  if (!isLoaded) {
    return (
      <div className="flex flex-col w-full h-screen text-black shadow-2xl bg-white border-r border-gray-200 lg:shadow-lg">
        <div className="flex items-center justify-center h-full">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  const handleNavClick = () => {
    if (onNavigate) {
      onNavigate();
    }
  };

  const handleLogout = () => {
    Swal.fire({
      title: 'Are you sure?',
      text: 'You will be logged out of your session!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#009CE5',
      confirmButtonText: 'Yes, logout!',
      cancelButtonText: 'Cancel',
    }).then(async (result) => {
      if (result.isConfirmed) {
        await logout();
      }
    });
  };

  const formatTimeShort = (dateStr) => {
    if (!dateStr) return 'Active';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const displayName = admin?.name || (userRole === 'super_admin' ? 'Era Admin' : 'Staff User');
  const displayEmail = admin?.email || '';
  const roleLabel = userRole === 'super_admin' ? 'Super Admin' : userRole === 'admin' ? 'Admin' : 'Employee';
  const latestLog = recentLogs[0];

  const menuItems = [
    {
      title: "Dashboard",
      path: "/dashboard",
      icon: <HiViewGrid className="w-5 h-5" />
    }
  ];

  const studentItems = [
    {
      title: "Add Student",
      path: "/students/add",
      icon: <HiUserAdd className="w-5 h-5" />
    },
    {
      title: "View Students",
      path: "/students/show",
      icon: <HiUsers className="w-5 h-5" />
    }
  ];

  const feeItems = [
    {
      title: "Add Fee",
      path: "/fees/add",
      icon: <HiPlusCircle className="w-5 h-5" />
    },
    {
      title: "Show Fees",
      path: "/fees/show",
      icon: <HiCurrencyRupee className="w-5 h-5" />
    },
    {
      title: "Report",
      path: "/fees/upcoming",
      icon: <HiDocumentReport className="w-5 h-5" />
    }
  ];

  const settingsItems = [
    {
      title: "Add Department",
      path: "/settings/add-department",
      icon: <HiOfficeBuilding className="w-4 h-4" />
    },
    {
      title: "Add Speciality",
      path: "/settings/add-speciality",
      icon: <HiAcademicCap className="w-4 h-4" />
    },
    {
      title: "Add Employee",
      path: "/settings/add-employee",
      icon: <HiUserGroup className="w-4 h-4" />
    },
    {
      title: "Manage Employee",
      path: "/employees/manage",
      icon: <HiUsers className="w-4 h-4" />
    },
    {
      title: "Employee Log History",
      path: "/employees/logs",
      icon: <HiClipboardList className="w-4 h-4" />
    }
  ];

  const navLinkClass = ({ isActive }) =>
    `flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl transition-all duration-200 group text-[15px] font-medium ${
      isActive
        ? 'bg-gradient-to-r from-[#009CE5] to-[#00B4F0] text-white shadow-lg shadow-[#009CE5]/30'
        : 'text-slate-200 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div className="flex flex-col w-full h-screen text-white shadow-2xl bg-gradient-to-b from-[#081C4C] via-[#0B235E] to-[#06153A] border-r border-[#009CE5]/20">
      {/* Brand + Admin Profile & Login/Logout Track */}
      <div className="p-3.5 border-b border-white/10 bg-black/15">
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-[#009CE5] bg-[#081C4C] flex-shrink-0 shadow-md shadow-[#009CE5]/20">
            <img src="/logo.png" alt="EU Logo" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold tracking-wide truncate text-white font-heading">ERA UNIVERSITY</p>
            <p className="text-xs text-[#7DD3FC] truncate">{displayName} • {roleLabel}</p>
          </div>
        </div>

        {/* Profile & Session Track Pill */}
        <div className="mt-3 bg-white/10 rounded-xl p-2.5 border border-white/15 backdrop-blur-sm">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center space-x-1.5 text-[#E6F5FC] truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0"></span>
              <span className="truncate">{displayEmail || 'Online Session'}</span>
            </span>
            <button
              type="button"
              onClick={() => setShowLogTrack(!showLogTrack)}
              className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white flex items-center space-x-1 flex-shrink-0"
              title="View Login/Logout Track"
            >
              <HiClock className="w-3 h-3" />
              <span>Track</span>
            </button>
          </div>

          {latestLog && (
            <div className="mt-1 text-[10px] text-[#E6F5FC]/80 flex items-center justify-between">
              <span>Login: {formatTimeShort(latestLog.loginAt)}</span>
            </div>
          )}

          {showLogTrack && (
            <div className="mt-2 pt-2 border-t border-white/15 space-y-1.5 max-h-32 overflow-y-auto">
              {recentLogs.length > 0 ? (
                recentLogs.map((log) => (
                  <div key={log._id} className="text-[10px] bg-black/20 rounded p-1.5 flex flex-col">
                    <div className="flex justify-between">
                      <span className="text-emerald-300 font-medium">In: {formatTimeShort(log.loginAt)}</span>
                      <span className={log.status === 'active' ? 'text-sky-300' : 'text-amber-300'}>
                        {log.status === 'active' ? 'Active' : 'Out'}
                      </span>
                    </div>
                    {log.logoutAt && (
                      <span className="text-white/70">Out: {formatTimeShort(log.logoutAt)}</span>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-white/70">No recent logs</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Navigation - Scrollable */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="p-3 space-y-3">
          {/* Dashboard */}
          <div>
            {menuItems.map((item) => (
              <NavLink key={item.path} to={item.path} onClick={handleNavClick} className={navLinkClass}>
                <span className="transition-transform duration-200 group-hover:scale-110 flex-shrink-0">
                  {item.icon}
                </span>
                <span className="font-medium text-sm truncate">{item.title}</span>
              </NavLink>
            ))}
          </div>

          {/* Students Section */}
          {(hasPermission('student') || hasPermission('students.view') || hasPermission('students.create')) && (
            <div>
              <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]/70">
                Students
              </p>
              <div className="space-y-1">
                {studentItems
                  .filter(item => {
                    if (item.path === '/students/add') {
                      return isSuperAdmin() || hasPermission('students.create') || hasPermission('studentManagement');
                    }
                    if (item.path === '/students/show') {
                      return isSuperAdmin() || hasPermission('students.view') || hasPermission('studentManagement');
                    }
                    return true;
                  })
                  .map((item) => (
                    <NavLink key={item.path} to={item.path} onClick={handleNavClick} className={navLinkClass}>
                      <span className="transition-transform duration-200 group-hover:scale-110 flex-shrink-0">
                        {item.icon}
                      </span>
                      <span className="text-sm font-medium truncate">{item.title}</span>
                    </NavLink>
                  ))}
              </div>
            </div>
          )}

          {/* Fee Management Section */}
          {(hasPermission('fee') || hasPermission('fees.view') || hasPermission('fees.create')) && (
            <div>
              <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]/70">
                Fees &amp; Reports
              </p>
              <div className="space-y-1">
                {feeItems
                  .filter(item => {
                    if (item.path === '/fees/add') {
                      return isSuperAdmin() || hasPermission('fees.create') || hasPermission('feeManagement');
                    }
                    if (item.path === '/fees/show' || item.path === '/fees/upcoming') {
                      return isSuperAdmin() || hasPermission('fees.view') || hasPermission('feeManagement');
                    }
                    return true;
                  })
                  .map((item) => (
                    <NavLink key={item.path} to={item.path} onClick={handleNavClick} className={navLinkClass}>
                      <span className="transition-transform duration-200 group-hover:scale-110 flex-shrink-0">
                        {item.icon}
                      </span>
                      <span className="text-sm font-medium truncate">{item.title}</span>
                    </NavLink>
                  ))}
              </div>
            </div>
          )}

          {/* Settings & Admin Controls */}
          {isSuperAdmin() && (
            <div>
              <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]/70">
                Administration
              </p>
              <button
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={`flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl transition-all duration-200 group text-[15px] font-medium ${
                  isSettingsOpen || location.pathname.startsWith('/settings') || location.pathname.startsWith('/employees')
                    ? 'bg-gradient-to-r from-[#009CE5] to-[#00B4F0] text-white shadow-lg shadow-[#009CE5]/30'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <div className="flex items-center space-x-3.5">
                  <HiCog className="w-5 h-5 transition-transform duration-200 group-hover:rotate-45 flex-shrink-0" />
                  <span className="truncate">Settings &amp; Staff</span>
                </div>
                {isSettingsOpen ? <HiChevronDown className="w-4 h-4" /> : <HiChevronRight className="w-4 h-4" />}
              </button>
              {isSettingsOpen && (
                <div className="ml-3 mt-1.5 pl-2.5 border-l-2 border-[#009CE5]/50 space-y-1">
                  {settingsItems.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={handleNavClick}
                      className={({ isActive }) =>
                        `flex items-center space-x-2.5 px-3 py-2 rounded-lg transition-all duration-200 group ${
                          isActive
                            ? 'bg-[#009CE5]/25 text-white font-semibold border border-[#009CE5]/40'
                            : 'text-slate-300 hover:text-white hover:bg-white/10'
                        }`
                      }
                    >
                      <span className="flex-shrink-0">{item.icon}</span>
                      <span className="text-xs font-medium truncate">{item.title}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Account */}
          <div>
            <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]/70">
              Account
            </p>
            <div className="space-y-1">
              <NavLink to="/profile" onClick={handleNavClick} className={navLinkClass}>
                <HiUserCircle className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 flex-shrink-0" />
                <span className="text-sm font-medium truncate">My Profile</span>
              </NavLink>
              <NavLink to="/change-password" onClick={handleNavClick} className={navLinkClass}>
                <HiKey className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 flex-shrink-0" />
                <span className="text-sm font-medium truncate">Change Password</span>
              </NavLink>
            </div>
          </div>
        </div>
      </div>

      {/* Logout Button - Fixed at Bottom */}
      <div className="flex-shrink-0 p-3 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="flex items-center w-full px-3.5 py-2.5 space-x-3 text-rose-200 bg-rose-500/15 transition-all duration-200 border border-rose-400/30 rounded-xl group hover:bg-rose-500 hover:text-white text-[15px]"
        >
          <HiLogout className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-0.5 flex-shrink-0" />
          <span className="font-semibold truncate">Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;

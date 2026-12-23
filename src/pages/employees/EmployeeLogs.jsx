import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../../utils/api';
import Pagination from '../../components/Pagination';
import Loader from '../../components/Loader';
import toast from 'react-hot-toast';
import {
  HiArrowLeft,
  HiRefresh,
  HiSearch,
  HiClipboardList,
  HiCheckCircle,
  HiClock
} from 'react-icons/hi';

const EmployeeLogs = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('employee');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    fetchLogs();
  }, [roleFilter, statusFilter]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getLoginLogs({
        role: roleFilter,
        status: statusFilter,
        search: searchTerm
      });
      setLogs(res.data?.data || []);
      setCurrentPage(1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch login logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter((log) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (log.name || '').toLowerCase().includes(q) ||
      (log.email || '').toLowerCase().includes(q)
    );
  });

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const formatDuration = (loginAt, logoutAt) => {
    if (!loginAt) return '—';
    const start = new Date(loginAt).getTime();
    const end = logoutAt ? new Date(logoutAt).getTime() : Date.now();
    const diffMs = Math.max(0, end - start);
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs > 0) return `${hrs}h ${remMins}m`;
    return `${remMins}m`;
  };

  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="bg-gray-500 text-white px-3.5 py-2 rounded-xl hover:bg-gray-600 flex items-center space-x-1.5 text-sm"
          >
            <HiArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#081C4C] flex items-center gap-2">
              <HiClipboardList className="w-7 h-7 text-[#009CE5]" />
              <span>Employee Log History</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500">
              Track employee &amp; admin login/logout timestamps and session status
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            fetchLogs();
            toast.success('Logs refreshed!');
          }}
          className="bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white px-4 py-2 rounded-xl hover:opacity-95 flex items-center justify-center space-x-2 text-sm font-medium shadow-sm"
        >
          <HiRefresh className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <HiSearch className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by employee name or email..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#009CE5] focus:border-transparent"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#009CE5] focus:border-transparent"
        >
          <option value="employee">Employees Only</option>
          <option value="all">All Users (Admin + Employees)</option>
          <option value="super_admin">Super Admin Only</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#009CE5] focus:border-transparent"
        >
          <option value="all">All Status</option>
          <option value="active">Active Session</option>
          <option value="logged_out">Logged Out</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-[#081C4C] text-white">
              <tr>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Sr. No.</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">User</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Role</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Login Time</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Logout Time</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Duration</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedLogs.length > 0 ? (
                paginatedLogs.map((log, index) => (
                  <tr key={log._id} className="hover:bg-[#E6F5FC]/40 transition-colors">
                    <td className="px-4 py-3.5 text-sm font-medium text-gray-700">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-gray-900">{log.name || 'User'}</div>
                      <div className="text-xs text-gray-500">{log.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                          log.role === 'super_admin'
                            ? 'bg-[#081C4C]/10 text-[#081C4C]'
                            : 'bg-[#009CE5]/15 text-[#0077B6]'
                        }`}
                      >
                        {log.role === 'super_admin' ? 'Super Admin' : log.role === 'admin' ? 'Admin' : 'Employee'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs sm:text-sm text-gray-700 whitespace-nowrap">
                      {formatDateTime(log.loginAt)}
                    </td>
                    <td className="px-4 py-3.5 text-xs sm:text-sm text-gray-700 whitespace-nowrap">
                      {log.logoutAt ? formatDateTime(log.logoutAt) : <span className="text-gray-400">Still active</span>}
                    </td>
                    <td className="px-4 py-3.5 text-xs sm:text-sm font-medium text-gray-700 whitespace-nowrap">
                      {formatDuration(log.loginAt, log.logoutAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {log.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">
                          <HiCheckCircle className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">
                          <HiClock className="w-3.5 h-3.5" />
                          Logged Out
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-4 py-10 text-center text-sm text-gray-500">
                    No login/logout logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalItems={filteredLogs.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(size) => {
            setItemsPerPage(size);
            setCurrentPage(1);
          }}
        />
      </div>
    </div>
  );
};

export default EmployeeLogs;

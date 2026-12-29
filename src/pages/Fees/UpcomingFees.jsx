import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { feeAPI, studentAPI, employeeAPI, adminAPI } from '../../utils/api';
import { useRole } from '../../context/RoleContext';
import Loader from '../../components/Loader';
import Pagination from '../../components/Pagination';
import {
  FaExclamationTriangle,
  FaEye,
  FaUsers,
  FaRupeeSign,
  FaCalendarAlt,
  FaCheckCircle,
  FaUserTie
} from 'react-icons/fa';

const UpcomingFees = () => {
  const navigate = useNavigate();
  const { isSuperAdmin } = useRole();
  const [allStudents, setAllStudents] = useState([]);
  const [allFees, setAllFees] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [employeeLogs, setEmployeeLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('dues');
  const [timePeriod, setTimePeriod] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedSpeciality, setSelectedSpeciality] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReportData = async () => {
    try {
      setLoading(true);
      setError('');

      const requests = [
        studentAPI.getFeeOptions(),
        feeAPI.getAll(),
        employeeAPI.getAll().catch(() => ({ data: { data: [] } }))
      ];

      if (isSuperAdmin()) {
        requests.push(
          adminAPI.getLoginLogs({ role: 'employee', status: 'all' }).catch(() => ({ data: { data: [] } }))
        );
      }

      const [studentsRes, feesRes, employeesRes, logsRes] = await Promise.all(requests);

      const studentsData = studentsRes?.data?.data || studentsRes?.data || [];
      const feesData = feesRes?.data?.data || feesRes?.data || [];
      const employeesData = employeesRes?.data?.data || employeesRes?.data || [];
      const logsData = logsRes?.data?.data || logsRes?.data || [];

      setAllStudents(Array.isArray(studentsData) ? studentsData : []);
      setAllFees(Array.isArray(feesData) ? feesData : []);
      setAllEmployees(Array.isArray(employeesData) ? employeesData : []);
      setEmployeeLogs(Array.isArray(logsData) ? logsData : []);
    } catch (err) {
      setError('Failed to fetch report data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, []);

  const getDateRange = () => {
    if (timePeriod === 'all') return null;
    const now = new Date();
    let startDate, endDate;

    switch (timePeriod) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        break;
      case 'week': {
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        startDate = startOfWeek;
        endDate = new Date(startOfWeek);
        endDate.setDate(startOfWeek.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        break;
      }
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        break;
      default:
        return null;
    }
    return { startDate, endDate };
  };

  const getStudentTotalFee = (student) => {
    const componentSum =
      (student.tuitionFee || 0) +
      (student.hostelFee || 0) +
      (student.securityFee || 0) +
      (student.acCharge || 0) +
      (student.miscellaneousFee || 0);
    return componentSum > 0 ? componentSum : (student.totalFee || 0);
  };

  const departmentOptions = useMemo(() => {
    const set = new Set();
    allStudents.forEach((s) => {
      const dept = typeof s.department === 'object' ? s.department?.name : s.department;
      if (dept) set.add(dept);
    });
    return Array.from(set).sort();
  }, [allStudents]);

  const specialityOptions = useMemo(() => {
    const set = new Set();
    allStudents.forEach((s) => {
      const dept = typeof s.department === 'object' ? s.department?.name : s.department;
      if (selectedDepartment !== 'all' && dept !== selectedDepartment) return;
      const spec = typeof s.speciality === 'object' ? s.speciality?.name : s.speciality;
      if (spec) set.add(spec);
    });
    return Array.from(set).sort();
  }, [allStudents, selectedDepartment]);

  const reportMetrics = useMemo(() => {
    const range = getDateRange();

    const matchesDeptSpec = (s) => {
      const dept = typeof s.department === 'object' ? s.department?.name : s.department;
      const spec = typeof s.speciality === 'object' ? s.speciality?.name : s.speciality;
      if (selectedDepartment !== 'all' && dept !== selectedDepartment) return false;
      if (selectedSpeciality !== 'all' && spec !== selectedSpeciality) return false;
      return true;
    };

    const deptSpecStudents = allStudents.filter(matchesDeptSpec);
    const allowedStudentIds = new Set(deptSpecStudents.map((s) => String(s._id)));

    const filteredStudents = range
      ? deptSpecStudents.filter((s) => {
          const d = new Date(s.createdAt);
          return d >= range.startDate && d <= range.endDate;
        })
      : allStudents;

    const paidFeesAll = allFees.filter((f) => f.status === 'paid');
    const filteredPayments = range
      ? paidFeesAll.filter((f) => {
          const d = new Date(f.paidDate || f.createdAt);
          return d >= range.startDate && d <= range.endDate;
        })
      : paidFeesAll;

    const paidByStudent = {};
    paidFeesAll.forEach((fee) => {
      const sid = fee.studentId?._id || fee.studentId;
      if (!sid) return;
      paidByStudent[sid] = (paidByStudent[sid] || 0) + (fee.paidAmount || fee.amount || 0);
    });

    let totalExpectedFee = 0;
    let totalCollectedFee = 0;
    const dueStudents = [];
    const deptBreakdown = {};

    allStudents.forEach((student) => {
      const total = getStudentTotalFee(student);
      const paid = paidByStudent[student._id] || 0;
      const due = Math.max(0, total - paid);

      totalExpectedFee += total;
      totalCollectedFee += paid;

      const deptName = student.department?.name || 'Other';
      if (!deptBreakdown[deptName]) {
        deptBreakdown[deptName] = { name: deptName, total: 0, collected: 0, pending: 0, count: 0 };
      }
      deptBreakdown[deptName].total += total;
      deptBreakdown[deptName].collected += paid;
      deptBreakdown[deptName].pending += due;
      deptBreakdown[deptName].count += 1;

      if (due > 0) {
        dueStudents.push({
          ...student,
          computedTotalFee: total,
          paidAmount: paid,
          dueAmount: due
        });
      }
    });

    const totalPendingFee = Math.max(0, totalExpectedFee - totalCollectedFee);
    const collectionPercent =
      totalExpectedFee > 0 ? Math.min(100, Math.round((totalCollectedFee / totalExpectedFee) * 100)) : 0;

    // Payment method breakdown
    const methodCounts = {};
    filteredPayments.forEach((p) => {
      const method = p.paymentMethod || 'Cash';
      if (!methodCounts[method]) {
        methodCounts[method] = { name: method, y: 0, count: 0 };
      }
      methodCounts[method].y += p.paidAmount || p.amount || 0;
      methodCounts[method].count += 1;
    });

    // Employee login counts map
    const loginCountByEmployee = {};
    const activeSessionsByEmployee = {};
    employeeLogs.forEach((log) => {
      const uid = log.userId;
      if (!uid) return;
      loginCountByEmployee[uid] = (loginCountByEmployee[uid] || 0) + 1;
      if (log.status === 'active') {
        activeSessionsByEmployee[uid] = true;
      }
    });

    const enrichedEmployees = allEmployees.map((emp) => ({
      ...emp,
      totalLogins: loginCountByEmployee[emp._id] || 0,
      isOnline: !!activeSessionsByEmployee[emp._id]
    }));

    return {
      filteredStudents,
      filteredPayments,
      dueStudents,
      enrichedEmployees,
      paidByStudent,
      totalExpectedFee,
      totalCollectedFee,
      totalPendingFee,
      collectionPercent,
      departments: Object.values(deptBreakdown).sort((a, b) => b.total - a.total),
      paymentMethods: Object.values(methodCounts).sort((a, b) => b.y - a.y)
    };
  }, [allStudents, allFees, allEmployees, employeeLogs, timePeriod, selectedDepartment, selectedSpeciality]);

  // Highcharts Options
  const feePieOptions = useMemo(() => ({
    chart: { type: 'pie', height: 290, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    tooltip: {
      pointFormat: '<b>₹{point.y:,.0f}</b> ({point.percentage:.1f}%)'
    },
    plotOptions: {
      pie: {
        innerSize: '58%',
        allowPointSelect: true,
        cursor: 'pointer',
        dataLabels: {
          enabled: true,
          format: '<b>{point.name}</b>: {point.percentage:.1f}%',
          style: { fontSize: '11px', color: '#081C4C' }
        }
      }
    },
    series: [
      {
        name: 'Amount',
        colorByPoint: true,
        data: [
          { name: 'Collected', y: reportMetrics.totalCollectedFee, color: '#009CE5' },
          { name: 'Pending', y: reportMetrics.totalPendingFee, color: '#F43F5E' }
        ]
      }
    ]
  }), [reportMetrics.totalCollectedFee, reportMetrics.totalPendingFee]);

  const deptColumnOptions = useMemo(() => ({
    chart: { type: 'column', height: 290, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    xAxis: {
      categories: reportMetrics.departments.map((d) => d.name),
      crosshair: true,
      labels: { style: { color: '#334155', fontSize: '11px' } }
    },
    yAxis: {
      min: 0,
      title: { text: 'Amount (₹)', style: { color: '#64748B', fontSize: '11px' } }
    },
    tooltip: {
      shared: true,
      valuePrefix: '₹'
    },
    plotOptions: {
      column: { borderRadius: 5, borderWidth: 0 }
    },
    series: [
      {
        name: 'Collected',
        data: reportMetrics.departments.map((d) => d.collected),
        color: '#009CE5'
      },
      {
        name: 'Pending',
        data: reportMetrics.departments.map((d) => d.pending),
        color: '#F43F5E'
      }
    ]
  }), [reportMetrics.departments]);

  const studentAndEmployeeChartOptions = useMemo(() => ({
    chart: { type: 'bar', height: 290, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    xAxis: {
      categories: reportMetrics.departments.map((d) => d.name),
      labels: { style: { color: '#334155', fontSize: '11px' } }
    },
    yAxis: {
      min: 0,
      allowDecimals: false,
      title: { text: 'Count', style: { color: '#64748B', fontSize: '11px' } }
    },
    tooltip: { shared: true },
    plotOptions: {
      bar: { borderRadius: 4, borderWidth: 0 }
    },
    series: [
      {
        name: 'Students',
        data: reportMetrics.departments.map((d) => d.count),
        color: '#081C4C'
      },
      {
        name: 'Assigned Employees',
        data: reportMetrics.departments.map((d) =>
          allEmployees.filter((emp) =>
            (emp.departments || []).some((ed) => (ed.name || ed) === d.name)
          ).length
        ),
        color: '#10B981'
      }
    ]
  }), [reportMetrics.departments, allEmployees]);

  if (loading) return <Loader />;

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center bg-white p-6 rounded-2xl shadow-sm">
          <div className="mb-4 text-lg font-semibold text-red-500">{error}</div>
          <button
            onClick={fetchReportData}
            className="px-4 py-2 text-white bg-gradient-to-r from-[#081C4C] to-[#009CE5] rounded-xl hover:opacity-95"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const {
    filteredStudents,
    filteredPayments,
    dueStudents,
    enrichedEmployees,
    paidByStudent,
    totalExpectedFee,
    totalCollectedFee,
    totalPendingFee,
    collectionPercent
  } = reportMetrics;

  const activeRows =
    activeTab === 'dues'
      ? dueStudents
      : activeTab === 'students'
      ? filteredStudents
      : activeTab === 'payments'
      ? filteredPayments
      : enrichedEmployees;

  const paginatedRows = activeRows.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="w-full max-w-full space-y-5 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gradient-to-r from-[#081C4C] via-[#0B2666] to-[#009CE5] text-white p-5 rounded-2xl shadow-md">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6F5FC]/80">
            Era University • Highcharts Analytics
          </span>
          <h1 className="text-2xl font-bold mt-0.5 font-heading">
            Overall Reports (Students, Fees &amp; Employees)
          </h1>
          <p className="text-xs sm:text-sm text-[#E6F5FC]/85 mt-0.5">
            Interactive Highcharts graphs &amp; complete breakdowns across all modules
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm px-3 py-2 rounded-xl border border-white/20">
            <select
              value={selectedDepartment}
              onChange={(e) => {
                setSelectedDepartment(e.target.value);
                setSelectedSpeciality('all');
                setCurrentPage(1);
              }}
              className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer"
            >
              <option value="all" className="text-gray-900">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept} className="text-gray-900">{dept}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm px-3 py-2 rounded-xl border border-white/20">
            <select
              value={selectedSpeciality}
              onChange={(e) => {
                setSelectedSpeciality(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer"
            >
              <option value="all" className="text-gray-900">All Specialities</option>
              {specialityOptions.map((spec) => (
                <option key={spec} value={spec} className="text-gray-900">{spec}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm px-3 py-2 rounded-xl border border-white/20">
            <FaCalendarAlt className="w-4 h-4 text-[#E6F5FC]" />
            <select
              value={timePeriod}
              onChange={(e) => {
                setTimePeriod(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer"
            >
              <option value="all" className="text-gray-900">All Time (Overall)</option>
              <option value="today" className="text-gray-900">Today</option>
              <option value="week" className="text-gray-900">This Week</option>
              <option value="month" className="text-gray-900">This Month</option>
              <option value="year" className="text-gray-900">This Year</option>
            </select>
          </div>
        </div>
      </div>

      {/* Overall Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white rounded-2xl border border-[#081C4C]/10 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-gray-500">Total Students</p>
              <p className="text-2xl font-extrabold text-[#081C4C] mt-1 font-heading">{allStudents.length}</p>
              <p className="text-xs text-gray-400 mt-0.5">{dueStudents.length} with dues</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#E6F5FC] text-[#081C4C]">
              <FaUsers className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-[#081C4C]/10 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-gray-500">Expected Fee</p>
              <p className="text-2xl font-extrabold text-[#081C4C] mt-1 font-heading">
                ₹{totalExpectedFee.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">All students total</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#E6F5FC] text-[#009CE5]">
              <FaRupeeSign className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-emerald-200/70 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-emerald-600">Collected Fee</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1 font-heading">
                ₹{totalCollectedFee.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-emerald-600 mt-0.5">{collectionPercent}% collected</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-600">
              <FaCheckCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-rose-200/70 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-rose-600">Pending Balance</p>
              <p className="text-2xl font-extrabold text-rose-700 mt-1 font-heading">
                ₹{totalPendingFee.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-rose-500 mt-0.5">{filteredPayments.length} paid txns</p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600">
              <FaExclamationTriangle className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-indigo-200/70 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-indigo-600">Employees</p>
              <p className="text-2xl font-extrabold text-indigo-700 mt-1 font-heading">
                {enrichedEmployees.length}
              </p>
              <p className="text-xs text-indigo-500 mt-0.5">
                {enrichedEmployees.filter((e) => e.isOnline).length} currently active
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-600">
              <FaUserTie className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Highcharts Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
          <h3 className="text-base font-bold text-[#081C4C] mb-2">Fee Collection Ratio</h3>
          <HighchartsReact highcharts={Highcharts} options={feePieOptions} />
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
          <h3 className="text-base font-bold text-[#081C4C] mb-2">Department Fee Comparison</h3>
          <HighchartsReact highcharts={Highcharts} options={deptColumnOptions} />
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
          <h3 className="text-base font-bold text-[#081C4C] mb-2">Students &amp; Staff by Department</h3>
          <HighchartsReact highcharts={Highcharts} options={studentAndEmployeeChartOptions} />
        </div>
      </div>

      {/* Report Section Tabs */}
      <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3.5">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setActiveTab('dues'); setCurrentPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'dues'
                ? 'bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <FaExclamationTriangle className="w-4 h-4 inline mr-2" />
            Due Fees Report ({dueStudents.length})
          </button>

          <button
            onClick={() => { setActiveTab('students'); setCurrentPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'students'
                ? 'bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <FaUsers className="w-4 h-4 inline mr-2" />
            Students Report ({filteredStudents.length})
          </button>

          <button
            onClick={() => { setActiveTab('payments'); setCurrentPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'payments'
                ? 'bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <FaRupeeSign className="w-4 h-4 inline mr-2" />
            Fee Payments Report ({filteredPayments.length})
          </button>

          <button
            onClick={() => { setActiveTab('employees'); setCurrentPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'employees'
                ? 'bg-gradient-to-r from-[#081C4C] to-[#009CE5] text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <FaUserTie className="w-4 h-4 inline mr-2" />
            Employee Report ({enrichedEmployees.length})
          </button>
        </div>
      </div>

      {/* Due Fees Report Table */}
      {activeTab === 'dues' && (dueStudents.length > 0 ? (
        <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200">
            <h3 className="text-base font-bold text-[#081C4C] flex items-center">
              <FaExclamationTriangle className="w-4 h-4 mr-2 text-rose-600" />
              Students with Due Fees ({dueStudents.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#081C4C] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Sr. No.</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Department</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Total Fee</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Paid Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Balance Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedRows.map((student, index) => (
                  <tr key={student._id} className="hover:bg-[#E6F5FC]/40">
                    <td className="px-4 py-3.5 text-sm font-medium text-gray-700">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-gray-900">{student.name}</div>
                      <div className="text-xs text-gray-500">Roll: {student.rollNumber}</div>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-700">{student.department?.name || 'N/A'}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-[#081C4C]">
                      ₹{(student.computedTotalFee || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-emerald-600">
                      ₹{(student.paidAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-rose-600">
                      ₹{(student.dueAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => navigate(`/students/details/${student._id}`)}
                        className="flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#081C4C] to-[#009CE5] rounded-lg hover:opacity-95"
                      >
                        <FaEye className="w-3.5 h-3.5 mr-1" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={dueStudents.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}
          />
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl shadow-sm p-8 text-center">
          <FaCheckCircle className="w-12 h-12 mx-auto text-emerald-400 mb-3" />
          <h3 className="text-lg font-semibold text-gray-900">No Due Fees</h3>
          <p className="text-sm text-gray-500">All student fees are paid up to date.</p>
        </div>
      ))}

      {/* Students Report Table */}
      {activeTab === 'students' && (filteredStudents.length > 0 ? (
        <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200">
            <h3 className="text-base font-bold text-[#081C4C] flex items-center">
              <FaUsers className="w-4 h-4 mr-2 text-[#009CE5]" />
              Students Report ({filteredStudents.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#081C4C] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Sr. No.</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Roll No</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Department</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Total Fee</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Paid</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Balance</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedRows.map((student, index) => {
                  const total = getStudentTotalFee(student);
                  const paid = paidByStudent[student._id] || 0;
                  const bal = Math.max(0, total - paid);
                  return (
                    <tr key={student._id} className="hover:bg-[#E6F5FC]/40">
                      <td className="px-4 py-3.5 text-sm font-medium text-gray-700">
                        {(currentPage - 1) * itemsPerPage + index + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-sm font-semibold text-gray-900">{student.name}</div>
                        <div className="text-xs text-gray-500">{student.phone}</div>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-gray-900">{student.rollNumber}</td>
                      <td className="px-4 py-3.5 text-sm text-gray-700">{student.department?.name || 'N/A'}</td>
                      <td className="px-4 py-3.5 text-sm font-semibold text-[#081C4C]">₹{total.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5 text-sm font-semibold text-emerald-600">₹{paid.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5 text-sm font-semibold text-rose-600">₹{bal.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5">
                        <button
                          onClick={() => navigate(`/students/details/${student._id}`)}
                          className="flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#081C4C] to-[#009CE5] rounded-lg hover:opacity-95"
                        >
                          <FaEye className="w-3.5 h-3.5 mr-1" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredStudents.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}
          />
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl shadow-sm p-8 text-center">
          <FaUsers className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <h3 className="text-lg font-semibold text-gray-900">No Students Found</h3>
          <p className="text-sm text-gray-500">No students match the selected time period.</p>
        </div>
      ))}

      {/* Payments Report Table */}
      {activeTab === 'payments' && (filteredPayments.length > 0 ? (
        <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200">
            <h3 className="text-base font-bold text-[#081C4C] flex items-center">
              <FaRupeeSign className="w-4 h-4 mr-2 text-emerald-600" />
              Fee Payments Report ({filteredPayments.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#081C4C] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Sr. No.</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Fee Type</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Method</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedRows.map((payment, index) => (
                  <tr key={payment._id} className="hover:bg-[#E6F5FC]/40">
                    <td className="px-4 py-3.5 text-sm font-medium text-gray-700">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-gray-900">{payment.studentId?.name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">Roll: {payment.studentId?.rollNumber || 'N/A'}</div>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-900">{payment.feeType}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-emerald-600">
                      ₹{(payment.paidAmount || payment.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-900">{payment.paymentMethod || 'Cash'}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500">
                      {payment.paidDate ? new Date(payment.paidDate).toLocaleDateString('en-IN') : 'N/A'}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => navigate(`/students/details/${payment.studentId?._id}`)}
                        className="flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#081C4C] to-[#009CE5] rounded-lg hover:opacity-95"
                      >
                        <FaEye className="w-3.5 h-3.5 mr-1" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredPayments.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}
          />
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl shadow-sm p-8 text-center">
          <FaRupeeSign className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <h3 className="text-lg font-semibold text-gray-900">No Payments Found</h3>
          <p className="text-sm text-gray-500">No fee payments recorded in this period.</p>
        </div>
      ))}

      {/* Employees Report Table */}
      {activeTab === 'employees' && (enrichedEmployees.length > 0 ? (
        <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#081C4C] flex items-center">
              <FaUserTie className="w-4 h-4 mr-2 text-indigo-600" />
              Employees Report ({enrichedEmployees.length})
            </h3>
            {isSuperAdmin() && (
              <button
                onClick={() => navigate('/employees/logs')}
                className="text-xs font-semibold text-[#009CE5] hover:underline"
              >
                View Full Login/Logout Logs →
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#081C4C] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Sr. No.</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Employee</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Departments</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Permissions</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Total Logins</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Session Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedRows.map((emp, index) => (
                  <tr key={emp._id} className="hover:bg-[#E6F5FC]/40">
                    <td className="px-4 py-3.5 text-sm font-medium text-gray-700">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-gray-900">{emp.name}</div>
                      <div className="text-xs text-gray-500">{emp.email}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-gray-700">
                      {(emp.departments || []).length > 0
                        ? emp.departments.map((d) => d.name || d).join(', ')
                        : 'None'}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {emp.permissions?.studentManagement && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#E6F5FC] text-[#081C4C]">
                            Students
                          </span>
                        )}
                        {emp.permissions?.feeManagement && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-100 text-emerald-700">
                            Fees
                          </span>
                        )}
                        {!emp.permissions?.studentManagement && !emp.permissions?.feeManagement && (
                          <span className="text-xs text-gray-400">No modules</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-[#081C4C]">
                      {emp.totalLogins}
                    </td>
                    <td className="px-4 py-3.5">
                      {emp.isOnline ? (
                        <span className="inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">
                          Online
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-600">
                          Offline
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={enrichedEmployees.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}
          />
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl shadow-sm p-8 text-center">
          <FaUserTie className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <h3 className="text-lg font-semibold text-gray-900">No Employees Found</h3>
          <p className="text-sm text-gray-500">No employee records available.</p>
        </div>
      ))}
    </div>
  );
};

export default UpcomingFees;

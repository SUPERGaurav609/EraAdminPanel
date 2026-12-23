import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { adminAPI, studentAPI, feeAPI } from '../utils/api';
import {
  HiUsers,
  HiClock,
  HiCalendar,
  HiUserAdd,
  HiUserGroup,
  HiCheckCircle,
  HiOfficeBuilding,
  HiAcademicCap,
  HiClipboardList,
  HiDocumentReport,
  HiCurrencyRupee,
  HiArrowRight
} from 'react-icons/hi';
import { FaRupeeSign } from 'react-icons/fa';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalFees: 0,
    paidFees: 0,
    dueFees: 0,
    upcomingFees: 0,
    studentsWithFullFeesPaid: 0,
    studentsWithPendingFees: 0,
    totalAmountCollected: 0,
    pendingAmount: 0,
    totalDepartments: 0,
    totalSpecialities: 0,
    totalEmployees: 0,
    totalEmployeeLogs: 0
  });
  const [students, setStudents] = useState([]);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('admin');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, studentsRes, feesRes] = await Promise.all([
        adminAPI.getDashboardStats(),
        studentAPI.getFeeOptions().catch(() => ({ data: { data: [] } })),
        feeAPI.getAll().catch(() => ({ data: { data: [] } }))
      ]);

      const data = statsRes.data;
      setStats({
        totalStudents: data.totalStudents || 0,
        totalFees: data.totalFees || 0,
        paidFees: data.paidFees || 0,
        dueFees: data.pendingFees || 0,
        upcomingFees: data.overdueFees || 0,
        studentsWithFullFeesPaid: data.fullFeesPaidStudents || 0,
        studentsWithPendingFees: data.pendingStudents || 0,
        totalAmountCollected: data.totalAmountCollected || 0,
        pendingAmount: data.pendingAmount || 0,
        totalDepartments: data.totalDepartments || 0,
        totalSpecialities: data.totalSpecialities || 0,
        totalEmployees: data.totalEmployees || 0,
        totalEmployeeLogs: data.totalEmployeeLogs || 0
      });

      const studentsData = studentsRes?.data?.data || studentsRes?.data || [];
      const feesData = feesRes?.data?.data || feesRes?.data || [];
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setFees(Array.isArray(feesData) ? feesData : []);
    } catch (error) {
      // Keep default zeros on error
    } finally {
      setLoading(false);
    }
  };

  const isSuperAdmin = !user || user.role === 'super_admin';
  const canStudent = isSuperAdmin || user?.permissions?.studentManagement;
  const canFee = isSuperAdmin || user?.permissions?.feeManagement;

  const chartMetrics = useMemo(() => {
    const paidByStudent = {};
    const monthlyCollected = {};

    fees.forEach((f) => {
      if (f.status === 'paid') {
        const sid = f.studentId?._id || f.studentId;
        const amt = f.paidAmount || f.amount || 0;
        if (sid) {
          paidByStudent[sid] = (paidByStudent[sid] || 0) + amt;
        }
        const dateObj = new Date(f.paidDate || f.createdAt);
        if (!isNaN(dateObj.getTime())) {
          const key = dateObj.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
          monthlyCollected[key] = (monthlyCollected[key] || 0) + amt;
        }
      }
    });

    const deptMap = {};
    let totalExpected = 0;
    let totalCollected = 0;

    students.forEach((s) => {
      const comp =
        (s.tuitionFee || 0) +
        (s.hostelFee || 0) +
        (s.securityFee || 0) +
        (s.acCharge || 0) +
        (s.miscellaneousFee || 0);
      const total = comp > 0 ? comp : (s.totalFee || 0);
      const paid = paidByStudent[s._id] || 0;
      const pending = Math.max(0, total - paid);

      totalExpected += total;
      totalCollected += paid;

      const deptName = s.department?.name || 'Other';
      if (!deptMap[deptName]) {
        deptMap[deptName] = { name: deptName, collected: 0, pending: 0, students: 0 };
      }
      deptMap[deptName].collected += paid;
      deptMap[deptName].pending += pending;
      deptMap[deptName].students += 1;
    });

    const collectedVal = totalCollected > 0 ? totalCollected : stats.totalAmountCollected;
    const pendingVal = totalExpected > 0 ? Math.max(0, totalExpected - totalCollected) : stats.pendingAmount;

    return {
      collectedVal,
      pendingVal,
      departments: Object.values(deptMap).sort((a, b) => (b.collected + b.pending) - (a.collected + a.pending)),
      monthLabels: Object.keys(monthlyCollected),
      monthValues: Object.values(monthlyCollected)
    };
  }, [students, fees, stats.totalAmountCollected, stats.pendingAmount]);

  const collectionDonutOptions = useMemo(() => ({
    chart: { type: 'pie', height: 260, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    tooltip: { pointFormat: '<b>₹{point.y:,.0f}</b> ({point.percentage:.1f}%)' },
    plotOptions: {
      pie: {
        innerSize: '58%',
        allowPointSelect: true,
        cursor: 'pointer',
        dataLabels: {
          enabled: true,
          format: '<b>{point.name}</b><br/>{point.percentage:.1f}%',
          style: { fontSize: '11px', color: '#081C4C' }
        }
      }
    },
    series: [
      {
        name: 'Amount',
        data: [
          { name: 'Collected', y: chartMetrics.collectedVal, color: '#009CE5' },
          { name: 'Pending', y: chartMetrics.pendingVal, color: '#F43F5E' }
        ]
      }
    ]
  }), [chartMetrics.collectedVal, chartMetrics.pendingVal]);

  const deptColumnOptions = useMemo(() => ({
    chart: { type: 'column', height: 260, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    xAxis: {
      categories: chartMetrics.departments.map((d) => d.name),
      labels: { style: { color: '#334155', fontSize: '11px' } }
    },
    yAxis: {
      min: 0,
      title: { text: 'Amount (₹)', style: { color: '#64748B', fontSize: '11px' } }
    },
    tooltip: { shared: true, valuePrefix: '₹' },
    plotOptions: { column: { borderRadius: 5, borderWidth: 0 } },
    series: [
      {
        name: 'Collected',
        data: chartMetrics.departments.map((d) => d.collected),
        color: '#009CE5'
      },
      {
        name: 'Pending',
        data: chartMetrics.departments.map((d) => d.pending),
        color: '#F43F5E'
      }
    ]
  }), [chartMetrics.departments]);

  const overviewSplineOptions = useMemo(() => ({
    chart: { type: 'areaspline', height: 260, backgroundColor: 'transparent' },
    title: { text: null },
    credits: { enabled: false },
    xAxis: {
      categories:
        chartMetrics.monthLabels.length > 0
          ? chartMetrics.monthLabels
          : ['Paid Students', 'Pending Students', 'Paid Fees', 'Pending Fees'],
      labels: { style: { color: '#334155', fontSize: '11px' } }
    },
    yAxis: {
      min: 0,
      title: {
        text: chartMetrics.monthLabels.length > 0 ? 'Collected (₹)' : 'Count',
        style: { color: '#64748B', fontSize: '11px' }
      }
    },
    tooltip: {
      valuePrefix: chartMetrics.monthLabels.length > 0 ? '₹' : ''
    },
    plotOptions: {
      areaspline: {
        fillOpacity: 0.2,
        marker: { radius: 4 }
      }
    },
    series: [
      {
        name: chartMetrics.monthLabels.length > 0 ? 'Fee Collection' : 'Overview Count',
        data:
          chartMetrics.monthLabels.length > 0
            ? chartMetrics.monthValues
            : [
                stats.studentsWithFullFeesPaid,
                stats.studentsWithPendingFees,
                stats.paidFees,
                stats.dueFees
              ],
        color: '#081C4C'
      }
    ]
  }), [
    chartMetrics.monthLabels,
    chartMetrics.monthValues,
    stats.studentsWithFullFeesPaid,
    stats.studentsWithPendingFees,
    stats.paidFees,
    stats.dueFees
  ]);

  const statCards = [
    {
      title: 'Total Students',
      value: stats.totalStudents,
      subtitle: 'View all students',
      to: '/students/show',
      icon: <HiUsers className="w-6 h-6 text-[#081C4C]" />,
      iconBg: 'bg-[#E6F5FC]',
      valueColor: 'text-[#081C4C]',
      visible: canStudent
    },
    {
      title: 'Full Fees Paid',
      value: stats.studentsWithFullFeesPaid,
      subtitle: 'Paid students list',
      to: '/students/show?filter=paid',
      icon: <HiCheckCircle className="w-6 h-6 text-emerald-600" />,
      iconBg: 'bg-emerald-100',
      valueColor: 'text-emerald-600',
      visible: canStudent
    },
    {
      title: 'Pending Students',
      value: stats.studentsWithPendingFees,
      subtitle: 'View due reports',
      to: '/fees/upcoming',
      icon: <HiClock className="w-6 h-6 text-rose-600" />,
      iconBg: 'bg-rose-100',
      valueColor: 'text-rose-600',
      visible: canFee
    },
    {
      title: 'All Fee Records',
      value: stats.totalFees,
      subtitle: `${stats.paidFees} paid • ${stats.dueFees} pending`,
      to: '/fees/show',
      icon: <HiCurrencyRupee className="w-6 h-6 text-[#009CE5]" />,
      iconBg: 'bg-[#E6F5FC]',
      valueColor: 'text-[#009CE5]',
      visible: canFee
    },
    {
      title: 'Overdue / Report',
      value: stats.upcomingFees,
      subtitle: 'Open fee reports',
      to: '/fees/upcoming',
      icon: <HiCalendar className="w-6 h-6 text-amber-600" />,
      iconBg: 'bg-amber-100',
      valueColor: 'text-amber-600',
      visible: canFee
    },
    {
      title: 'Departments',
      value: stats.totalDepartments,
      subtitle: 'Manage departments',
      to: '/settings/add-department',
      icon: <HiOfficeBuilding className="w-6 h-6 text-[#081C4C]" />,
      iconBg: 'bg-[#E6F5FC]',
      valueColor: 'text-[#081C4C]',
      visible: isSuperAdmin
    },
    {
      title: 'Specialities',
      value: stats.totalSpecialities,
      subtitle: 'Manage specialities & seats',
      to: '/settings/add-speciality',
      icon: <HiAcademicCap className="w-6 h-6 text-[#009CE5]" />,
      iconBg: 'bg-[#E6F5FC]',
      valueColor: 'text-[#009CE5]',
      visible: isSuperAdmin
    },
    {
      title: 'Employees',
      value: stats.totalEmployees,
      subtitle: 'Manage staff access',
      to: '/employees/manage',
      icon: <HiUserGroup className="w-6 h-6 text-indigo-600" />,
      iconBg: 'bg-indigo-100',
      valueColor: 'text-indigo-600',
      visible: isSuperAdmin
    },
    {
      title: 'Employee Logs',
      value: stats.totalEmployeeLogs,
      subtitle: 'Login & logout history',
      to: '/employees/logs',
      icon: <HiClipboardList className="w-6 h-6 text-teal-600" />,
      iconBg: 'bg-teal-100',
      valueColor: 'text-teal-600',
      visible: isSuperAdmin
    }
  ].filter(card => card.visible);

  const quickActions = [
    {
      title: 'Add Student',
      description: 'Register new student',
      icon: <HiUserAdd className="w-7 h-7" />,
      link: '/students/add',
      color: 'from-[#081C4C] to-[#0B2666]',
      permission: 'students'
    },
    {
      title: 'Collect Fee',
      description: 'Process fee payment',
      icon: <FaRupeeSign className="w-7 h-7" />,
      link: '/fees/add',
      color: 'from-[#009CE5] to-[#0077B6]',
      permission: 'fees'
    },
    {
      title: 'View Students',
      description: 'Manage student data',
      icon: <HiUserGroup className="w-7 h-7" />,
      link: '/students/show',
      color: 'from-[#081C4C] to-[#009CE5]',
      permission: 'students'
    },
    {
      title: 'Fee Report',
      description: 'Due & collection report',
      icon: <HiDocumentReport className="w-7 h-7" />,
      link: '/fees/upcoming',
      color: 'from-amber-600 to-orange-500',
      permission: 'fees'
    },
    {
      title: 'Manage Employees',
      description: 'Staff & permissions',
      icon: <HiUserGroup className="w-7 h-7" />,
      link: '/employees/manage',
      color: 'from-indigo-700 to-indigo-500',
      permission: 'admin'
    },
    {
      title: 'Employee Log History',
      description: 'Track login & logout logs',
      icon: <HiClipboardList className="w-7 h-7" />,
      link: '/employees/logs',
      color: 'from-teal-700 to-emerald-500',
      permission: 'admin'
    }
  ];

  const getFilteredActions = () => {
    if (!user || user.role === 'super_admin') return quickActions;
    if (user.role === 'employee') {
      return quickActions.filter(action => {
        if (action.permission === 'admin') return false;
        if (action.permission === 'students') return user.permissions?.studentManagement;
        if (action.permission === 'fees') return user.permissions?.feeManagement;
        return true;
      });
    }
    return quickActions;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-b-2 rounded-full animate-spin border-[#009CE5]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Era University Welcome Banner */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-[#081C4C] via-[#0B2666] to-[#009CE5] text-white shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6F5FC]/80">
            Era University • Fee Management
          </span>
          <h1 className="text-lg sm:text-xl font-bold mt-0.5">
            Welcome, {user?.name || (isSuperAdmin ? 'Era Admin' : 'Staff')}
          </h1>
          <p className="text-xs text-[#E6F5FC]/85 mt-0.5">
            Click any stat card below to jump directly to that section.
          </p>
        </div>
      </div>

      {/* Clickable Stats Cards for All Pages */}
      <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {statCards.map((card, idx) => (
          <Link
            key={idx}
            to={card.to}
            className="group relative overflow-hidden p-4 bg-white border border-[#081C4C]/10 shadow-sm hover:shadow-xl hover:shadow-[#009CE5]/10 hover:border-[#009CE5]/60 rounded-2xl transition-all duration-200 transform hover:-translate-y-1 block"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#081C4C] via-[#009CE5] to-[#00B4F0] opacity-75 group-hover:opacity-100 transition-opacity"></div>
            <div className="flex items-center justify-between pt-1">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
                  {card.title}
                </p>
                <p className={`text-2xl font-extrabold mt-1 truncate font-heading ${card.valueColor}`}>
                  {card.value}
                </p>
                <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1 group-hover:text-[#009CE5] font-medium transition-colors">
                  <span>{card.subtitle}</span>
                  <HiArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </p>
              </div>
              <div className={`flex items-center justify-center w-11 h-11 ${card.iconBg} rounded-xl flex-shrink-0 shadow-sm group-hover:scale-110 transition-transform`}>
                {card.icon}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Highcharts Analytics Section */}
      {canFee && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#081C4C]/10 shadow-sm p-4">
            <h3 className="text-base font-bold text-[#081C4C] mb-1">Fee Collection Overview</h3>
            <p className="text-xs text-slate-400 mb-2">Collected vs Pending Balance</p>
            <HighchartsReact highcharts={Highcharts} options={collectionDonutOptions} />
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#081C4C]/10 shadow-sm p-4">
            <h3 className="text-base font-bold text-[#081C4C] mb-1">Department Fee Breakdown</h3>
            <p className="text-xs text-slate-400 mb-2">Collected vs Pending by Department</p>
            <HighchartsReact highcharts={Highcharts} options={deptColumnOptions} />
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#081C4C]/10 shadow-sm p-4">
            <h3 className="text-base font-bold text-[#081C4C] mb-1">Collection Trend</h3>
            <p className="text-xs text-slate-400 mb-2">Fee collection &amp; activity overview</p>
            <HighchartsReact highcharts={Highcharts} options={overviewSplineOptions} />
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="p-4 bg-white border border-gray-100 shadow-sm rounded-xl">
        <h2 className="mb-3 text-base sm:text-lg font-bold text-[#081C4C]">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {getFilteredActions().map((action, index) => (
            <Link
              key={index}
              to={action.link}
              className="group block transition-all duration-300 transform hover:scale-[1.01] hover:shadow-md rounded-xl overflow-hidden border border-gray-100"
            >
              <div className={`bg-gradient-to-br ${action.color} p-3.5 text-white h-full relative overflow-hidden`}>
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute -top-4 -right-4 w-20 h-20 rounded-full bg-white"></div>
                  <div className="absolute -bottom-4 -left-4 w-14 h-14 rounded-full bg-white"></div>
                </div>
                <div className="relative z-10 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold mb-0.5">{action.title}</h3>
                    <p className="text-xs text-white/85">{action.description}</p>
                  </div>
                  <div className="p-2.5 bg-white/20 rounded-lg backdrop-blur-sm">
                    {action.icon}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

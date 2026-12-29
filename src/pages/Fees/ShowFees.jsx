import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { feeAPI, studentAPI, notificationAPI } from '../../utils/api';
import Loader from '../../components/Loader';
import Pagination from '../../components/Pagination';
import { PrintFeeListButton, PrintPageButton } from '../../components/PrintButton';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { HiPrinter, HiEye, HiRefresh, HiPlus, HiDocumentText, HiBell, HiPhone, HiUpload, HiDownload } from 'react-icons/hi';
import { FaRupeeSign } from 'react-icons/fa';
import { MdCheckCircle, MdError } from 'react-icons/md';

const ShowFees = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [fees, setFees] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedFeeDetails, setSelectedFeeDetails] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [importing, setImporting] = useState(false);

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'Roll Number': 'ERA001',
        'Student Name': 'Rahul Sharma',
        'Total fee': 0,
        'Tuition Fee': 0,
        'Hostel Fee': 0,
        'Security Fee': 0,
        'AC Charge': 0,
        'Miscellaneous Fee': 0,
        'Fine': 0,
        'Payment Mode': 'Cash',
        'Next Due Date': '2026-12-31',
        'Payment Date': '2026-12-29',
        'Transaction ID': '',
        'Cheque/DD Number': '',
        'Bank Name': '',
        'Remark': ''
      }
    ];
    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fee Template');
    XLSX.writeFile(wb, 'Fee_Import_Template.xlsx');
    toast.success('Template downloaded!');
  };

  const parseExcelDate = (rawVal, fallback) => {
    if (!rawVal || String(rawVal).trim() === 'N/A') return fallback;
    if (typeof rawVal === 'number') {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      return new Date(excelEpoch.getTime() + rawVal * 86400000).toISOString().split('T')[0];
    }
    const str = String(rawVal).trim();
    const ddmmyyyy = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
    }
    const ddmmyyyyDash = str.match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (ddmmyyyyDash) {
      return `${ddmmyyyyDash[3]}-${ddmmyyyyDash[2]}-${ddmmyyyyDash[1]}`;
    }
    return str;
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      setImporting(true);
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet);

      if (!rows.length) {
        toast.error('Excel file is empty!');
        return;
      }

      let successCount = 0;
      let failCount = 0;
      let skippedDuplicateCount = 0;
      const importErrors = [];

      // Always fetch latest fees & students from DB before computing diffs
      const [freshFeesRes, freshStudentsRes] = await Promise.all([
        feeAPI.getAll(),
        studentAPI.getFeeOptions()
      ]);
      const latestFees = Array.isArray(freshFeesRes.data?.data || freshFeesRes.data)
        ? (freshFeesRes.data?.data || freshFeesRes.data)
        : fees;
      const latestStudents = Array.isArray(freshStudentsRes.data?.data || freshStudentsRes.data)
        ? (freshStudentsRes.data?.data || freshStudentsRes.data)
        : students;

      // Track already-paid amount per student & feeType from DB (+ updated live during import)
      const paidByStudentAndType = {};
      latestFees.forEach(existing => {
        const isPaid = existing.status === 'paid' || existing.status === 'Paid' || existing.status === 'PAID';
        if (!isPaid) return;
        const sid = String(existing.studentId?._id || existing.studentId || '');
        const fType = String(existing.feeType || '').toLowerCase();
        if (!sid || !fType) return;
        if (!paidByStudentAndType[sid]) paidByStudentAndType[sid] = {};
        paidByStudentAndType[sid][fType] = (paidByStudentAndType[sid][fType] || 0) + Number(existing.paidAmount || existing.amount || 0);
      });

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 2; // Excel row number (1 = header)
        const rawRoll = String(row['Roll Number'] || row['rollNumber'] || '').trim();
        const rawName = String(row['Student Name'] || row['studentName'] || '').trim();
        const roll = rawRoll.toLowerCase();
        const name = rawName.toLowerCase();

        const matchedStudent =
          (roll ? latestStudents.find(s => String(s.rollNumber || '').trim().toLowerCase() === roll) : null) ||
          (!roll && name ? latestStudents.find(s => String(s.name || '').trim().toLowerCase() === name) : null);

        if (!matchedStudent) {
          failCount++;
          importErrors.push(`Row ${rowNum} (${rawName || 'No Name'} | Roll: ${rawRoll || 'N/A'}): Student not found in our records`);
          continue;
        }

        const individualFeeColumns = [
          'Tuition Fee',
          'Hostel Fee',
          'Security Fee',
          'AC Charge',
          'Miscellaneous Fee',
          'Fine'
        ];

        const excelTotalFee = Number(row['Total fee'] || row['Total Fee'] || 0);
        const individualEntries = individualFeeColumns
          .map(col => ({ feeType: col, amount: Number(row[col] || 0) }))
          .filter(item => !isNaN(item.amount) && item.amount > 0);

        let feeEntries = [];
        if (individualEntries.length > 0) {
          // Total fee is the student's total fee, NOT a payment when individual fee payments are specified
          feeEntries = individualEntries;
          if (!isNaN(excelTotalFee) && excelTotalFee > 0 && (matchedStudent.totalFee || 0) === 0) {
            try {
              await studentAPI.update(matchedStudent._id, { totalFee: excelTotalFee });
              matchedStudent.totalFee = excelTotalFee;
            } catch {
              // Ignore if user lacks student edit permission
            }
          }
        } else if (!isNaN(excelTotalFee) && excelTotalFee > 0) {
          // Only Total fee was entered with no individual fee breakdown -> treat as Total fee payment
          feeEntries = [{ feeType: 'Total fee', amount: excelTotalFee }];
        } else {
          // Fallback for legacy single Fee Type + Amount format
          const legacyAmount = Number(row['Amount'] || row['amount'] || 0);
          if (legacyAmount > 0) {
            feeEntries.push({
              feeType: String(row['Fee Type'] || row['feeType'] || 'Tuition Fee').trim(),
              amount: legacyAmount
            });
          }
        }

        if (feeEntries.length === 0) {
          failCount++;
          importErrors.push(`Row ${rowNum} (${matchedStudent.name} | Roll: ${matchedStudent.rollNumber}): Enter an amount > 0 in at least one fee column`);
          continue;
        }

        const todayStr = new Date().toISOString().split('T')[0];
        const dueDate = parseExcelDate(
          row['Next Due Date'] || row['Due Date'] || row['Due Date (YYYY-MM-DD)'] || row['dueDate'],
          todayStr
        );
        const paidDate = parseExcelDate(
          row['Payment Date'] || row['Paid Date'] || row['paidDate'],
          todayStr
        );

        const rawStatus = String(row['Status'] || row['status'] || 'paid').trim().toLowerCase();
        const feeStatus = (rawStatus === 'pending' || rawStatus === 'overdue') ? rawStatus : 'paid';
        const payMode = String(row['Payment Mode'] || row['Payment Method'] || row['paymentMethod'] || 'Cash').trim();
        const transactionId = String(row['Transaction ID'] || row['transactionId'] || '').trim();
        const checkNumber = String(row['Cheque/DD Number'] || row['checkNumber'] || '').trim();
        const bankName = String(row['Bank Name'] || row['bankName'] || '').trim();
        const desc = String(row['Remark'] || row['Description/Remark'] || row['Description'] || row['description'] || '').trim();

        const componentTotal = (
          (matchedStudent.tuitionFee || 0) +
          (matchedStudent.hostelFee || 0) +
          (matchedStudent.securityFee || 0) +
          (matchedStudent.acCharge || 0) +
          (matchedStudent.miscellaneousFee || 0)
        );
        const studentTotalLimit = componentTotal > 0 ? componentTotal : (matchedStudent.totalFee || 0);
        if (studentTotalLimit > 0 && !isNaN(excelTotalFee) && excelTotalFee > studentTotalLimit) {
          failCount++;
          importErrors.push(
            `Row ${rowNum} (${matchedStudent.name} | Roll: ${matchedStudent.rollNumber} | Total fee): Entered ₹${excelTotalFee.toLocaleString('en-IN')} exceeds fixed total fee ₹${studentTotalLimit.toLocaleString('en-IN')}`
          );
          continue;
        }

        const feeLimitMap = {
          'Total fee': studentTotalLimit,
          'Tuition Fee': componentTotal > 0 ? (matchedStudent.tuitionFee || 0) : studentTotalLimit,
          'Hostel Fee': componentTotal > 0 ? (matchedStudent.hostelFee || 0) : studentTotalLimit,
          'Security Fee': componentTotal > 0 ? (matchedStudent.securityFee || 0) : studentTotalLimit,
          'AC Charge': componentTotal > 0 ? (matchedStudent.acCharge || 0) : studentTotalLimit,
          'Miscellaneous Fee': componentTotal > 0 ? (matchedStudent.miscellaneousFee || 0) : studentTotalLimit
        };

        for (const entry of feeEntries) {
          if (entry.feeType !== 'Fine') {
            const fixedLimit = feeLimitMap[entry.feeType];
            const shouldCheckLimit = componentTotal > 0 || studentTotalLimit > 0;
            if (shouldCheckLimit && fixedLimit !== undefined && entry.amount > fixedLimit) {
              failCount++;
              importErrors.push(
                `Row ${rowNum} (${matchedStudent.name} | Roll: ${matchedStudent.rollNumber} | ${entry.feeType}): Entered ₹${entry.amount.toLocaleString('en-IN')} exceeds fixed limit ₹${fixedLimit.toLocaleString('en-IN')}`
              );
              continue;
            }
          }

          const sid = String(matchedStudent._id);
          const fTypeKey = String(entry.feeType).toLowerCase();
          const alreadyPaid = (paidByStudentAndType[sid] && paidByStudentAndType[sid][fTypeKey]) || 0;
          const diff = entry.amount - alreadyPaid;

          if (diff <= 0) {
            skippedDuplicateCount++;
            continue;
          }

          const amount = diff;
          const paidAmt = feeStatus === 'paid' ? amount : Number(row['Paid Amount'] || row['paidAmount'] || 0);

          try {
            const res = await feeAPI.create({
              studentId: matchedStudent._id,
              feeType: entry.feeType,
              amount,
              paidAmount: feeStatus === 'paid' ? paidAmt : 0,
              dueDate,
              paidDate: feeStatus === 'paid' ? paidDate : undefined,
              paymentMethod: payMode !== 'N/A' ? payMode : 'Cash',
              transactionId: transactionId || undefined,
              checkNumber: checkNumber || undefined,
              bankName: bankName || undefined,
              status: feeStatus,
              description: desc
            });
            let createdId = res?.data?.data?._id || res?.data?._id || res?._id || res?.id;
            if (feeStatus === 'paid') {
              if (!createdId) {
                const allRes = await feeAPI.getAll();
                const list = allRes?.data?.data || allRes?.data || [];
                const latest = list.find(
                  (f) => String(f.studentId?._id || f.studentId) === String(matchedStudent._id) && f.status !== 'paid'
                );
                createdId = latest?._id;
              }
              if (createdId) {
                await feeAPI.payFee(createdId, {
                  paymentMethod: payMode !== 'N/A' ? payMode : 'Cash',
                  paidAmount: paidAmt,
                  paidDate,
                  transactionId: transactionId || undefined,
                  checkNumber: checkNumber || undefined,
                  bankName: bankName || undefined
                });
              }
              if (!paidByStudentAndType[sid]) paidByStudentAndType[sid] = {};
              paidByStudentAndType[sid][fTypeKey] = alreadyPaid + paidAmt;
            }
            successCount++;
          } catch (err) {
            failCount++;
            const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to save fee';
            importErrors.push(`Row ${rowNum} (${matchedStudent.name} | Roll: ${matchedStudent.rollNumber} | ${entry.feeType}): ${msg}`);
          }
        }
      }

      await fetchFees();
      if (successCount > 0) {
        toast.success(`Imported ${successCount} new payment(s)${skippedDuplicateCount ? `, ${skippedDuplicateCount} unchanged skipped` : ''}${failCount ? `, ${failCount} failed` : ''}!`);
      } else if (skippedDuplicateCount > 0 && failCount === 0) {
        toast.success(`All ${skippedDuplicateCount} fee entry(s) already up to date (no duplicates added).`);
      } else {
        toast.error(`No records imported (${failCount} failed).`);
      }

      if (importErrors.length > 0) {
        Swal.fire({
          icon: successCount > 0 ? 'warning' : 'error',
          title: `Import Issues (${importErrors.length})`,
          html: `<div style="text-align:left;max-height:260px;overflow-y:auto;font-size:13px;">${importErrors
            .map(e => `<div style="margin-bottom:6px;padding:6px;background:#fef2f2;border-left:3px solid #ef4444;border-radius:4px;">${e}</div>`)
            .join('')}</div>`,
          confirmButtonText: 'OK'
        });
      }
    } catch (err) {
      console.error('Excel import error:', err);
      toast.error('Failed to read Excel file.');
    } finally {
      setImporting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'N/A';

      const day = date.getDate().toString().padStart(2, '0');
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const year = date.getFullYear();

      return `${day}/${month}/${year}`;
    } catch (error) {
      return 'N/A';
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return null;
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return null;
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      const time = date.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      return { date: `${day}/${month}/${year}`, time };
    } catch (error) {
      return null;
    }
  };

  const getLatestPaymentDate = (feesList) => {
    if (!Array.isArray(feesList) || feesList.length === 0) return null;
    const paidFees = feesList.filter(f => f.status === 'paid' || f.status === 'Paid' || f.status === 'PAID');
    const sourceList = paidFees.length > 0 ? paidFees : [];
    const timestamps = sourceList
      .map(f => new Date(f.paidDate || f.updatedAt || f.createdAt).getTime())
      .filter(t => !isNaN(t) && t > 0);
    if (timestamps.length === 0) return null;
    return new Date(Math.max(...timestamps));
  };


  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    try {
      setLoading(true);
      // console.log('Fetching fees and students...');

      const [feesResponse, studentsResponse] = await Promise.all([
        feeAPI.getAll(),
        studentAPI.getFeeOptions()
      ]);

      // console.log('Fees response:', feesResponse.data);
      // console.log('Students response:', studentsResponse.data);

      const feesData = feesResponse.data.data || feesResponse.data || [];
      const studentsData = studentsResponse.data.data || studentsResponse.data || [];

      // console.log('Processed fees data:', feesData);
      // console.log('Processed students data:', studentsData);

      setFees(Array.isArray(feesData) ? feesData : []);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setError('');

      if (feesData.length === 0) {
        // console.log('No fees found in response');
      }

    } catch (err) {
      // console.error('Error fetching fees:', err);
      // console.error('Error response:', err.response);
      // console.error('Error status:', err.response?.status);
      // console.error('Error message:', err.response?.data?.message);

      // Set empty arrays but don't show error to user
      setFees([]);
      setStudents([]);
      setError('');
    } finally {
      setLoading(false);
    }
  };

  // Build student-level summaries across all students and their fee records
  const allStudentSummaries = React.useMemo(() => {
    const feesByStudent = {};
    if (Array.isArray(fees)) {
      fees.forEach(fee => {
        const sid = String(fee?.studentId?._id || fee?.studentId || '');
        if (!sid) return;
        if (!feesByStudent[sid]) feesByStudent[sid] = [];
        feesByStudent[sid].push(fee);
      });
    }

    const summaries = [];
    const seenIds = new Set();

    if (Array.isArray(students)) {
      students.forEach(student => {
        if (!student || !student._id) return;
        const sid = String(student._id);
        seenIds.add(sid);

        const studentFees = feesByStudent[sid] || [];
        if (studentFees.length === 0) return;
        const componentTotal = (
          (student.tuitionFee || 0) +
          (student.hostelFee || 0) +
          (student.securityFee || 0) +
          (student.acCharge || 0) +
          (student.miscellaneousFee || 0)
        );
        const totalFee = componentTotal > 0 ? componentTotal : (student.totalFee || 0);
        const paidAmount = studentFees
          .filter(f => f.status === 'paid' || f.status === 'Paid' || f.status === 'PAID')
          .reduce((sum, f) => sum + Number(f.paidAmount || f.amount || 0), 0);
        const balanceAmount = Math.max(0, totalFee - paidAmount);
        const hasOverdue = studentFees.some(f => f.status === 'overdue' || f.status === 'Overdue' || f.status === 'OVERDUE');

        const studentStatus = balanceAmount <= 0
          ? 'paid'
          : paidAmount > 0
            ? 'partial'
            : hasOverdue
              ? 'overdue'
              : 'pending';

        summaries.push({
          student,
          fees: studentFees,
          totalAmount: totalFee,
          paidAmount,
          balanceAmount,
          studentStatus
        });
      });
    }

    return summaries;
  }, [students, fees]);

  const statusCounts = React.useMemo(() => ({
    all: allStudentSummaries.length,
    paid: allStudentSummaries.filter(s => s.studentStatus === 'paid').length,
    partial: allStudentSummaries.filter(s => s.studentStatus === 'partial').length,
    pending: allStudentSummaries.filter(s => s.studentStatus === 'pending').length,
    overdue: allStudentSummaries.filter(s => s.studentStatus === 'overdue').length
  }), [allStudentSummaries]);

  const availableYears = React.useMemo(() => {
    const years = new Set([new Date().getFullYear()]);
    fees.forEach(f => {
      const d = new Date(f.paidDate || f.dueDate || f.createdAt);
      if (!isNaN(d.getTime())) years.add(d.getFullYear());
    });
    students.forEach(s => {
      const d = new Date(s.admissionDate || s.createdAt);
      if (!isNaN(d.getTime())) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [fees, students]);

  const matchesDateFilterForStudent = (item) => {
    if (!filterYear && !filterMonth && !filterDate) return true;
    const candidateDates = [];
    if (Array.isArray(item.fees) && item.fees.length > 0) {
      item.fees.forEach(f => {
        const d = f.paidDate || f.dueDate || f.createdAt;
        if (d) candidateDates.push(d);
      });
    } else if (item.student) {
      const d = item.student.admissionDate || item.student.createdAt;
      if (d) candidateDates.push(d);
    }

    return candidateDates.some(raw => {
      const d = new Date(raw);
      if (isNaN(d.getTime())) return false;
      if (filterYear && d.getFullYear() !== Number(filterYear)) return false;
      if (filterMonth && (d.getMonth() + 1) !== Number(filterMonth)) return false;
      if (filterDate) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        if (`${yyyy}-${mm}-${dd}` !== filterDate) return false;
      }
      return true;
    });
  };

  const uniqueStudents = allStudentSummaries.filter(item => {
    const matchesStatus = filterStatus === 'all' || item.studentStatus === filterStatus;
    if (!matchesStatus) return false;
    if (!matchesDateFilterForStudent(item)) return false;

    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (item.student?.name || '').toLowerCase().includes(q) ||
      (item.student?.rollNumber || '').toLowerCase().includes(q) ||
      item.fees.some(f => (f?.feeType || '').toLowerCase().includes(q));
  });

  const filteredFees = Array.isArray(fees) ? fees.filter(fee => {
    const sid = String(fee?.studentId?._id || fee?.studentId || '');
    const summary = allStudentSummaries.find(s => String(s.student._id) === sid);
    const matchesStatus = filterStatus === 'all' || (summary && summary.studentStatus === filterStatus);
    if (!matchesStatus) return false;

    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (fee?.studentId?.name || summary?.student?.name || '').toLowerCase().includes(q) ||
      (fee?.feeType || '').toLowerCase().includes(q);
  }) : [];

  const handleShowAllRecords = () => {
    setSelectedFeeDetails(fees);
    setShowDetailsModal(true);
  };

  const handleViewDetails = (studentData) => {
    navigate(`/students/details/${studentData.student._id}`, { state: { student: studentData.student, fees: studentData.fees } });
  };



  const handleExcelDownload = (fee) => {
    const student = students.find(s => s._id === fee.studentId?._id);
    const totalFee = student ? (
      (student.tuitionFee || 0) +
      (student.hostelFee || 0) +
      (student.securityFee || 0) +
      (student.acCharge || 0) +
      (student.miscellaneousFee || 0)
    ) : 0;

    const excelData = [{
      'Student Name': fee.studentId?.name || 'Unknown',
      'Roll Number': fee.studentId?.rollNumber || 'N/A',
      'Total Fee': totalFee,
      'Fee Type': fee.feeType || 'N/A',
      'Description': fee.description || 'No description',
      'Amount': fee.amount || 0,
      'Paid Amount': fee.paidAmount || 0,
      'Status': fee.status || 'Pending',
      'Due Date': fee.dueDate ? new Date(fee.dueDate).toLocaleDateString('en-IN') : 'N/A',
      'Paid Date': fee.paidDate ? new Date(fee.paidDate).toLocaleDateString('en-IN') : 'N/A',
      'Payment Method': fee.paymentMethod || 'N/A'
    }];

    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fee Details');

    const fileName = `Fee_${fee.studentId?.name || 'Unknown'}_${fee.feeType || 'Fee'}_${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.xlsx`;
    XLSX.writeFile(wb, fileName);

    toast.success('Excel file downloaded successfully!');
  };

  // const handleMarkAsPaid = async (feeId, studentName, amount) => {
  //   const result = await Swal.fire({
  //     title: 'Mark as Paid?',
  //     html: `Mark fee for <strong>${studentName}</strong> as paid?<br><small>Amount: ₹${amount?.toLocaleString()}</small>`,
  //     icon: 'question',
  //     showCancelButton: true,
  //     confirmButtonColor: '#10b981',
  //     cancelButtonColor: '#6b7280',
  //     confirmButtonText: 'Yes, Mark Paid',
  //     cancelButtonText: 'Cancel'
  //   });

  //   if (result.isConfirmed) {
  //     const loadingToast = toast.loading('Processing payment...');
  //     try {
  //       const response = await feeAPI.payFee(feeId);

  //       // Update the local state immediately for better UX
  //       setFees(prevFees => 
  //         prevFees.map(fee => 
  //           fee._id === feeId 
  //             ? { ...fee, status: 'paid', paidDate: new Date(), paidAmount: fee.amount }
  //             : fee
  //         )
  //       );

  //       toast.dismiss(loadingToast);
  //       toast.success('Fee marked as paid successfully!');

  //       // Refresh data from server to ensure consistency
  //       setTimeout(() => {
  //         fetchFees();
  //       }, 500);

  //     } catch (err) {
  //       toast.dismiss(loadingToast);
  //       toast.error('Error marking fee as paid: ' + (err.response?.data?.message || err.message));
  //       console.error('Error marking fee as paid:', err);
  //     }
  //   }
  // };

  // const handleSendReminder = async (fee) => {
  //   const studentName = fee.studentId?.name || 'Unknown Student';
  //   const studentEmail = fee.studentId?.email;
  //   const studentPhone = fee.studentId?.phone;

  //   if (!studentEmail && !studentPhone) {
  //     toast.error('No email or phone number available for this student');
  //     return;
  //   }

  //   const { value: reminderType } = await Swal.fire({
  //     title: 'Send Payment Reminder',
  //     html: `Send reminder to <strong>${studentName}</strong>?<br><small>Amount: ₹${fee.amount?.toLocaleString()}</small>`,
  //     icon: 'question',
  //     input: 'select',
  //     inputOptions: {
  //       'email': `Email ${studentEmail ? '(' + studentEmail + ')' : '(Not available)'}`,
  //       'sms': `SMS ${studentPhone ? '(' + studentPhone + ')' : '(Not available)'}`,
  //       'both': 'Both Email & SMS'
  //     },
  //     inputValue: 'both',
  //     showCancelButton: true,
  //     confirmButtonColor: '#f97316',
  //     cancelButtonColor: '#6b7280',
  //     confirmButtonText: 'Send Reminder',
  //     cancelButtonText: 'Cancel',
  //     inputValidator: (value) => {
  //       if (!value) return 'Please select a reminder type';
  //       if (value === 'email' && !studentEmail) return 'Email not available';
  //       if (value === 'sms' && !studentPhone) return 'Phone number not available';
  //     }
  //   });

  //   if (reminderType) {
  //     const loadingToast = toast.loading('Sending reminder...');

  //     try {
  //       const reminderData = {
  //         studentName,
  //         amount: fee.amount || 0,
  //         dueDate: fee.dueDate,
  //         feeType: fee.feeType || 'Fee Payment',
  //         message: fee.status === 'overdue' ? 'Your fee payment is overdue. Please pay immediately to avoid penalties.' : 'Please pay your fee at the earliest.'
  //       };

  //       let success = false;

  //       if (reminderType === 'email' || reminderType === 'both') {
  //         if (studentEmail) {
  //           await notificationAPI.sendEmail({
  //             to: studentEmail,
  //             ...reminderData
  //           });
  //           success = true;
  //         }
  //       }

  //       if (reminderType === 'sms' || reminderType === 'both') {
  //         if (studentPhone) {
  //           await notificationAPI.sendSMS({
  //             phone: studentPhone,
  //             ...reminderData
  //           });
  //           success = true;
  //         }
  //       }

  //       toast.dismiss(loadingToast);

  //       if (success) {
  //         toast.success(`Reminder sent to ${studentName} via ${reminderType}!`);
  //       } else {
  //         toast.error('Failed to send reminder');
  //       }

  //     } catch (error) {
  //       toast.dismiss(loadingToast);
  //       toast.error('Error sending reminder: ' + error.message);
  //       console.error('Reminder error:', error);
  //     }
  //   }
  // };

  if (loading) return <Loader />;

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">{error}</div>
          <button
            onClick={fetchFees}
            className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-6">
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full sm:w-auto">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-gray-600 mt-1 text-sm sm:text-base">Manage all student fees and payments</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={async () => {
              const loadingToast = toast.loading('Fetching latest fee data...');
              try {
                const [feesRes, studentsRes] = await Promise.all([
                  feeAPI.getAll(),
                  studentAPI.getFeeOptions()
                ]);
                const freshFees = Array.isArray(feesRes.data.data || feesRes.data) ? (feesRes.data.data || feesRes.data) : [];
                const freshStudents = Array.isArray(studentsRes.data.data || studentsRes.data) ? (studentsRes.data.data || studentsRes.data) : [];
                setFees(freshFees);
                setStudents(freshStudents);

                const feesByStudent = {};
                freshFees.forEach(f => {
                  const sid = String(f.studentId?._id || f.studentId || '');
                  if (!sid) return;
                  if (!feesByStudent[sid]) feesByStudent[sid] = [];
                  feesByStudent[sid].push(f);
                });

                const excelData = [];
                const paymentRecordsData = [];
                freshStudents.forEach(student => {
                  const sid = String(student._id);
                  const studentFees = feesByStudent[sid] || [];
                  if (studentFees.length === 0) return;

                  const componentTotal = (
                    (student.tuitionFee || 0) +
                    (student.hostelFee || 0) +
                    (student.securityFee || 0) +
                    (student.acCharge || 0) +
                    (student.miscellaneousFee || 0)
                  );
                  const totalFee = componentTotal > 0 ? componentTotal : (student.totalFee || 0);

                  const paidByType = {
                    'Tuition Fee': 0,
                    'Hostel Fee': 0,
                    'Security Fee': 0,
                    'AC Charge': 0,
                    'Miscellaneous Fee': 0,
                    'Fine': 0
                  };

                  let totalPaid = 0;
                  let hasOverdue = false;

                  studentFees.forEach(f => {
                    const isPaid = f.status === 'paid' || f.status === 'Paid' || f.status === 'PAID';
                    if (f.status === 'overdue' || f.status === 'Overdue' || f.status === 'OVERDUE') {
                      hasOverdue = true;
                    }
                    if (isPaid) {
                      const amt = Number(f.paidAmount || f.amount || 0);
                      totalPaid += amt;
                      if (Object.prototype.hasOwnProperty.call(paidByType, f.feeType)) {
                        paidByType[f.feeType] += amt;
                      }
                    }
                  });

                  const balanceAmount = Math.max(0, totalFee - totalPaid);
                  const studentStatus = balanceAmount <= 0
                    ? 'paid'
                    : totalPaid > 0
                      ? 'partial'
                      : hasOverdue
                        ? 'overdue'
                        : 'pending';

                  if (filterStatus !== 'all' && studentStatus !== filterStatus) return;

                  if (!matchesDateFilterForStudent({ student, fees: studentFees })) return;

                  if (searchTerm.trim()) {
                    const q = searchTerm.toLowerCase();
                    const matchesSearch = (student.name || '').toLowerCase().includes(q) ||
                      (student.rollNumber || '').toLowerCase().includes(q) ||
                      studentFees.some(f => (f?.feeType || '').toLowerCase().includes(q));
                    if (!matchesSearch) return;
                  }

                  const deptName = typeof student.department === 'object'
                    ? (student.department?.name || 'N/A')
                    : (student.department || 'N/A');

                  const realStatus = balanceAmount <= 0
                    ? 'Fully Paid'
                    : totalPaid > 0
                      ? 'Partial'
                      : hasOverdue
                        ? 'Overdue'
                        : 'Pending';

                  // Export every individual payment record as its own row in Sheet 1 (All Fees Data)
                  studentFees
                    .slice()
                    .sort((a, b) => new Date(a.paidDate || a.createdAt) - new Date(b.paidDate || b.createdAt))
                    .forEach((f, idx) => {
                      const fDT = formatDateTime(f.paidDate || f.updatedAt || f.createdAt);
                      const fAmount = Number(f.paidAmount || f.amount || 0);
                      const fType = f.feeType || '';

                      excelData.push({
                        'Roll Number': student.rollNumber || 'N/A',
                        'Student Name': student.name || 'Unknown',
                        'Department': deptName,
                        'Phone': student.phone || 'N/A',
                        'Payment #': idx + 1,
                        'Total fee': totalFee,
                        'Tuition Fee': fType === 'Tuition Fee' ? fAmount : 0,
                        'Hostel Fee': fType === 'Hostel Fee' ? fAmount : 0,
                        'Security Fee': fType === 'Security Fee' ? fAmount : 0,
                        'AC Charge': fType === 'AC Charge' ? fAmount : 0,
                        'Miscellaneous Fee': fType === 'Miscellaneous Fee' ? fAmount : 0,
                        'Fine': fType === 'Fine' ? fAmount : 0,
                        'Paid Amount': fAmount,
                        'Total Paid': totalPaid,
                        'balance Amount': balanceAmount,
                        'Status': realStatus,
                        'Payment Mode': f.paymentMethod || 'N/A',
                        'Next Due Date': formatDate(f.dueDate),
                        'Payment Date': fDT ? `${fDT.date} ${fDT.time}` : 'N/A',
                        'Transaction ID': f.transactionId || '',
                        'Cheque/DD Number': f.checkNumber || '',
                        'Bank Name': f.bankName || '',
                        'Receipt No': f.receiptNumber || '',
                        'Remark': f.description || ''
                      });
                    });
                });

                if (excelData.length === 0) {
                  toast.dismiss(loadingToast);
                  toast.error('No data to download');
                  return;
                }

                const ws = XLSX.utils.json_to_sheet(excelData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'All Fees Data');

                const fileName = `All_Fees_Data_${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.xlsx`;
                XLSX.writeFile(wb, fileName);

                toast.dismiss(loadingToast);
                toast.success('Excel file downloaded successfully!');
              } catch (err) {
                toast.dismiss(loadingToast);
                toast.error('Failed to export Excel');
              }
            }}
            className="bg-green-500 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-green-600 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base"
          >
            <HiDocumentText className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Download Excel</span>
          </button>
          <button
            onClick={handleDownloadTemplate}
            className="bg-teal-500 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-teal-600 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base"
          >
            <HiDownload className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Template</span>
          </button>
          <label className="bg-indigo-500 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-indigo-600 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base cursor-pointer">
            <HiUpload className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>{importing ? 'Importing...' : 'Import Excel'}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportExcel}
              disabled={importing}
              className="hidden"
            />
          </label>
          <button
            onClick={() => {
              fetchFees();
              toast.success('Data refreshed!');
            }}
            className="bg-gray-500 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base"
            disabled={loading}
          >
            <HiRefresh className={`w-4 h-4 sm:w-5 sm:h-5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            onClick={() => navigate('/fees/add')}
            className="bg-blue-500 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base"
          >
            <HiPlus className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Add Fee</span>
          </button>
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 sm:p-6 rounded-2xl border border-blue-200">
          <div className="flex items-center justify-between">
            {/* <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-blue-600">Total Fees</p>
              <p className="text-lg sm:text-2xl font-bold text-blue-900 truncate">₹{fees.reduce((sum, fee) => sum + (fee.amount || 0), 0).toLocaleString()}</p>
            </div> */}

            <div className="ml-3 sm:ml-4 min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-semibold text-blue-600">Total Fee Amount</p>
              <p className="text-lg sm:text-xl lg:text-2xl font-bold text-blue-900 truncate">₹{students.reduce((sum, student) => {
                const componentTotal = (
                  (student.tuitionFee || 0) +
                  (student.hostelFee || 0) +
                  (student.securityFee || 0) +
                  (student.acCharge || 0) +
                  (student.miscellaneousFee || 0)
                );
                return sum + (componentTotal > 0 ? componentTotal : (student.totalFee || 0));
              }, 0).toLocaleString()}</p>
            </div>
            <div className="bg-blue-500 text-white p-2 sm:p-3 rounded-xl flex-shrink-0">
              <FaRupeeSign className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 sm:p-6 rounded-2xl border border-green-200">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-green-600">Collected</p>
              <p className="text-lg sm:text-2xl font-bold text-green-900 truncate">₹{fees.filter(fee => fee.status === 'paid').reduce((sum, fee) => sum + (fee.paidAmount || fee.amount || 0), 0).toLocaleString()}</p>
            </div>
            <div className="bg-green-500 text-white p-2 sm:p-3 rounded-xl flex-shrink-0">
              <MdCheckCircle className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 p-4 sm:p-6 rounded-2xl border border-red-200">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-red-600">Balance Amount</p>
              <p className="text-lg sm:text-2xl font-bold text-red-900 truncate">₹{(() => {
                const totalAmount = students.reduce((sum, student) => {
                  const componentTotal = (
                    (student.tuitionFee || 0) +
                    (student.hostelFee || 0) +
                    (student.securityFee || 0) +
                    (student.acCharge || 0) +
                    (student.miscellaneousFee || 0)
                  );
                  return sum + (componentTotal > 0 ? componentTotal : (student.totalFee || 0));
                }, 0);
                const collectedAmount = fees.filter(fee => fee.status === 'paid').reduce((sum, fee) => sum + (fee.paidAmount || fee.amount || 0), 0);
                return Math.max(0, totalAmount - collectedAmount);
              })().toLocaleString()}</p>
            </div>
            <div className="bg-red-500 text-white p-2 sm:p-3 rounded-xl flex-shrink-0">
              <MdError className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 sm:p-6 rounded-2xl border border-purple-200 cursor-pointer hover:shadow-lg transition-shadow" onClick={handleShowAllRecords}>
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-purple-600">Total Records</p>
              <p className="text-lg sm:text-2xl font-bold text-purple-900">{fees.length}</p>
            </div>
            <div className="bg-purple-500 text-white p-2 sm:p-3 rounded-xl flex-shrink-0">
              <HiDocumentText className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Filters */}
      <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-3 sm:p-4">
        <div className="flex flex-wrap gap-2">

          {/* all fee filter */}

          <button
            onClick={() => { setFilterStatus('all'); setCurrentPage(1); }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${filterStatus === 'all' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            All ({statusCounts.all})
          </button>

          <button
            onClick={() => { setFilterStatus('paid'); setCurrentPage(1); }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${filterStatus === 'paid' ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            Paid ({statusCounts.paid})
          </button>

          <button
            onClick={() => { setFilterStatus('partial'); setCurrentPage(1); }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${filterStatus === 'partial' ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            Partial ({statusCounts.partial})
          </button>

          <button
            onClick={() => { setFilterStatus('pending'); setCurrentPage(1); }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${filterStatus === 'pending' ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            Pending ({statusCounts.pending})
          </button>

          <button
            onClick={() => { setFilterStatus('overdue'); setCurrentPage(1); }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${filterStatus === 'overdue' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            Overdue ({statusCounts.overdue})
          </button>
        </div>
      </div>

      {/* Search & Date Filters */}
      <div className="w-full bg-white rounded-xl shadow-sm p-3 sm:p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <input
              type="text"
              placeholder="Search by student name or fee type..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 sm:px-4 py-2 sm:py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={filterYear}
              onChange={(e) => { setFilterYear(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 sm:py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
            >
              <option value="">All Years</option>
              {availableYears.map(yr => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={filterMonth}
              onChange={(e) => { setFilterMonth(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 sm:py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
            >
              <option value="">All Months</option>
              <option value="1">January</option>
              <option value="2">February</option>
              <option value="3">March</option>
              <option value="4">April</option>
              <option value="5">May</option>
              <option value="6">June</option>
              <option value="7">July</option>
              <option value="8">August</option>
              <option value="9">September</option>
              <option value="10">October</option>
              <option value="11">November</option>
              <option value="12">December</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => { setFilterDate(e.target.value); setCurrentPage(1); }}
              onClick={(e) => e.target.showPicker && e.target.showPicker()}
              className="w-full px-3 py-2 sm:py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          {(filterYear || filterMonth || filterDate) && (
            <div className="md:col-span-1">
              <button
                type="button"
                onClick={() => {
                  setFilterYear('');
                  setFilterMonth('');
                  setFilterDate('');
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 sm:py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Fees Table */}
      <div className="w-full bg-white rounded-xl shadow-sm overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sr. No.</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fee Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Fee</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">due Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Date & Time</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {uniqueStudents
                .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                .map((studentData, idx) => {
                  // Enhanced safety checks
                  if (!studentData || !studentData.student || !studentData.student._id) {
                    return null;
                  }

                  const student = students.find(s => s && s._id === studentData.student._id);
                  const componentTotal = student ? (
                    (student.tuitionFee || 0) +
                    (student.hostelFee || 0) +
                    (student.securityFee || 0) +
                    (student.acCharge || 0) +
                    (student.miscellaneousFee || 0)
                  ) : 0;
                  const totalFee = componentTotal > 0 ? componentTotal : (student?.totalFee || 0);

                  // Use actual paid amount from fee records
                  const actualPaidAmount = studentData.paidAmount || 0;
                  const actualbalanceAmount = Math.max(0, totalFee - actualPaidAmount);

                  return (
                    <tr key={studentData.student._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-700">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                              <span className="text-blue-600 font-medium text-sm">
                                {studentData.student?.name?.charAt(0) || 'U'}
                              </span>
                            </div>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {studentData.student?.name || 'Unknown Student'}
                            </div>

                            <div className="text-sm text-gray-500">
                              Roll: {studentData.student?.rollNumber || 'N/A'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">{studentData.fees.length} Fee Records</div>

                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-blue-900">₹{totalFee.toLocaleString()}</div>
                        {/* <div className="text-xs text-gray-500">{student?.department || 'N/A'}</div> */}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-green-600">Paid: ₹{actualPaidAmount.toLocaleString()}</div>
                        <div className="text-sm text-orange-600">Balance: ₹{actualbalanceAmount.toLocaleString()}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${actualbalanceAmount <= 0 ? 'bg-green-100 text-green-800' :
                          actualPaidAmount > 0 ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                          {actualbalanceAmount <= 0 ? 'Fully Paid' : actualPaidAmount > 0 ? 'Partial' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {(() => {
                          try {
                            if (studentData.fees && studentData.fees.length > 0) {
                              const validDates = studentData.fees
                                .map(f => f.dueDate ? new Date(f.dueDate).getTime() : 0)
                                .filter(time => !isNaN(time) && time > 0);
                              if (validDates.length > 0) {
                                return formatDate(new Date(Math.max(...validDates)));
                              }
                            }
                            return 'N/A';
                          } catch (error) {
                            return 'N/A';
                          }
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {(() => {
                          const latestPay = getLatestPaymentDate(studentData.fees);
                          const formatted = formatDateTime(latestPay);
                          if (!formatted) return <span className="text-gray-400">N/A</span>;
                          return (
                            <div>
                              <div className="font-medium text-gray-800">{formatted.date}</div>
                              <div className="text-xs text-gray-500">{formatted.time}</div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleViewDetails(studentData)}
                            className="text-blue-600 hover:text-blue-900"
                            title="View Student Details"
                          >
                            <HiEye className="w-5 h-5" />
                          </button>

                        </div>
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden p-3 sm:p-4">
          <div className="space-y-3 sm:space-y-4">
            {uniqueStudents
              .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
              .map((studentData) => {
                // Enhanced safety checks
                if (!studentData || !studentData.student || !studentData.student._id) {
                  return null;
                }

                const student = students.find(s => s && s._id === studentData.student._id);
                const componentTotal = student ? (
                  (student.tuitionFee || 0) +
                  (student.hostelFee || 0) +
                  (student.securityFee || 0) +
                  (student.acCharge || 0) +
                  (student.miscellaneousFee || 0)
                ) : 0;
                const totalFee = componentTotal > 0 ? componentTotal : (student?.totalFee || 0);

                // Use actual paid amount from fee records
                const actualPaidAmount = studentData.paidAmount || 0;
                const actualbalanceAmount = Math.max(0, totalFee - actualPaidAmount);

                return (
                  <div key={studentData.student._id} className="bg-white border border-gray-200 rounded-xl p-3 sm:p-4 shadow-sm w-full">
                    {/* Student Header */}
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-600 font-medium text-xs sm:text-sm">
                            {studentData.student?.name?.charAt(0) || 'U'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                            {studentData.student?.name || 'Unknown Student'}
                          </div>
                          <div className="text-xs text-gray-500 truncate">
                            Roll: {studentData.student?.rollNumber || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <span className={`inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 text-xs font-semibold rounded-full flex-shrink-0 ${actualbalanceAmount <= 0 ? 'bg-green-100 text-green-800' :
                        actualPaidAmount > 0 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                        {actualbalanceAmount <= 0 ? 'Fully Paid' : actualPaidAmount > 0 ? 'Partial' : 'Pending'}
                      </span>
                    </div>

                    {/* Fee Details */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 mb-2 sm:mb-3 text-xs">
                      <div>
                        <span className="text-gray-500">Records:</span>
                        <div className="font-medium text-gray-700">{studentData.fees.length}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Total:</span>
                        <div className="font-medium text-blue-700">₹{totalFee.toLocaleString()}</div>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-gray-500">Amount:</span>
                        <div className="font-medium text-gray-700">₹{studentData.totalAmount.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Paid:</span>
                        <div className="font-medium text-green-600">₹{actualPaidAmount.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">balance:</span>
                        <div className="font-medium text-orange-600">₹{actualbalanceAmount.toLocaleString()}</div>
                      </div>
                    </div>

                    {/* Fee Types */}
                    <div className="mb-2 sm:mb-3 p-2 bg-gray-50 rounded-lg">
                      <span className="text-xs text-gray-500">Fee Types:</span>
                      <div className="text-xs text-gray-700 max-h-12 overflow-y-auto">
                        {studentData.fees.map((f, index) => (
                          <div key={index} className="truncate">{f.feeType}</div>
                        ))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleViewDetails(studentData)}
                        className="flex-1 flex items-center justify-center px-2 py-1.5 sm:py-2 text-xs text-blue-600 bg-blue-100 rounded-lg hover:bg-blue-200 transition-all duration-200 min-h-[32px] sm:min-h-[36px]"
                      >
                        <HiEye className="w-3 h-3 mr-1 flex-shrink-0" />
                        <span className="truncate">View Details</span>
                      </button>
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
        <Pagination
          currentPage={currentPage}
          totalItems={uniqueStudents.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}
        />
      </div>

      {filteredFees.length === 0 && !loading && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-lg">
            {fees.length === 0 ? 'No fees have been added yet' : 'No fees found matching your criteria'}
          </div>
          {fees.length === 0 && (
            <button
              onClick={() => navigate('/fees/add')}
              className="mt-4 bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 transition-colors"
            >
              Add First Fee
            </button>
          )}
        </div>
      )}

      {/* Fee Details Modal */}
      {showDetailsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" style={{ zIndex: 9999 }}>
          <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-bold text-gray-900">All Fee Records ({selectedFeeDetails.length})</h2>
              <button
                onClick={() => setShowDetailsModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                ×
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[70vh]">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fee Type</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paid</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">balance Date</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {selectedFeeDetails.map((fee, index) => (
                      <tr key={fee._id || index} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-gray-900">
                            {fee.studentId?.name || 'Unknown'}
                          </div>
                          <div className="text-xs text-gray-500">
                            Roll: {fee.studentId?.rollNumber || 'N/A'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">{fee.feeType || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">₹{(fee.amount || 0).toLocaleString()}</td>
                        <td className="px-4 py-3 text-sm text-green-600">₹{(fee.paidAmount || 0).toLocaleString()}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${fee.status === 'paid' ? 'bg-green-100 text-green-800' :
                            fee.status === 'partial' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                            {fee.status || 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">{formatDate(fee.dueDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  );
};

export default ShowFees;

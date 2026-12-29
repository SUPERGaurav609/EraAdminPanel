import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { studentAPI, feeAPI, notificationAPI } from '../../utils/api';
import { PrintStudentDetailsButton, PrintPageButton } from '../../components/PrintButton';
import FeeReceipt from '../../components/FeeReceipt';
import { createRoot } from 'react-dom/client';
import logo from '../../assets/logo.png'
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import Loader from '../../components/Loader';
import { HiArrowLeft, HiUser, HiPencil, HiChatAlt, HiPhone, HiDocumentText, HiLightningBolt } from 'react-icons/hi';
import { FaRupeeSign, FaLock } from 'react-icons/fa';
import { useRole } from '../../context/RoleContext';
import EmployeeFeeRequestModal from '../../components/EmployeeFeeRequestModal';

// Add print styles
const printStyles = `
  @media print {
    body * {
      visibility: hidden;
    }
    .print-area, .print-area * {
      visibility: visible;
    }
    .print-area {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
    }
    .no-print {
      display: none !important;
    }
    .print-header {
      text-align: center;
      margin-bottom: 20px;
      border-bottom: 2px solid #000;
      padding-bottom: 10px;
    }
    .print-content {
      font-size: 12px;
      line-height: 1.4;
    }
    .print-section {
      margin-bottom: 15px;
      page-break-inside: avoid;
    }
    .print-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    .print-table th,
    .print-table td {
      border: 1px solid #000;
      padding: 8px;
      text-align: left;
    }
    .print-table th {
      background-color: #f0f0f0;
      font-weight: bold;
    }
  }
`;

// Add styles to document head
if (!document.querySelector('#print-styles')) {
  const style = document.createElement('style');
  style.id = 'print-styles';
  style.textContent = printStyles;
  document.head.appendChild(style);
}

const StudentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useRole();
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [student, setStudent] = useState(null);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadStudentData();
  }, [id]);

  const loadStudentData = async () => {
    try {
      setLoading(true);
      // console.log('Loading student data for ID:', id);

      // Load student data with cache busting
      const studentRes = await studentAPI.getById(id);
      // console.log('Student API response:', studentRes.data);

      const studentData = studentRes.data.data || studentRes.data;
      // console.log('Student data:', studentData);

      // Calculate paid amount from fees
      let totalPaidAmount = 0;
      try {
        const feesRes = await feeAPI.getByStudentId(id);
        const feesData = feesRes.data.fees || feesRes.data.data || feesRes.data || [];
        // console.log('Fees data:', feesData);

        totalPaidAmount = feesData
          .filter(fee => fee.status === 'paid')
          .reduce((sum, fee) => sum + (fee.paidAmount || fee.amount || 0), 0);

        // console.log('Total paid amount calculated:', totalPaidAmount);
        setFees(Array.isArray(feesData) ? feesData : []);
      } catch (feeError) {
        // console.log('No fees found for student:', feeError);
        setFees([]);
      }

      // Ensure fee fields are properly set with calculated values
      const processedStudent = {
        ...studentData,
        tuitionFee: studentData.tuitionFee || 0,
        hostelFee: studentData.hostelFee || 0,
        securityFee: studentData.securityFee || 0,
        miscellaneousFee: studentData.miscellaneousFee || 0,
        acCharge: studentData.acCharge || 0,
        totalFee: studentData.totalFee || 0,
        paidAmount: totalPaidAmount,
        balanceAmount: Math.max(0, (studentData.totalFee || 0) - totalPaidAmount)
      };

      // console.log('Processed student data:', processedStudent);
      setStudent(processedStudent);

    } catch (error) {
      // console.error('Error loading student data:', error);
      setStudent(null);
      setFees([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSendSMS = async () => {
    if (!student?.phone) {
      toast.error('Student phone number not available');
      return;
    }

    setActionLoading(true);
    try {
      const balanceAmount = student.balanceAmount || 0;
      const message = `Dear ${student.name}, your fee payment is due. Please pay ₹${balanceAmount.toLocaleString()} at your earliest convenience. Thank you.`;

      await notificationAPI.sendSMS({
        phone: student.phone,
        message: message,
        studentName: student.name,
        amount: balanceAmount,
        email: student.email
      });
      toast.success('SMS sent successfully!');
    } catch (error) {
      // console.error('Error sending SMS:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Error sending SMS';
      toast.error(errorMessage);
    } finally {
      setActionLoading(false);
    }
  };

  const handleMakeCall = async () => {
    if (!student?.phone) {
      toast.error('Student phone number not available');
      return;
    }

    setActionLoading(true);
    try {
      await notificationAPI.makeCall({
        phone: student.phone,
        studentName: student.name
      });
      toast.success('Call initiated successfully!');
    } catch (error) {
      // console.error('Error making call:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Error making call';
      toast.error(errorMessage);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePayFee = async (feeId) => {
    setActionLoading(true);
    try {
      await feeAPI.payFee(feeId, { paymentMethod: 'cash' });
      toast.success('Fee payment recorded successfully!');
      loadStudentData(); // Reload data
    } catch (error) {
      // console.error('Error recording payment:', error);
      toast.error('Error recording payment');
    } finally {
      setActionLoading(false);
    }
  };

  // Number to words helper function for receipts
  const convertNumberToWords = (num) => {
    if (!num || isNaN(num)) return 'Zero Rupees Only';
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n) => {
      let str = '';
      if (n > 9999999) {
        str += inWords(Math.floor(n / 10000000)) + 'Crore ';
        n %= 10000000;
      }
      if (n > 99999) {
        str += inWords(Math.floor(n / 100000)) + 'Lakh ';
        n %= 100000;
      }
      if (n > 999) {
        str += inWords(Math.floor(n / 1000)) + 'Thousand ';
        n %= 1000;
      }
      if (n > 99) {
        str += inWords(Math.floor(n / 100)) + 'Hundred ';
        n %= 100;
      }
      if (n > 0) {
        if (str !== '') str += 'and ';
        if (n < 20) {
          str += a[n];
        } else {
          str += b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : ' ');
        }
      }
      return str;
    };

    const words = inWords(Math.floor(num)).trim();
    return words ? (words + ' Rupees Only') : 'Zero Rupees Only';
  };

  const standardFeeCategories = [
    'Tuition Fee',
    'Hostel Fee (Ac/Non Ac)',
    'Examination Fees',
    'Mess Charge',
    'Conveyance Charge',
    'Prospectus',
    'Identity Card',
    'Magazine',
    'Development Charge',
    'Internet Charge',
    'Library Charge',
    'Computer',
    'Medical & Health Charge',
    'Maintenance Charge',
    'Sports Charge',
    'Extra Curricular Activities',
    'Security Money',
    'Other Charges (if any)'
  ];

  const handlePrintPaymentReceipt = async (fee) => {
    // Get logged-in user / generator name
    let generatorName = 'Admin';
    try {
      const storedAdmin = localStorage.getItem('admin');
      if (storedAdmin) {
        const parsed = JSON.parse(storedAdmin);
        if (parsed.name && parsed.name.trim() && !parsed.name.includes('@')) {
          generatorName = parsed.name;
        } else if (parsed.email) {
          const userPrefix = parsed.email.split('@')[0];
          generatorName = userPrefix.charAt(0).toUpperCase() + userPrefix.slice(1);
        }
      }
    } catch (e) {
      generatorName = 'Admin';
    }

    const receiptNo = fee.receiptNumber || '2026-27/718';
    const dateStr = fee.paidDate ? new Date(fee.paidDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
    const amountPaid = fee.paidAmount || fee.amount || 0;
    const amountInWords = convertNumberToWords(amountPaid);

    // QR Code data: Contains complete verifiable receipt, generator and student details
    const qrData = [
      `ERA UNIVERSITY`,
      `Receipt No: ${receiptNo}`,
      `Date: ${dateStr} | F.Y.: 2025-26`,
      `Student: ${student?.name || 'N/A'} (Roll: ${student?.rollNumber || 'N/A'})`,
      `Course/Batch: ${student?.department?.name || student?.department || student?.class || 'BSc'}`,
      `Fee Type: ${fee.feeType || 'Tuition Fee'}`,
      `Paid Amount: INR ${amountPaid.toLocaleString('en-IN')}`,
      `Payment Mode: ${fee.paymentMethod || 'Cash'}`,
      `Txn/Chq No: ${fee.transactionId || fee.checkNumber || fee._id?.slice(-8) || 'N/A'}`,
      `Generated By: ${generatorName}`,
      `Status: VERIFIED & PAID`
    ].join('\n');

    let qrCodeDataUrl = '';
    try {
      qrCodeDataUrl = await QRCode.toDataURL(qrData, {
        width: 240,
        margin: 1,
        color: { dark: '#003366', light: '#ffffff' }
      });
    } catch (err) {
      console.error('Error generating QR code:', err);
    }

    const copies = [
      'STUDENT COPY',
      'ACCOUNTS SECTION COPY',
      'FILE COPY',
      'RECORD COPY'
    ];

    const renderSingleReceipt = (copyTitle) => `
      <div class="receipt-card">
        <!-- Watermark with Logo and Caution Notice -->
        <div class="watermark-container">
          ${logo ? `<img src="${logo}" class="watermark-logo" alt="" />` : ''}
        </div>

        <div class="content-wrapper">
          <!-- Header -->
          <div class="header-top">
            <img src="${logo}" alt="Logo" class="header-logo" onerror="this.style.display='none'" />
            <div class="header-center">
              <h1 class="college-title">ERA UNIVERSITY</h1>
              <p class="college-sub">IIM ROAD, GHAILLA, LUCKNOW - 226 013</p>
              <div class="copy-tag">(${copyTitle})</div>
            </div>
            <div class="header-qr">
              ${qrCodeDataUrl ? `<img src="${qrCodeDataUrl}" alt="QR Code" /><div class="qr-label">Scan to Verify</div>` : ''}
            </div>
          </div>

          <!-- Meta Row -->
          <div class="meta-grid">
            <div>Receipt No: <span class="receipt-no-badge">${receiptNo}</span></div>
            <div style="text-align: center;">F.Y. - 2026 - 27</div>
            <div style="text-align: right;">Date: <span class="dotted-fill" style="min-width: 75px; display: inline-block;">${dateStr}</span></div>
          </div>

          <!-- Student Info -->
          <div class="student-info-lines">
            <div class="info-line">
              <div style="flex: 2;">Name: <span class="dotted-fill">${student?.name || '____________________'}</span></div>
              <div style="flex: 1.2;">Dept/Course: <span class="dotted-fill">${student?.department?.name || student?.department || student?.class || 'BSc'}</span></div>
              <div style="flex: 0.8; text-align: right;">Year: <span class="dotted-fill">${(typeof student?.section === 'object' ? student?.section?.name : student?.section) || student?.year || '1st Year'}</span></div>
            </div>
            <div class="info-line">
              <div style="flex: 1.3;">Roll No: <span class="dotted-fill">${student?.rollNumber || '________'}</span></div>
              <div style="flex: 1.3;">Phone: <span class="dotted-fill">${student?.phone || '________'}</span></div>
              <div style="flex: 1.4; text-align: right;">Parent Name: <span class="dotted-fill">${student?.guardianName || student?.parentName || '________'}</span></div>
            </div>
          </div>

          <!-- Fee Structure 2-Column Table for Half-Page Fitting -->
          <table class="fee-table">
            <thead>
              <tr>
                <th style="width: 5%;">#</th>
                <th style="width: 32%;">Fee Particular</th>
                <th style="width: 13%;">Amount</th>
                <th style="width: 5%;">#</th>
                <th style="width: 32%;">Fee Particular</th>
                <th style="width: 13%;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: 9 }).map((_, rIdx) => {
      const i1 = rIdx;
      const i2 = rIdx + 9;
      const name1 = standardFeeCategories[i1];
      const name2 = standardFeeCategories[i2];

      const isMatch1 = (
        (fee.feeType && name1.toLowerCase().includes(fee.feeType.toLowerCase())) ||
        (fee.feeType && fee.feeType.toLowerCase().includes(name1.toLowerCase().split(' ')[0])) ||
        (i1 === 0 && (!fee.feeType || fee.feeType === 'Tuition Fee'))
      );
      const isMatch2 = (
        (fee.feeType && name2.toLowerCase().includes(fee.feeType.toLowerCase())) ||
        (fee.feeType && fee.feeType.toLowerCase().includes(name2.toLowerCase().split(' ')[0]))
      );

      const amt1 = isMatch1 ? amountPaid : null;
      const amt2 = isMatch2 ? amountPaid : null;

      return `
                  <tr>
                    <td class="sno">${i1 + 1}</td>
                    <td class="fee-name">${name1}</td>
                    <td class="amount">${amt1 ? '₹ ' + amt1.toLocaleString('en-IN') : ''}</td>
                    <td class="sno">${i2 + 1}</td>
                    <td class="fee-name">${name2}</td>
                    <td class="amount">${amt2 ? '₹ ' + amt2.toLocaleString('en-IN') : ''}</td>
                  </tr>
                `;
    }).join('')}
              <tr class="total-row">
                <td colspan="5" style="text-align: right; padding-right: 12px;">TOTAL AMOUNT PAID</td>
                <td class="amount" style="font-weight: 800; color: #003366;">₹ ${amountPaid.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Payment Footer -->
          <div class="payment-footer">
            <div class="footer-line">
              <div style="flex: 1.6;">Mode/Cheque/Txn: <span class="dotted-fill">${fee.transactionId || fee.checkNumber || fee.paymentMethod || 'Cash'}</span></div>
              <div style="flex: 1;">Date: <span class="dotted-fill">${dateStr}</span></div>
              <div style="flex: 1; text-align: right;">Amount: <span class="dotted-fill">₹ ${amountPaid.toLocaleString('en-IN')}</span></div>
            </div>
            <div class="footer-line">
              <div style="width: 100%;">(in words): <span class="dotted-fill" style="text-transform: capitalize;">${amountInWords}</span></div>
            </div>
            <div class="footer-line">
              <div style="flex: 1.5;">Drawn on: <span class="dotted-fill">${fee.bankName || '________________'}</span></div>
              <div style="flex: 1.5;">Branch: <span class="dotted-fill">________________</span></div>
            </div>

            <div class="footer-bottom-grid">
              <div class="note-txt">
                <div>* Caution/Security money refundable only against original receipt.</div>
                <div>* Computer generated verifiable fee receipt.</div>
              </div>
              <div class="signs-container">
                <div class="auth-sign-box">
                  <div style="font-size: 8px; color: #555;">Operator: <strong>${generatorName}</strong></div>
                  <div style="font-size: 9.5px; font-weight: 800; color: #003366;">User / Receiver</div>
                </div>
                <div class="auth-sign-box">
                  <div style="height: 11px;"></div>
                  <div style="font-size: 9.5px; font-weight: 800; color: #003366;">Finance controller </div>
                </div>
              </div>
            </div>

            <!-- Session & Caution Notice in Bottom Area -->
            <div class="bottom-caution-wrapper">
              <div class="bottom-session-text">2026 - 27</div>
              <div class="watermark-caution">
                <div class="wm-caution-en">CAUTION / SECURITY MONEY REFUNDABLE ONLY ON PRODUCTION OF ORIGINAL RECEIPT. NO PHOTOCOPY WILL BE ACCEPTED.</div>
                <div class="wm-caution-hi">कॉशन मनी / सिक्योरिटी मनी मूल रसीद प्रस्तुत करने पर ही वापस होगी। कोई फोटोकॉपी स्वीकार नहीं की जाएगी।</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const printHTML = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Fee Receipt - ${receiptNo}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 4mm 6mm;
            }
            * { box-sizing: border-box; }
            html, body {
              margin: 0;
              padding: 0;
              background-color: #ffffff;
              font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
              color: #003366;
            }
            .a4-page {
              width: 100%;
              height: 287mm;
              max-height: 287mm;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
              page-break-after: always;
              box-sizing: border-box;
              overflow: hidden;
            }
            .a4-page:last-child {
              page-break-after: avoid;
            }
            .receipt-card {
              height: 140.5mm;
              max-height: 140.5mm;
              border: 1.5px solid #003366;
              padding: 7px 10px;
              background: #ffffff;
              position: relative;
              overflow: hidden;
              box-sizing: border-box;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
            }
            /* Cut guide line between half pages */
            .cut-line {
              border-bottom: 1px dashed #999;
              text-align: center;
              position: relative;
              margin: 1mm 0;
              height: 0;
            }
            /* Watermark Container */
            .watermark-container {
              position: absolute;
              top: 45%;
              left: 50%;
              transform: translate(-50%, -50%);
              opacity: 0.12 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
              pointer-events: none;
              text-align: center;
              z-index: 0;
              width: 82%;
            }
            .watermark-logo {
              max-width: 150px;
              margin-bottom: 4px;
              filter: grayscale(100%);
            }
            .watermark-text {
              font-size: 28px;
              font-weight: 900;
              color: #003366;
              letter-spacing: 3px;
              margin-bottom: 5px;
            }
            .bottom-caution-wrapper {
              margin-top: 12px;
              text-align: center;
              width: 100%;
            }
            .bottom-session-text {
              font-size: 26px;
              font-weight: 900;
              color: rgba(0, 51, 102, 0.16);
              letter-spacing: 5px;
              margin-bottom: 2px;
              line-height: 1;
            }
            .watermark-caution {
              width: 82%;
              margin: 0 auto;
              border: 1.5px dashed #003366;
              padding: 4px 10px;
              border-radius: 4px;
              background-color: rgba(0, 51, 102, 0.02);
              text-align: center;
              box-sizing: border-box;
            }
            .wm-caution-en {
              font-size: 8.5px;
              font-weight: 900;
              line-height: 1.3;
              color: #003366;
              letter-spacing: 0.2px;
            }
            .wm-caution-hi {
              font-size: 8px;
              font-weight: 700;
              line-height: 1.3;
              margin-top: 1.5px;
              color: #003366;
            }
            .content-wrapper {
              position: relative;
              z-index: 1;
              display: flex;
              flex-direction: column;
              height: auto;
              justify-content: flex-start;
            }
            /* Header */
            .header-top {
              display: flex;
              align-items: center;
              justify-content: flex-start;
              border-bottom: 1.5px solid #003366;
              padding-bottom: 4px;
            }
            .header-logo {
              width: 48px;
              height: 48px;
              object-fit: contain;
            }
            .header-center {
              flex: 1;
              text-align: center;
              padding: 0 6px;
            }
            .college-title {
              margin: 0;
              font-size: 12.5px;
              font-weight: 900;
              letter-spacing: 0.3px;
              color: #003366;
              text-transform: uppercase;
              line-height: 1.15;
            }
            .college-sub {
              margin: 2px 0 1px 0;
              font-size: 10px;
              font-weight: 600;
              color: #333;
            }
            .copy-tag {
              display: inline-block;
              margin: 3px auto 0 auto;
              font-size: 11px;
              font-weight: 900;
              letter-spacing: 1px;
              color: #ffffff;
              background-color: #003366;
              padding: 2px 10px;
              border-radius: 3px;
              text-transform: uppercase;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .header-qr {
              text-align: center;
              width: 105px;
            }
            .header-qr img {
              width: 95px; height: 95px;
              border: 1px solid #003366;
              padding: 1px;
              background: #fff;
              display: block;
              margin: 0 auto;
            }
            .qr-label {
              font-size: 8px;
              font-weight: 700;
              color: #003366;
              margin-top: 1px;
            }
            /* Meta Row */
            .meta-grid {
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr;
    align-items: baseline;
    padding: 2px 0;
    margin: 3px 0 2px 0;
    font-size: 11px;
    font-weight: 700;
  }
            .receipt-no-badge {
    font-size: 13.5px;
    font-weight: 900;
    color: #003366;
  }
            /* Student Details Line */
            .student-info-lines {
              margin-top: 1px; margin-bottom: 2px;
              font-size: 10px;
            }
            .info-line {
              display: flex;
              justify-content: flex-start;
              padding: 1.5px 0;
            }
            .dotted-fill {
              border-bottom: 1px dotted #003366;
              font-weight: 700;
              color: #000;
              padding: 0 3px;
            }
            /* Fee Structure Table */
            .fee-table {
              width: 100%;
              border-collapse: collapse;
              border: 1px solid #003366;
              margin-bottom: 4px;
              font-size: 8px;
            }
            .fee-table th {
              background-color: #f0f6fa;
              border: 1px solid #003366;
              padding: 2px 4px;
              text-align: center;
              font-weight: 800;
              color: #003366;
              font-size: 8px;
            }
            .fee-table td {
              border: 0.8px solid #003366;
              padding: 1.5px 4px;
              color: #000;
              line-height: 1.15;
            }
            .fee-table td.sno {
              text-align: center;
              font-weight: 600;
            }
            .fee-table td.fee-name {
              font-weight: 600;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .fee-table td.amount {
              text-align: right;
              font-weight: 700;
              padding-right: 4px;
            }
            .total-row td {
              background-color: #f0f6fa;
              border-top: 1.5px solid #003366;
              font-weight: 800;
              font-size: 10px;
              color: #003366;
              padding: 2.5px 4px;
            }
            /* Payment Details Footer */
            .payment-footer {
              border-top: 1px solid #003366;
              padding-top: 4px;
              font-size: 8px;
              line-height: 1.35;
            }
            .footer-line {
              display: flex;
              align-items: baseline;
              margin: 1.5px 0;
            }
            .footer-bottom-grid {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: 5px;
            }
            .auth-sign-box {
              text-align: center;
              min-width: 110px;
              border-top: 1px solid #003366;
              padding-top: 3px;
              font-weight: 800;
            }
            .signs-container {
              display: flex;
              gap: 16px;
              align-items: flex-end;
            }
            .note-txt {
              font-size: 7.5px;
              font-style: italic;
              color: #444;
              line-height: 1.3;
            }
          </style>
        </head>
        <body>
          <!-- PAGE 1: 2 Copies (Student Copy & Accounts Section Copy) -->
          <div class="a4-page">
            ${renderSingleReceipt(copies[0])}
            <div class="cut-line"></div>
            ${renderSingleReceipt(copies[1])}
          </div>

          <!-- PAGE 2: 2 Copies (File Copy & Record Copy) -->
          <div class="a4-page">
            ${renderSingleReceipt(copies[2])}
            <div class="cut-line"></div>
            ${renderSingleReceipt(copies[3])}
          </div>

          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printHTML);
      printWindow.document.close();
    }
  };

  const handlePrintReceipt = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = function () {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const logoBase64 = canvas.toDataURL('image/png');
      createPrintContent(logoBase64);
    };

    img.onerror = function () {
      const svgLogo = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iNDAiIGN5PSI0MCIgcj0iMzgiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLXdpZHRoPSI0Ii8+Cjx0ZXh0IHg9IjQwIiB5PSI0NSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE0IiBmb250LXdlaWdodD0iYm9sZCIgZmlsbD0iIzAwMCI+Q0lNUzwvdGV4dD4KPC9zdmc+';
      createPrintContent(svgLogo);
    };

    img.src = logo;
  };

  const createPrintContent = async (logoSrc) => {
    // Get logged-in user / generator name
    let generatorName = 'Admin';
    try {
      const storedAdmin = localStorage.getItem('admin');
      if (storedAdmin) {
        const parsed = JSON.parse(storedAdmin);
        if (parsed.name && parsed.name.trim() && !parsed.name.includes('@')) {
          generatorName = parsed.name;
        } else if (parsed.email) {
          const userPrefix = parsed.email.split('@')[0];
          generatorName = userPrefix.charAt(0).toUpperCase() + userPrefix.slice(1);
        }
      }
    } catch (e) {
      generatorName = 'Admin';
    }

    const receiptNo = 'CIMS' + (student?._id ? student._id.slice(-5).toUpperCase() : Math.floor(Math.random() * 90000) + 10000);
    const dateStr = new Date().toLocaleDateString('en-IN');
    const totalAmount = student?.paidAmount || student?.totalFee || 0;
    const amountInWords = convertNumberToWords(totalAmount);

    // Map student fees to standard 18 categories
    const feeMapping = {
      'Tuition Fee': student?.tuitionFee || 0,
      'Hostel Fee (Ac/Non Ac)': student?.hostelFee || 0,
      'Examination Fees': student?.examinationFee || 0,
      'Mess Charge': student?.messCharge || 0,
      'Conveyance Charge': student?.conveyanceCharge || 0,
      'Prospectus': student?.prospectus || 0,
      'Identity Card': student?.identityCard || 0,
      'Magazine': student?.magazine || 0,
      'Development Charge': student?.developmentCharge || 0,
      'Internet Charge': student?.internetCharge || 0,
      'Library Charge': student?.libraryCharge || 0,
      'Computer': student?.computer || 0,
      'Medical & Health Charge': student?.medicalHealthCharge || 0,
      'Maintenance Charge': student?.maintenanceCharge || 0,
      'Sports Charge': student?.sportsCharge || 0,
      'Extra Curricular Activities': student?.extraCurricularActivities || 0,
      'Security Money': student?.securityFee || student?.securityMoney || 0,
      'Other Charges (if any)': student?.miscellaneousFee || student?.otherCharges || 0
    };

    // QR Code data: Contains complete verifiable receipt, generator and student details
    const qrData = [
      `ERA UNIVERSITY`,
      `Receipt No: ${receiptNo}`,
      `Date: ${dateStr} | F.Y.: 2025-26`,
      `Student: ${student?.name || 'N/A'} (Roll: ${student?.rollNumber || 'N/A'})`,
      `Batch: ${student?.department?.name || student?.department || student?.class || 'BSc'}`,
      `Total Fee: INR ${(student?.totalFee || 0).toLocaleString('en-IN')}`,
      `Paid Amount: INR ${(student?.paidAmount || 0).toLocaleString('en-IN')}`,
      `Balance Due: INR ${(student?.balanceAmount || 0).toLocaleString('en-IN')}`,
      `Generated By: ${generatorName}`,
      `Status: ${(student?.balanceAmount || 0) <= 0 ? 'COMPLETE PAID' : 'PARTIAL / DUE'}`,
      `Verified by College Authority`
    ].join('\n');

    let qrCodeDataUrl = '';
    try {
      qrCodeDataUrl = await QRCode.toDataURL(qrData, {
        width: 240,
        margin: 1,
        color: { dark: '#003366', light: '#ffffff' }
      });
    } catch (err) {
      console.error('Error generating QR code:', err);
    }

    const copies = [
      'STUDENT COPY',
      'ACCOUNTS SECTION COPY',
      'FILE COPY',
      'RECORD COPY'
    ];

    const receiptNumberFormatted = student?.receiptNumber || '2026-27/718';

    const renderSingleReceipt = (copyTitle) => `
      <div class="receipt-card">
        <!-- Watermark with Logo and Caution Notice -->
        <div class="watermark-container">
          ${logoSrc ? `<img src="${logoSrc}" class="watermark-logo" alt="" />` : ''}
        </div>

        <div class="content-wrapper">
          <!-- Header -->
          <div class="header-top">
            <img src="${logoSrc}" alt="Logo" class="header-logo" onerror="this.style.display='none'" />
            <div class="header-center">
              <h1 class="college-title">ERA UNIVERSITY</h1>
              <p class="college-sub">IIM ROAD, GHAILLA, LUCKNOW - 226 013</p>
              <div class="copy-tag">(${copyTitle})</div>
            </div>
            <div class="header-qr">
              ${qrCodeDataUrl ? `<img src="${qrCodeDataUrl}" alt="QR Code" /><div class="qr-label">Scan to Verify</div>` : ''}
            </div>
          </div>

          <!-- Meta Row -->
          <div class="meta-grid">
            <div>Receipt No: <span class="receipt-no-badge">${receiptNumberFormatted}</span></div>
            <div style="text-align: center;">F.Y. - 2026 - 27</div>
            <div style="text-align: right;">Date: <span class="dotted-fill" style="min-width: 75px; display: inline-block;">${dateStr}</span></div>
          </div>

          <!-- Student Info -->
          <div class="student-info-lines">
            <div class="info-line">
              <div style="flex: 2;">Name: <span class="dotted-fill">${student?.name || '____________________'}</span></div>
              <div style="flex: 1.2;">Dept/Course: <span class="dotted-fill">${student?.department?.name || student?.department || student?.class || 'BSc'}</span></div>
              <div style="flex: 0.8; text-align: right;">Year: <span class="dotted-fill">${(typeof student?.section === 'object' ? student?.section?.name : student?.section) || student?.year || '1st Year'}</span></div>
            </div>
            <div class="info-line">
              <div style="flex: 1.3;">Roll No: <span class="dotted-fill">${student?.rollNumber || '________'}</span></div>
              <div style="flex: 1.3;">Phone: <span class="dotted-fill">${student?.phone || '________'}</span></div>
              <div style="flex: 1.4; text-align: right;">Parent Name: <span class="dotted-fill">${student?.guardianName || student?.parentName || '________'}</span></div>
            </div>
          </div>

          <!-- Fee Structure 2-Column Table for Half-Page Fitting -->
          <table class="fee-table">
            <thead>
              <tr>
                <th style="width: 5%;">#</th>
                <th style="width: 32%;">Fee Particular</th>
                <th style="width: 13%;">Amount</th>
                <th style="width: 5%;">#</th>
                <th style="width: 32%;">Fee Particular</th>
                <th style="width: 13%;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: 9 }).map((_, rIdx) => {
      const i1 = rIdx;
      const i2 = rIdx + 9;
      const name1 = standardFeeCategories[i1];
      const name2 = standardFeeCategories[i2];
      const amt1 = feeMapping[name1];
      const amt2 = feeMapping[name2];

      return `
                  <tr>
                    <td class="sno">${i1 + 1}</td>
                    <td class="fee-name">${name1}</td>
                    <td class="amount">${amt1 > 0 ? '₹ ' + amt1.toLocaleString('en-IN') : ''}</td>
                    <td class="sno">${i2 + 1}</td>
                    <td class="fee-name">${name2}</td>
                    <td class="amount">${amt2 > 0 ? '₹ ' + amt2.toLocaleString('en-IN') : ''}</td>
                  </tr>
                `;
    }).join('')}
              <tr class="total-row">
                <td colspan="5" style="text-align: right; padding-right: 12px;">TOTAL AMOUNT PAID</td>
                <td class="amount" style="font-weight: 800; color: #003366;">₹ ${(student?.paidAmount || student?.totalFee || 0).toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Payment Footer -->
          <div class="payment-footer">
            <div class="footer-line">
              <div style="flex: 1.6;">Mode/Cheque/Txn: <span class="dotted-fill">Cash</span></div>
              <div style="flex: 1;">Date: <span class="dotted-fill">${dateStr}</span></div>
              <div style="flex: 1; text-align: right;">Paid: <span class="dotted-fill">₹ ${(student?.paidAmount || student?.totalFee || 0).toLocaleString('en-IN')}</span></div>
            </div>
            <div class="footer-line">
              <div style="width: 100%;">(in words): <span class="dotted-fill" style="text-transform: capitalize;">${amountInWords}</span></div>
            </div>
            <div class="footer-line">
              <div style="flex: 1.5;">Drawn on: <span class="dotted-fill">________________</span></div>
              <div style="flex: 1.5;">Branch: <span class="dotted-fill">________________</span></div>
            </div>

            <div class="footer-bottom-grid">
              <div class="note-txt">
                <div>* Caution/Security money refundable only against original receipt.</div>
                <div>* Computer generated verifiable fee receipt.</div>
              </div>
              <div class="signs-container">
                <div class="auth-sign-box">
                  <div style="font-size: 8px; color: #555;">Operator: <strong>${generatorName}</strong></div>
                  <div style="font-size: 9.5px; font-weight: 800; color: #003366;">User / Receiver</div>
                </div>
                <div class="auth-sign-box">
                  <div style="height: 11px;"></div>
                  <div style="font-size: 9.5px; font-weight: 800; color: #003366;">Finance controller </div>
                </div>
              </div>
            </div>

            <!-- Session & Caution Notice in Bottom Area -->
            <div class="bottom-caution-wrapper">
              <div class="bottom-session-text">2026 - 27</div>
              <div class="watermark-caution">
                <div class="wm-caution-en">CAUTION / SECURITY MONEY REFUNDABLE ONLY ON PRODUCTION OF ORIGINAL RECEIPT. NO PHOTOCOPY WILL BE ACCEPTED.</div>
                <div class="wm-caution-hi">कॉशन मनी / सिक्योरिटी मनी मूल रसीद प्रस्तुत करने पर ही वापस होगी। कोई फोटोकॉपी स्वीकार नहीं की जाएगी।</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Fee Receipt - ${student?.name || 'Student'}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 4mm 6mm;
            }
            * { box-sizing: border-box; }
            html, body {
              margin: 0;
              padding: 0;
              background-color: #ffffff;
              font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
              color: #003366;
            }
            .a4-page {
              width: 100%;
              height: 287mm;
              max-height: 287mm;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
              page-break-after: always;
              box-sizing: border-box;
              overflow: hidden;
            }
            .a4-page:last-child {
              page-break-after: avoid;
            }
            .receipt-card {
              height: 140.5mm;
              max-height: 140.5mm;
              border: 1.5px solid #003366;
              padding: 7px 10px;
              background: #ffffff;
              position: relative;
              overflow: hidden;
              box-sizing: border-box;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
            }
            .cut-line {
              border-bottom: 1px dashed #999;
              text-align: center;
              position: relative;
              margin: 1mm 0;
              height: 0;
            }
            /* Watermark Container */
            .watermark-container {
              position: absolute;
              top: 45%;
              left: 50%;
              transform: translate(-50%, -50%);
              opacity: 0.12 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
              pointer-events: none;
              text-align: center;
              z-index: 0;
              width: 82%;
            }
            .watermark-logo {
              max-width: 150px;
              margin-bottom: 4px;
              filter: grayscale(100%);
            }
            .watermark-text {
              font-size: 28px;
              font-weight: 900;
              color: #003366;
              letter-spacing: 3px;
              margin-bottom: 5px;
            }
            .bottom-caution-wrapper {
              margin-top: 12px;
              text-align: center;
              width: 100%;
            }
            .bottom-session-text {
              font-size: 26px;
              font-weight: 900;
              color: rgba(0, 51, 102, 0.16);
              letter-spacing: 5px;
              margin-bottom: 2px;
              line-height: 1;
            }
            .watermark-caution {
              width: 82%;
              margin: 0 auto;
              border: 1.5px dashed #003366;
              padding: 4px 10px;
              border-radius: 4px;
              background-color: rgba(0, 51, 102, 0.02);
              text-align: center;
              box-sizing: border-box;
            }
            .wm-caution-en {
              font-size: 8.5px;
              font-weight: 900;
              line-height: 1.3;
              color: #003366;
              letter-spacing: 0.2px;
            }
            .wm-caution-hi {
              font-size: 8px;
              font-weight: 700;
              line-height: 1.3;
              margin-top: 1.5px;
              color: #003366;
            }
            .content-wrapper {
              position: relative;
              z-index: 1;
              display: flex;
              flex-direction: column;
              height: auto;
              justify-content: flex-start;
            }
            /* Header */
            .header-top {
              display: flex;
              align-items: center;
              justify-content: flex-start;
              border-bottom: 1.5px solid #003366;
              padding-bottom: 4px;
            }
            .header-logo {
              width: 48px;
              height: 48px;
              object-fit: contain;
            }
            .header-center {
              flex: 1;
              text-align: center;
              padding: 0 6px;
            }
            .college-title {
              margin: 0;
              font-size: 12.5px;
              font-weight: 900;
              letter-spacing: 0.3px;
              color: #003366;
              text-transform: uppercase;
              line-height: 1.15;
            }
            .college-sub {
              margin: 2px 0 1px 0;
              font-size: 10px;
              font-weight: 600;
              color: #333;
            }
            .copy-tag {
              display: inline-block;
              margin: 3px auto 0 auto;
              font-size: 11px;
              font-weight: 900;
              letter-spacing: 1px;
              color: #ffffff;
              background-color: #003366;
              padding: 2px 10px;
              border-radius: 3px;
              text-transform: uppercase;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .header-qr {
              text-align: center;
              width: 105px;
            }
            .header-qr img {
              width: 95px; height: 95px;
              border: 1px solid #003366;
              padding: 1px;
              background: #fff;
              display: block;
              margin: 0 auto;
            }
            .qr-label {
              font-size: 8px;
              font-weight: 700;
              color: #003366;
              margin-top: 1px;
            }
            /* Meta Row */
            .meta-grid {
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr;
    align-items: baseline;
    padding: 2px 0;
    margin: 3px 0 2px 0;
    font-size: 11px;
    font-weight: 700;
  }
            .receipt-no-badge {
    font-size: 13.5px;
    font-weight: 900;
    color: #003366;
  }
            /* Student Details Line */
            .student-info-lines {
              margin-top: 1px; margin-bottom: 2px;
              font-size: 10px;
            }
            .info-line {
              display: flex;
              justify-content: flex-start;
              padding: 1.5px 0;
            }
            .dotted-fill {
              border-bottom: 1px dotted #003366;
              font-weight: 700;
              color: #000;
              padding: 0 3px;
            }
            /* Fee Structure Table */
            .fee-table {
              width: 100%;
              border-collapse: collapse;
              border: 1px solid #003366;
              margin-bottom: 4px;
              font-size: 8px;
            }
            .fee-table th {
              background-color: #f0f6fa;
              border: 1px solid #003366;
              padding: 2px 4px;
              text-align: center;
              font-weight: 800;
              color: #003366;
              font-size: 8px;
            }
            .fee-table td {
              border: 0.8px solid #003366;
              padding: 1.5px 4px;
              color: #000;
              line-height: 1.15;
            }
            .fee-table td.sno {
              text-align: center;
              font-weight: 600;
            }
            .fee-table td.fee-name {
              font-weight: 600;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .fee-table td.amount {
              text-align: right;
              font-weight: 700;
              padding-right: 4px;
            }
            .total-row td {
              background-color: #f0f6fa;
              border-top: 1.5px solid #003366;
              font-weight: 800;
              font-size: 10px;
              color: #003366;
              padding: 2.5px 4px;
            }
            /* Payment Details Footer */
            .payment-footer {
              border-top: 1px solid #003366;
              padding-top: 4px;
              font-size: 8px;
              line-height: 1.35;
            }
            .footer-line {
              display: flex;
              align-items: baseline;
              margin: 1.5px 0;
            }
            .footer-bottom-grid {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: 5px;
            }
            .auth-sign-box {
              text-align: center;
              min-width: 110px;
              border-top: 1px solid #003366;
              padding-top: 3px;
              font-weight: 800;
            }
            .signs-container {
              display: flex;
              gap: 16px;
              align-items: flex-end;
            }
            .note-txt {
              font-size: 7.5px;
              font-style: italic;
              color: #444;
              line-height: 1.3;
            }
          </style>
        </head>
        <body>
          <!-- PAGE 1: 2 Copies (Student Copy & Accounts Section Copy) -->
          <div class="a4-page">
            ${renderSingleReceipt(copies[0])}
            <div class="cut-line"></div>
            ${renderSingleReceipt(copies[1])}
          </div>

          <!-- PAGE 2: 2 Copies (File Copy & Record Copy) -->
          <div class="a4-page">
            ${renderSingleReceipt(copies[2])}
            <div class="cut-line"></div>
            ${renderSingleReceipt(copies[3])}
          </div>

          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
    }
  };

  if (loading) return <Loader />;

  if (!student) {
    const getFeeTypeSummary = (feeType) => {
    if (!student || !feeType || feeType === 'Fine') return null;
    const fixedMap = {
      'Tuition Fee': student.tuitionFee || 0,
      'Hostel Fee': student.hostelFee || 0,
      'Security Fee': student.securityFee || 0,
      'AC Charge': student.acCharge || 0,
      'Miscellaneous Fee': student.miscellaneousFee || 0,
      'Total fee': student.totalFee || 0
    };
    const fixedTotal = fixedMap[feeType] || 0;
    if (fixedTotal <= 0) return null;

    const totalPaid = fees
      .filter(f => f.status === 'paid' && f.feeType === feeType)
      .reduce((sum, f) => sum + Number(f.paidAmount || f.amount || 0), 0);

    return {
      fixedTotal,
      totalPaid,
      balance: Math.max(0, fixedTotal - totalPaid)
    };
  };

  return (
      <div className="text-center py-12">
        <h3 className="text-lg font-medium text-gray-900">Student not found</h3>
        <button
          onClick={() => navigate('/students/show')}
          className="mt-4 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600"
        >
          Back to Students
        </button>
      </div>
    );
  }

  const getFeeTypeSummary = (feeType) => {
    if (!student || !feeType || feeType === 'Fine') return null;
    const fixedMap = {
      'Tuition Fee': student.tuitionFee || 0,
      'Hostel Fee': student.hostelFee || 0,
      'Security Fee': student.securityFee || 0,
      'AC Charge': student.acCharge || 0,
      'Miscellaneous Fee': student.miscellaneousFee || 0,
      'Total fee': student.totalFee || 0
    };
    const fixedTotal = fixedMap[feeType] || 0;
    if (fixedTotal <= 0) return null;

    const totalPaid = fees
      .filter(f => f.status === 'paid' && f.feeType === feeType)
      .reduce((sum, f) => sum + Number(f.paidAmount || f.amount || 0), 0);

    return {
      fixedTotal,
      totalPaid,
      balance: Math.max(0, fixedTotal - totalPaid)
    };
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full sm:w-auto">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Student Details</h1>
          <p className="text-gray-600 mt-1 text-sm sm:text-base">Complete information about <b className='text-xl'>{student.name}</b></p>
        </div>
        <div className="flex flex-col gap-3 w-full sm:w-auto">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate('/students/show')}
              className="flex items-center justify-center px-3 py-2 text-sm text-white bg-gray-500 rounded-lg hover:bg-gray-600 transition-colors duration-200"
            >
              <HiArrowLeft className="w-4 h-4 mr-1" />
              <span className="hidden sm:inline">Back to Students</span>
              <span className="sm:hidden">Back</span>
            </button>
            {/* <button
              onClick={() => window.print()}
              className="flex items-center justify-center px-3 py-2 text-sm text-blue-600 bg-blue-100 rounded-lg hover:bg-blue-200 transition-colors duration-200"
            >
              <HiDocumentText className="w-4 h-4 mr-1" />
              <span className="hidden sm:inline">Print Details</span>
              <span className="sm:hidden">Print</span>
            </button> */}

          </div>
        </div>
      </div>

      {/* Student Info Cards */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Personal Information */}
        <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4 flex items-center">
            <HiUser className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-blue-600" />
            Personal Information
          </h3>
          <div className="space-y-2 sm:space-y-3">
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Full Name</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">{student.name}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Roll Number</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">{student.rollNumber}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Department</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">{typeof student.class === 'object' ? student.class?.name : student.class || typeof student.department === 'object' ? student.department?.name : student.department || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Phone</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">{student.phone}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Email</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base break-all">{student.email}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Date of Birth</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">
                {student.dateOfBirth && student.dateOfBirth !== '' ?
                  new Date(student.dateOfBirth).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                  }) : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs sm:text-sm text-gray-500">Address</p>
              <p className="font-medium text-gray-900 text-sm sm:text-base">{student.address || 'N/A'}</p>
            </div>
          </div>
        </div>

        {/* Parent/Guardian & Academic Information */}
        <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 flex items-center">
            <HiUser className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-purple-600" />
            Parent & Academic Info
          </h3>
          <div className="space-y-2">
            <div>
              <p className="text-xs text-gray-500">Parent Name</p>
              <p className="font-medium text-gray-900 text-sm">{student.guardianName || student.parentName || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Parent Phone</p>
              <p className="font-medium text-gray-900 text-sm">{student.guardianPhone || student.parentPhone || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Admission Date</p>
              <p className="font-medium text-gray-900 text-sm">{student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN') : 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Fee Type</p>
              <p className="font-medium text-gray-900 text-sm">{student.feeType || 'N/A'}</p>
            </div>
          </div>
        </div>

        {/* Fee Summary */}
        <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4 flex items-center">
            <FaRupeeSign className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-green-600" />
            Fee Summary
          </h3>
          <div className="space-y-3 sm:space-y-4">
            <div className="bg-gray-50 rounded-lg p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Total Fee</p>
              <p className="text-lg sm:text-2xl font-bold text-gray-900">₹{student.totalFee?.toLocaleString()}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-green-600">Paid Amount</p>
              <p className="text-base sm:text-xl font-semibold text-green-700">₹{(student.paidAmount || 0).toLocaleString()}</p>
            </div>
            <div className="bg-red-50 rounded-lg p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-red-600">Balance</p>
              <p className="text-base sm:text-xl font-semibold text-red-700">₹{(student.balanceAmount || 0).toLocaleString()}</p>
            </div>
            <div className="pt-2">
              <p className="text-xs sm:text-sm text-gray-500">Fee Status</p>
              <span className={`inline-flex px-2 sm:px-3 py-1 text-xs sm:text-sm font-semibold rounded-full ${(student.balanceAmount || 0) <= 0 ? 'bg-green-100 text-green-800' :
                (student.paidAmount || 0) > 0 ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                {(student.balanceAmount || 0) <= 0 ? 'COMPLETE' :
                  (student.paidAmount || 0) > 0 ? 'PARTIAL' : 'DUE'}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Fee Breakdown - Full Width */}
      <div className="w-full bg-white rounded-xl shadow-sm p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 flex items-center">
          <FaRupeeSign className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-blue-600" />
          Fee Breakdown
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center">
            <p className="text-xs text-gray-500">Tuition Fee</p>
            <div className="bg-blue-50 px-3 py-2 rounded-lg">
              <p className="font-medium text-blue-900 text-sm">₹{(student.tuitionFee || 0).toLocaleString()}</p>
            </div>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Hostel Fee</p>
            <p className="font-medium text-gray-900 text-sm">₹{(student.hostelFee || 0).toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Security Fee</p>
            <p className="font-medium text-gray-900 text-sm">₹{(student.securityFee || 0).toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Miscellaneous Fee</p>
            <p className="font-medium text-gray-900 text-sm">₹{(student.miscellaneousFee || 0).toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">AC Charge</p>
            <p className="font-medium text-gray-900 text-sm">₹{(student.acCharge || 0).toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Quick Actions - Full Width */}
      <div className="w-full bg-white rounded-xl shadow-sm p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 flex items-center">
          <HiLightningBolt className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-purple-600" />
          Quick Actions
        </h3>
        <div className="flex gap-4">
          {(isSuperAdmin() || hasPermission('students.edit')) ? (
            <button
              onClick={() => navigate(`/students/edit/${student._id}`)}
              className="flex-1 bg-blue-100 text-blue-700 px-3 py-2 rounded-lg hover:bg-blue-200 transition-colors duration-200 flex items-center justify-center space-x-2 text-sm"
            >
              <HiPencil className="w-4 h-4" />
              <span>Edit Student</span>
            </button>
          ) : (
            <button
              onClick={() => setShowRequestModal(true)}
              className="flex-1 bg-amber-100 text-amber-800 px-3 py-2 rounded-lg hover:bg-amber-200 transition-colors duration-200 flex items-center justify-center space-x-2 text-sm"
            >
              <FaLock className="w-3.5 h-3.5" />
              <span>Request Permission to Edit</span>
            </button>
          )}
          <button
            onClick={() => navigate(`/students/fees/${student._id}`)}
            className="flex-1 bg-purple-100 text-purple-700 px-3 py-2 rounded-lg hover:bg-purple-200 transition-colors duration-200 flex items-center justify-center space-x-2 text-sm"
          >
            <HiDocumentText className="w-4 h-4" />
            <span>Fee Details</span>
          </button>
          {(isSuperAdmin() || hasPermission('fees.print') || hasPermission('feeManagement')) && (
            <button
              onClick={handlePrintReceipt}
              className="flex-1 bg-green-100 text-green-700 px-3 py-2 rounded-lg hover:bg-green-200 transition-colors duration-200 flex items-center justify-center space-x-2 text-sm"
            >
              <HiDocumentText className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>
          )}
        </div>
      </div>

      {/* Fee History */}
      <div className="w-full bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 flex items-center">
            <HiDocumentText className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-indigo-600" />
            Fee History
          </h3>
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fee Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payments</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {fees.map((fee) => (
                <tr key={fee._id || fee.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{fee.feeType}</div>
                    {fee.receiptNumber && (
                      <div className="text-sm text-gray-500">Receipt: {fee.receiptNumber}</div>
                    )}
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">₹{fee.amount?.toLocaleString()}</div>
                    {fee.paidAmount > 0 && (
                      <div className="text-sm text-green-600">Paid: ₹{fee.paidAmount?.toLocaleString()}</div>
                    )}
                    {(() => {
                      const summary = getFeeTypeSummary(fee.feeType);
                      if (!summary) return null;
                      return (
                        <div className="text-xs text-gray-600 mt-1">
                          Total: ₹{summary.fixedTotal.toLocaleString()} | Paid: ₹{summary.totalPaid.toLocaleString()} |{' '}
                          <span className={summary.balance > 0 ? 'text-orange-600 font-medium' : 'text-green-600 font-medium'}>
                            Balance: ₹{summary.balance.toLocaleString()}
                          </span>
                        </div>
                      );
                    })()}
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">Due: {fee.dueDate ? (() => {
                      const date = new Date(fee.dueDate);
                      return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                    })() : 'N/A'}</div>
                    {fee.paidDate && (
                      <div className="text-sm text-green-600">Paid: {(() => {
                        const date = new Date(fee.paidDate);
                        return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                      })()}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${fee.status === 'paid' ? 'bg-green-100 text-green-800' :
                      fee.status === 'due' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                      {fee.status?.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex gap-2">
                      {fee.status !== 'paid' && (isSuperAdmin() || hasPermission('fees.pay') || hasPermission('feeManagement')) && (
                        <button
                          onClick={() => handlePayFee(fee._id || fee.id)}
                          disabled={actionLoading}
                          className="text-green-600 hover:text-green-900 disabled:opacity-50 text-xs px-2 py-1 border border-green-600 rounded"
                        >
                          Mark as Paid
                        </button>
                      )}
                      {(isSuperAdmin() || hasPermission('fees.print') || hasPermission('feeManagement')) && (
                        <button
                          onClick={() => handlePrintPaymentReceipt(fee)}
                          className="text-blue-600 hover:text-blue-900 text-xs px-2 py-1 border border-blue-600 rounded flex items-center gap-1"
                        >
                          <HiDocumentText className="w-3 h-3" />
                          Print
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden p-3 sm:p-4">
          <div className="space-y-3 sm:space-y-4">
            {fees.map((fee) => (
              <div key={fee._id || fee.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                {/* Fee Header */}
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{fee.feeType}</div>
                    {fee.receiptNumber && (
                      <div className="text-xs text-gray-500">Receipt: {fee.receiptNumber}</div>
                    )}
                  </div>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${fee.status === 'paid' ? 'bg-green-100 text-green-800' :
                    fee.status === 'due' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                    {fee.status?.toUpperCase()}
                  </span>
                </div>

                {/* Fee Details */}
                <div className="grid grid-cols-2 gap-3 mb-3 text-xs">
                  <div>
                    <span className="text-gray-500">Amount:</span>
                    <div className="font-medium text-gray-700">₹{fee.amount?.toLocaleString()}</div>
                  </div>
                  {fee.paidAmount > 0 && (
                    <div>
                      <span className="text-gray-500">Paid:</span>
                      <div className="font-medium text-green-600">₹{fee.paidAmount?.toLocaleString()}</div>
                    </div>
                  )}
                  {(() => {
                    const summary = getFeeTypeSummary(fee.feeType);
                    if (!summary) return null;
                    return (
                      <div className="col-span-2 text-xs text-gray-600 bg-gray-50 rounded p-2">
                        Total: ₹{summary.fixedTotal.toLocaleString()} | Paid: ₹{summary.totalPaid.toLocaleString()} |{' '}
                        <span className={summary.balance > 0 ? 'text-orange-600 font-medium' : 'text-green-600 font-medium'}>
                          Balance: ₹{summary.balance.toLocaleString()}
                        </span>
                      </div>
                    );
                  })()}
                  <div>
                    <span className="text-gray-500">Due Date:</span>
                    <div className="font-medium text-gray-700">{fee.dueDate ? (() => {
                      const date = new Date(fee.dueDate);
                      return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                    })() : 'N/A'}</div>
                  </div>
                  {fee.paidDate && (
                    <div>
                      <span className="text-gray-500">Paid Date:</span>
                      <div className="font-medium text-green-600">{(() => {
                        const date = new Date(fee.paidDate);
                        return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                      })()}</div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex gap-2">
                    {fee.status !== 'paid' && (isSuperAdmin() || hasPermission('fees.pay') || hasPermission('feeManagement')) && (
                      <button
                        onClick={() => handlePayFee(fee._id || fee.id)}
                        disabled={actionLoading}
                        className="flex-1 flex items-center justify-center px-3 py-2 text-xs text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors duration-200 disabled:opacity-50"
                      >
                        {actionLoading ? 'Processing...' : 'Mark as Paid'}
                      </button>
                    )}
                    {(isSuperAdmin() || hasPermission('fees.print') || hasPermission('feeManagement')) && (
                      <button
                        onClick={() => handlePrintPaymentReceipt(fee)}
                        className="flex-1 flex items-center justify-center px-3 py-2 text-xs text-blue-600 bg-blue-100 rounded-lg hover:bg-blue-200 transition-colors duration-200 gap-1"
                      >
                        <HiDocumentText className="w-3 h-3" />
                        Print Receipt
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {fees.length === 0 && (
          <div className="text-center py-8 sm:py-12">
            <HiDocumentText className="mx-auto h-8 w-8 sm:h-12 sm:w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No fee records</h3>
            <p className="mt-1 text-xs sm:text-sm text-gray-500">No fee records found for this student.</p>
          </div>
        )}
      </div>

      {/* Real-time Employee Request Modal */}
      {student && (
        <EmployeeFeeRequestModal
          isOpen={showRequestModal}
          onClose={() => setShowRequestModal(false)}
          student={student}
          fee={{ feeType: 'Student Record & Fees' }}
          onApproved={() => {
            navigate(`/students/edit/${student._id}`);
          }}
        />
      )}
    </div>
  );
};

export default StudentDetails;
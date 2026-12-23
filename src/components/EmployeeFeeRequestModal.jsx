import React, { useState, useEffect } from 'react';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { FaLock, FaPaperPlane, FaSpinner, FaTimes } from 'react-icons/fa';

const EmployeeFeeRequestModal = ({ isOpen, onClose, student, fee, onApproved }) => {
  const { socket } = useSocket();
  const { admin } = useAuth();
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);

  useEffect(() => {
    if (!socket || !isOpen) return;

    // Listen for acknowledgment
    const handleSent = () => {
      setIsSubmitting(false);
      setIsWaiting(true);
      toast.success('Edit request sent to Admin. Waiting for approval...');
    };

    // Listen for error
    const handleError = (data) => {
      setIsSubmitting(false);
      setIsWaiting(false);
      toast.error(data.message || 'Error sending request');
    };

    // Listen for admin decision
    const handleDecision = (data) => {
      if (data.status === 'approved') {
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3');
          audio.play().catch(() => {});
        } catch (e) {}

        toast.success(`Request Approved by ${data.adminName || 'Admin'}! Edit mode is now unlocked.`);
        setIsWaiting(false);
        setIsSubmitting(false);
        onClose();
        if (onApproved) {
          onApproved(data);
        }
      } else if (data.status === 'rejected') {
        toast.error(`Request Rejected by Admin: ${data.rejectReason || 'Permission Denied'}`);
        setIsWaiting(false);
        setIsSubmitting(false);
      }
    };

    socket.on('fee_edit_request_sent', handleSent);
    socket.on('fee_edit_request_error', handleError);
    socket.on('fee_edit_decision', handleDecision);

    return () => {
      socket.off('fee_edit_request_sent', handleSent);
      socket.off('fee_edit_request_error', handleError);
      socket.off('fee_edit_decision', handleDecision);
    };
  }, [socket, isOpen, onClose, onApproved]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error('Please enter a valid reason for editing fees');
      return;
    }

    if (!socket) {
      toast.error('Socket not connected to server. Please try again.');
      return;
    }

    setIsSubmitting(true);
    const user = admin || JSON.parse(localStorage.getItem('admin') || '{}');

    const requestPayload = {
      employeeId: user._id || user.id,
      employeeName: user.name || 'Employee',
      employeeEmail: user.email,
      studentId: student._id || student.id,
      studentName: student.name || `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      studentRollNo: student.rollNo || student.registrationNo || '',
      feeId: fee?._id || null,
      feeType: fee?.feeType || 'Course / Tuition Fee',
      reason: reason.trim()
    };

    socket.emit('request_fee_edit', requestPayload);
  };

  return (
    <div className="fixed inset-0 z-[99998] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <FaLock className="text-lg" />
            <h3 className="font-bold text-base">Admin Approval Required to Edit Fee</h3>
          </div>
          {!isWaiting && (
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10"
            >
              <FaTimes />
            </button>
          )}
        </div>

        <div className="p-5">
          {isWaiting ? (
            <div className="text-center py-6 space-y-4">
              <div className="flex justify-center">
                <FaSpinner className="text-4xl text-blue-600 animate-spin" />
              </div>
              <div>
                <h4 className="font-bold text-gray-800 text-lg">Waiting for Admin Approval...</h4>
                <p className="text-sm text-gray-500 mt-1">
                  A notification has been sent to the Admin panel with your reason. Once approved, the edit mode will activate automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsWaiting(false);
                  onClose();
                }}
                className="mt-4 px-4 py-1.5 text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 rounded font-medium"
              >
                Cancel Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-gray-700 space-y-1">
                <p><strong>Student:</strong> {student?.name || `${student?.firstName || ''} ${student?.lastName || ''}`}</p>
                {student?.rollNo && <p><strong>Roll/Reg No:</strong> {student?.rollNo}</p>}
                {fee?.feeType && <p><strong>Fee Type:</strong> {fee?.feeType}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Kyu edit karna hai? (Reason for edit) *
                </label>
                <textarea
                  rows="3"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="E.g., Concession approved by Director, Correction in installment amount, etc."
                  className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow disabled:opacity-50 flex items-center space-x-2"
                >
                  {isSubmitting ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <FaPaperPlane />
                      <span>Request Admin Approval</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeFeeRequestModal;

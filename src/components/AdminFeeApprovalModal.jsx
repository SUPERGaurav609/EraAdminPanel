import React, { useState, useEffect } from 'react';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';
import { toast } from 'react-hot-toast';
import { FaUserEdit, FaCheckCircle, FaTimesCircle, FaExclamationTriangle } from 'react-icons/fa';

const AdminFeeApprovalModal = () => {
  const { socket } = useSocket();
  const { admin } = useAuth();
  const { isSuperAdmin } = useRole();
  const [requests, setRequests] = useState([]);
  const [rejectPromptId, setRejectPromptId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedDuration, setSelectedDuration] = useState('5'); // default 5 minutes manually editable

  useEffect(() => {
    if (!socket) return;

    // Listen for new fee edit requests from employees
    const handleNewRequest = (data) => {
      // Audio ding sound or alert
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.play().catch(() => {});
      } catch (e) {}

      toast.custom(
        (t) => (
          <div className="bg-amber-500 text-white p-3 rounded-lg shadow-lg flex items-center space-x-2">
            <FaExclamationTriangle className="text-xl animate-bounce" />
            <div>
              <p className="font-bold text-sm">Fee Edit Permission Requested!</p>
              <p className="text-xs">{data.employeeName} wants to edit fees for {data.studentName}</p>
            </div>
          </div>
        ),
        { duration: 5000 }
      );

      setRequests((prev) => {
        // Prevent duplicate requestId in state
        if (prev.some((r) => r.requestId === data.requestId)) return prev;
        return [data, ...prev];
      });
    };

    // When handled by any admin
    const handleRequestHandled = ({ requestId }) => {
      setRequests((prev) => prev.filter((r) => r.requestId !== requestId));
    };

    socket.on('fee_edit_requested', handleNewRequest);
    socket.on('fee_edit_request_handled', handleRequestHandled);

    return () => {
      socket.off('fee_edit_requested', handleNewRequest);
      socket.off('fee_edit_request_handled', handleRequestHandled);
    };
  }, [socket]);

  // If user is not admin or no pending requests, don't render modal
  if (!isSuperAdmin() && admin?.role !== 'admin' && admin?.role !== 'super_admin') {
    return null;
  }

  if (requests.length === 0) return null;

  const currentReq = requests[0]; // Process top request in queue

  const handleApprove = () => {
    if (!socket) return;
    const user = admin || JSON.parse(localStorage.getItem('admin') || '{}');

    const durationVal = Math.max(1, parseInt(selectedDuration, 10) || 5);

    socket.emit('respond_fee_edit_request', {
      requestId: currentReq.requestId,
      status: 'approved',
      adminId: user._id || user.id,
      adminName: user.name || 'Administrator',
      durationMinutes: durationVal
    });

    toast.success(`Approved fee edit for ${currentReq.studentName} (${durationVal} mins)!`);
    setRequests((prev) => prev.filter((r) => r.requestId !== currentReq.requestId));
  };

  const handleReject = () => {
    if (!socket) return;
    const user = admin || JSON.parse(localStorage.getItem('admin') || '{}');

    socket.emit('respond_fee_edit_request', {
      requestId: currentReq.requestId,
      status: 'rejected',
      adminId: user._id || user.id,
      adminName: user.name || 'Administrator',
      rejectReason: rejectReason || 'Rejected by Admin'
    });

    toast.error(`Rejected request from ${currentReq.employeeName}`);
    setRejectPromptId(null);
    setRejectReason('');
    setRequests((prev) => prev.filter((r) => r.requestId !== currentReq.requestId));
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-amber-200 animate-scale-up">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/20 rounded-full">
              <FaUserEdit className="text-xl" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Fee Edit Approval Required</h3>
              <p className="text-xs text-amber-100">
                {requests.length > 1 ? `${requests.length} pending requests` : '1 pending request'}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 bg-white/20 text-xs font-semibold rounded-full uppercase tracking-wider">
            Urgent
          </span>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-xs text-gray-500 font-medium block">Requested By (Employee)</span>
              <p className="font-bold text-gray-800">{currentReq.employeeName}</p>
              {currentReq.employeeEmail && (
                <p className="text-xs text-gray-500">{currentReq.employeeEmail}</p>
              )}
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-xs text-gray-500 font-medium block">Student Info</span>
              <p className="font-bold text-gray-800">{currentReq.studentName}</p>
              {currentReq.studentRollNo && (
                <p className="text-xs text-gray-500">Roll/Reg: {currentReq.studentRollNo}</p>
              )}
            </div>
          </div>

          <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wide block mb-1">
              Purpose / Reason Provided
            </span>
            <p className="text-sm text-gray-700 italic font-medium">
              "{currentReq.reason}"
            </p>
            {currentReq.feeType && (
              <p className="text-xs text-amber-700 mt-2">
                <strong>Target Fee Component:</strong> {currentReq.feeType}
              </p>
            )}
          </div>

          {/* Manual Duration Input */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-gray-700 block">Approval Window (Minutes):</span>
              <p className="text-[11px] text-gray-500">Admin kitne minutes ke liye approval dena chahta hai</p>
            </div>
            <div className="flex items-center space-x-1.5">
              <input
                type="number"
                min="1"
                max="180"
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                placeholder="5"
                className="w-20 px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-bold text-center text-gray-800 bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
              <span className="text-xs font-bold text-gray-600">Minutes</span>
            </div>
          </div>

          {/* Rejection reason box if reject opened */}
          {rejectPromptId === currentReq.requestId && (
            <div className="space-y-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <label className="text-xs font-semibold text-red-700 block">
                Reason for Rejection:
              </label>
              <input
                type="text"
                placeholder="E.g. Not allowed, please contact admin directly"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full text-sm border border-red-300 rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-400"
              />
              <div className="flex justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRejectPromptId(null)}
                  className="px-3 py-1 text-xs text-gray-600 bg-gray-200 hover:bg-gray-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  className="px-3 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded font-semibold"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {rejectPromptId !== currentReq.requestId && (
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectPromptId(currentReq.requestId)}
                className="px-4 py-2 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors flex items-center space-x-1.5"
              >
                <FaTimesCircle />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={handleApprove}
                className="px-6 py-2 text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 rounded-lg shadow-md hover:shadow-lg transition-all flex items-center space-x-2"
              >
                <FaCheckCircle />
                <span>Approve Edit</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminFeeApprovalModal;

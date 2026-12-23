import React, { useState, useEffect } from 'react';
import { authAPI } from '../utils/api';
import toast from 'react-hot-toast';
import Loader from '../components/Loader';
import { 
  HiUser, 
  HiMail, 
  HiPhone, 
  HiBriefcase, 
  HiOfficeBuilding, 
  HiAcademicCap, 
  HiPencil, 
  HiSave, 
  HiX, 
  HiShieldCheck,
  HiCheckCircle
} from 'react-icons/hi';

const Profile = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: ''
  });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const response = await authAPI.getProfile();
      if (response.data?.success && response.data?.user) {
        const u = response.data.user;
        setProfile(u);
        setFormData({
          name: u.name || '',
          phone: u.phone || ''
        });
        
        // Also sync local storage so header / receipts get updated name
        try {
          const stored = localStorage.getItem('admin');
          if (stored) {
            const parsed = JSON.parse(stored);
            parsed.name = u.name || parsed.name;
            parsed.phone = u.phone || parsed.phone;
            localStorage.setItem('admin', JSON.stringify(parsed));
          }
        } catch (e) {
          // ignore
        }
      }
    } catch (error) {
      toast.error('Failed to load profile details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Name cannot be empty');
      return;
    }

    setSaving(true);
    try {
      const response = await authAPI.updateProfile(formData);
      if (response.data?.success) {
        toast.success('Profile updated successfully!');
        setProfile(response.data.user);
        setIsEditing(false);

        // Update localStorage
        try {
          const stored = localStorage.getItem('admin');
          if (stored) {
            const parsed = JSON.parse(stored);
            parsed.name = response.data.user.name;
            parsed.phone = response.data.user.phone;
            localStorage.setItem('admin', JSON.stringify(parsed));
          }
        } catch (e) {
          // ignore
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 flex items-center pr-6 pointer-events-none">
          <HiUser className="w-64 h-64 text-white" />
        </div>
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/20 border-4 border-white/40 flex items-center justify-center text-3xl font-black shadow-inner uppercase">
            {profile?.name ? profile.name.slice(0, 2) : 'AD'}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {profile?.name || 'Authorized User'}
              </h1>
              <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-semibold uppercase tracking-wider backdrop-blur-sm border border-white/30">
                {profile?.role?.replace('_', ' ') || 'Admin'}
              </span>
            </div>
            <p className="text-blue-100 flex items-center justify-center sm:justify-start gap-2 text-sm">
              <HiMail className="w-4 h-4 text-blue-200" />
              {profile?.email}
            </p>
            {profile?.phone && (
              <p className="text-blue-100 flex items-center justify-center sm:justify-start gap-2 text-sm">
                <HiPhone className="w-4 h-4 text-blue-200" />
                {profile.phone}
              </p>
            )}
          </div>
          <div className="sm:ml-auto mt-2 sm:mt-0">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white text-blue-800 rounded-xl font-semibold shadow hover:bg-blue-50 transition"
              >
                <HiPencil className="w-4 h-4" />
                Edit Profile
              </button>
            ) : (
              <button
                onClick={() => {
                  setIsEditing(false);
                  setFormData({ name: profile?.name || '', phone: profile?.phone || '' });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 text-white rounded-xl font-semibold hover:bg-white/30 transition border border-white/30"
              >
                <HiX className="w-4 h-4" />
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Editable Information */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <HiUser className="text-blue-600 w-5 h-5" />
              Personal & Account Details
            </h2>
            {isEditing && (
              <span className="text-xs bg-yellow-100 text-yellow-800 px-2.5 py-1 rounded-md font-medium">
                Editing Mode
              </span>
            )}
          </div>

          {!isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <span className="text-gray-500 block text-xs mb-1 font-medium">Full Name (Shown on Receipts)</span>
                <span className="font-semibold text-gray-800 text-base">{profile?.name || 'Not specified'}</span>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <span className="text-gray-500 block text-xs mb-1 font-medium">Contact Phone</span>
                <span className="font-semibold text-gray-800 text-base">{profile?.phone || 'Not provided'}</span>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <span className="text-gray-500 block text-xs mb-1 font-medium">Official Email Address</span>
                <span className="font-semibold text-gray-800 text-base">{profile?.email}</span>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <span className="text-gray-500 block text-xs mb-1 font-medium">Designation / Role</span>
                <span className="font-semibold text-gray-800 text-base capitalize">{profile?.role?.replace('_', ' ')}</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="Enter full name"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">This name will appear on printed fee receipts under "Authorised Signatory".</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter contact number"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-sm"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow disabled:opacity-50 transition text-sm"
                >
                  <HiSave className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {/* Department & Specialities Section */}
          <div className="border-t border-gray-100 pt-5 space-y-4">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <HiOfficeBuilding className="text-indigo-600 w-4 h-4" />
              Assigned Departments & Specialities
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Departments list */}
              <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                <div className="text-xs font-bold text-blue-900 mb-2 flex items-center gap-1.5">
                  <HiOfficeBuilding className="w-4 h-4 text-blue-700" />
                  Departments:
                </div>
                {profile?.departments && profile.departments.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.departments.map((d) => (
                      <span key={d._id || d.name} className="px-2.5 py-1 bg-white text-blue-800 rounded-lg text-xs font-medium border border-blue-200 shadow-sm">
                        {d.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-gray-500 italic">
                    {profile?.role === 'super_admin' ? 'All Departments (Full Access)' : 'No specific department assigned'}
                  </span>
                )}
              </div>

              {/* Specialities list */}
              <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
                <div className="text-xs font-bold text-indigo-900 mb-2 flex items-center gap-1.5">
                  <HiAcademicCap className="w-4 h-4 text-indigo-700" />
                  Specialities:
                </div>
                {profile?.specialities && profile.specialities.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.specialities.map((s) => (
                      <span key={s._id || s.name} className="px-2.5 py-1 bg-white text-indigo-800 rounded-lg text-xs font-medium border border-indigo-200 shadow-sm">
                        {s.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-gray-500 italic">
                    {profile?.role === 'super_admin' ? 'All Specialities (Full Access)' : 'No specific speciality assigned'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Roles & System Permissions */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <HiShieldCheck className="text-green-600 w-5 h-5" />
              Role & Permissions
            </h2>
          </div>

          <div className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
              <div>
                <div className="text-xs text-gray-500 font-medium">Account Role</div>
                <div className="font-bold text-gray-800 text-sm capitalize">{profile?.role?.replace('_', ' ')}</div>
              </div>
              <span className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-sm">
                ✓
              </span>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-bold text-gray-700 uppercase tracking-wider">Active Permissions:</div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <span className="text-gray-700 font-medium">Student Management</span>
                {profile?.role === 'super_admin' || profile?.permissions?.studentManagement ? (
                  <span className="text-green-600 font-bold flex items-center gap-1">
                    <HiCheckCircle className="w-4 h-4" /> Granted
                  </span>
                ) : (
                  <span className="text-red-500 font-medium">Denied</span>
                )}
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <span className="text-gray-700 font-medium">Fee Management</span>
                {profile?.role === 'super_admin' || profile?.permissions?.feeManagement ? (
                  <span className="text-green-600 font-bold flex items-center gap-1">
                    <HiCheckCircle className="w-4 h-4" /> Granted
                  </span>
                ) : (
                  <span className="text-red-500 font-medium">Denied</span>
                )}
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <span className="text-gray-700 font-medium">Receipt Generation</span>
                <span className="text-green-600 font-bold flex items-center gap-1">
                  <HiCheckCircle className="w-4 h-4" /> Enabled
                </span>
              </div>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200/60 text-xs text-amber-800 leading-relaxed">
              <strong>Receipt Notice:</strong> When you generate or print any fee receipt, your name <strong>({profile?.name || 'Admin'})</strong> is stamped as the authorised signatory and embedded into the verification QR scanner.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;

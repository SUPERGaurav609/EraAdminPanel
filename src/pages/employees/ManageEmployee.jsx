import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { employeeAPI, departmentAPI } from '../../utils/api';
import { HiArrowLeft, HiPlus, HiSearch, HiChevronLeft, HiChevronRight, HiPencil, HiX, HiChevronDown, HiEye, HiEyeOff } from 'react-icons/hi';

const ManageEmployee = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isDepartmentDropdownOpen, setIsDepartmentDropdownOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    departments: [],
    accessPermissions: []
  });
  const [studentSubPerms, setStudentSubPerms] = useState({
    view: true,
    create: true,
    edit: true,
    import: true,
    delete: false
  });
  const [feeSubPerms, setFeeSubPerms] = useState({
    view: true,
    pay: true,
    print: true,
    create: true,
    edit: true,
    delete: false
  });

  const toggleStudentSubPerm = (key) => {
    setStudentSubPerms(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleFeeSubPerm = (key) => {
    setFeeSubPerms(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectAllStudent = (select) => {
    setStudentSubPerms({
      view: select,
      create: select,
      edit: select,
      import: select,
      delete: select
    });
  };

  const handleSelectAllFee = (select) => {
    setFeeSubPerms({
      view: select,
      pay: select,
      print: select,
      create: select,
      edit: select,
      delete: select
    });
  };

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
  }, []);

  useEffect(() => {
    filterEmployees();
  }, [employees, searchTerm, departmentFilter]);

  const fetchEmployees = async () => {
    try {
      const response = await employeeAPI.getAll();
      setEmployees(response.data.data || []);
    } catch (error) {
      setEmployees([]);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await departmentAPI.getAll();
      setDepartments(response.data.data || []);
    } catch (error) {
      // Handle error silently
    }
  };

  const getDepartmentName = (dept) => {
    if (!dept) return 'N/A';
    if (typeof dept === 'string') {
      const found = departments.find(d => d._id === dept);
      return found ? found.name : dept;
    }
    if (typeof dept === 'object' && dept.name) {
      return dept.name;
    }
    return 'N/A';
  };

  const filterEmployees = () => {
    let filtered = employees;

    if (searchTerm) {
      filtered = filtered.filter(emp => 
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (departmentFilter) {
      filtered = filtered.filter(emp => 
        emp.departments && emp.departments.includes(departmentFilter)
      );
    }

    setFilteredEmployees(filtered);
    setCurrentPage(1);
  };

  const handleEdit = (employee) => {
    setEditingEmployee(employee);
    
    // Map permissions to accessPermissions format for form
    const accessPermissions = [];
    if (employee.permissions?.studentManagement) {
      accessPermissions.push('students');
    }
    if (employee.permissions?.feeManagement) {
      accessPermissions.push('fees');
    }

    const defaultStudentPerms = {
      view: employee.permissions?.studentManagement ?? true,
      create: employee.permissions?.studentManagement ?? true,
      edit: employee.permissions?.studentManagement ?? true,
      import: employee.permissions?.studentManagement ?? true,
      delete: false
    };

    const defaultFeePerms = {
      view: employee.permissions?.feeManagement ?? true,
      pay: employee.permissions?.feeManagement ?? true,
      print: employee.permissions?.feeManagement ?? true,
      create: employee.permissions?.feeManagement ?? true,
      edit: employee.permissions?.feeManagement ?? true,
      delete: false
    };

    setStudentSubPerms({
      ...defaultStudentPerms,
      ...(employee.permissions?.students || {})
    });

    setFeeSubPerms({
      ...defaultFeePerms,
      ...(employee.permissions?.fees || {})
    });
    
    setFormData({
      name: employee.name || '',
      email: employee.email || '',
      password: '',
      departments: employee.departments || [],
      accessPermissions: accessPermissions
    });
    setIsEditModalOpen(true);
  };

  const handleToggleStatus = async (employee) => {
    const nextStatus = !employee.isActive;
    try {
      await employeeAPI.updateStatus(employee._id, nextStatus);
      toast.success(`Employee ${nextStatus ? 'activated' : 'deactivated'}`);
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update employee status');
    }
  };

  const handleDepartmentToggle = (deptId) => {
    if (formData.departments.includes(deptId)) {
      setFormData({
        ...formData,
        departments: formData.departments.filter(item => item !== deptId)
      });
    } else {
      setFormData({
        ...formData,
        departments: [...formData.departments, deptId]
      });
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Map accessPermissions back to permissions format for backend
      const permissions = {
        studentManagement: formData.accessPermissions.includes('students'),
        feeManagement: formData.accessPermissions.includes('fees'),
        students: studentSubPerms,
        fees: feeSubPerms
      };
      
      const updateData = {
        name: formData.name,
        email: formData.email,
        departments: formData.departments,
        permissions: permissions
      };

      if (formData.password) {
        updateData.password = formData.password;
      }

      await employeeAPI.update(editingEmployee._id, updateData);
      toast.success('Employee updated successfully!');
      setIsEditModalOpen(false);
      setEditingEmployee(null);
      setFormData({ name: '', email: '', password: '', departments: [], accessPermissions: [] });
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update employee');
    } finally {
      setLoading(false);
    }
  };

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentEmployees = filteredEmployees.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/dashboard')}
          className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 flex items-center space-x-2"
        >
          <HiArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h1 className="text-3xl font-bold text-gray-900">Manage Employees</h1>
        <button
          onClick={() => navigate('/settings/add-employee')}
          className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center space-x-2"
        >
          <HiPlus className="w-4 h-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <HiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="md:w-48">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Departments</option>
              {departments.map(dept => (
                <option key={dept._id} value={dept._id}>{dept.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-900">
            Employees ({filteredEmployees.length})
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Departments
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Access Permissions
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date Added
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentEmployees.length > 0 ? (
                currentEmployees.map((employee, index) => (
                  <tr key={employee._id || index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {employee.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {employee.email}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      <div className="flex flex-wrap gap-1">
                        {employee.departments && employee.departments.length > 0 ? (
                          employee.departments.map((dept, idx) => {
                            const deptName = getDepartmentName(dept);
                            return (
                              <span key={idx} className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                                {deptName}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-gray-400">No Departments</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      <div className="flex flex-wrap gap-1">
                        {employee.permissions ? (
                          Object.entries(employee.permissions)
                            .filter(([key, value]) => value === true)
                            .map(([key, value], idx) => (
                              <span key={idx} className="inline-flex items-center px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                                {key === 'studentManagement' ? 'Students' : key === 'feeManagement' ? 'Fees' : key}
                              </span>
                            ))
                        ) : (
                          <span className="text-gray-400">No Permissions</span>
                        )}
                        {employee.permissions && Object.values(employee.permissions).every(val => val === false) && (
                          <span className="text-gray-400">No Permissions</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {employee.dateOfAdding ? new Date(employee.dateOfAdding).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${employee.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                        {employee.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(employee)}
                          className="bg-blue-500 text-white px-3 py-1 rounded-lg hover:bg-blue-600 flex items-center space-x-1"
                        ><HiPencil className="w-4 h-4" /><span>Edit</span></button>
                        <button
                          onClick={() => handleToggleStatus(employee)}
                          className={`${employee.isActive ? 'bg-amber-500 hover:bg-amber-600' : 'bg-green-600 hover:bg-green-700'} text-white px-3 py-1 rounded-lg`}
                        >{employee.isActive ? 'Deactivate' : 'Activate'}</button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-sm text-gray-500">
                    No employees found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6">
            <div className="text-sm text-gray-700">
              Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredEmployees.length)} of {filteredEmployees.length} results
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => paginate(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <HiChevronLeft className="w-4 h-4" />
              </button>
              {[...Array(totalPages)].map((_, index) => (
                <button
                  key={index + 1}
                  onClick={() => paginate(index + 1)}
                  className={`px-3 py-2 border rounded-lg ${
                    currentPage === index + 1
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {index + 1}
                </button>
              ))}
              <button
                onClick={() => paginate(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <HiChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Edit Employee</h2>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <HiX className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
{/* 
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">New Password (optional)</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Leave blank to keep current password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <HiEyeOff className="w-5 h-5" /> : <HiEye className="w-5 h-5" />}
                  </button>
                </div>
              </div> */}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Departments</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsDepartmentDropdownOpen(!isDepartmentDropdownOpen)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-left flex items-center justify-between"
                  >
                    <span className="text-sm text-gray-700">
                      {formData.departments.length > 0
                        ? `${formData.departments.length} department(s) selected`
                        : 'Select departments'
                      }
                    </span>
                    <HiChevronDown className={`w-4 h-4 transition-transform ${isDepartmentDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isDepartmentDropdownOpen && (
                    <div className="absolute z-10  w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {departments.map((dept) => (
                        <label key={dept._id} className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.departments.includes(dept._id)}
                            onChange={() => handleDepartmentToggle(dept._id)}
                            className="mr-2 focus:outline-none focus:ring-0"
                          />
                          <span className="text-sm">{dept.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {formData.departments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                        {formData.departments.map((deptId) => {
                          const deptName = getDepartmentName(deptId);
                          return (
                            <span key={deptId} className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                              {deptName}
                              <button
                                type="button"
                                onClick={() => handleDepartmentToggle(deptId)}
                                className="ml-1 text-blue-600 hover:text-blue-800"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Access Permissions & Privileges</label>
                <div className="space-y-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  
                  {/* Students Management */}
                  <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formData.accessPermissions.includes('students')}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({
                                ...formData,
                                accessPermissions: [...formData.accessPermissions, 'students']
                              });
                            } else {
                              setFormData({
                                ...formData,
                                accessPermissions: formData.accessPermissions.filter(item => item !== 'students')
                              });
                            }
                          }}
                          className="mr-3 w-4 h-4 text-blue-600 rounded focus:ring-0"
                        />
                        <span className="text-sm font-semibold text-gray-800">Students Management</span>
                      </label>
                      {formData.accessPermissions.includes('students') && (
                        <div className="flex items-center space-x-2 text-xs">
                          <button
                            type="button"
                            onClick={() => handleSelectAllStudent(true)}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Select All
                          </button>
                          <span className="text-gray-300">|</span>
                          <button
                            type="button"
                            onClick={() => handleSelectAllStudent(false)}
                            className="text-gray-500 hover:text-gray-700"
                          >
                            Deselect All
                          </button>
                        </div>
                      )}
                    </div>

                    {formData.accessPermissions.includes('students') && (
                      <div className="mt-3 pl-7 pr-2 pt-2 border-t border-gray-100 grid grid-cols-2 gap-2 text-xs">
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studentSubPerms.view}
                            onChange={() => toggleStudentSubPerm('view')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">View Students</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studentSubPerms.create}
                            onChange={() => toggleStudentSubPerm('create')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Add Student</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studentSubPerms.edit}
                            onChange={() => toggleStudentSubPerm('edit')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Edit Student</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studentSubPerms.import}
                            onChange={() => toggleStudentSubPerm('import')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Import Excel</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer text-red-600">
                          <input
                            type="checkbox"
                            checked={studentSubPerms.delete}
                            onChange={() => toggleStudentSubPerm('delete')}
                            className="rounded text-red-600 focus:ring-0"
                          />
                          <span className="font-medium">Delete Student</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Fee Management */}
                  <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formData.accessPermissions.includes('fees')}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({
                                ...formData,
                                accessPermissions: [...formData.accessPermissions, 'fees']
                              });
                            } else {
                              setFormData({
                                ...formData,
                                accessPermissions: formData.accessPermissions.filter(item => item !== 'fees')
                              });
                            }
                          }}
                          className="mr-3 w-4 h-4 text-blue-600 rounded focus:ring-0"
                        />
                        <span className="text-sm font-semibold text-gray-800">Fee Management</span>
                      </label>
                      {formData.accessPermissions.includes('fees') && (
                        <div className="flex items-center space-x-2 text-xs">
                          <button
                            type="button"
                            onClick={() => handleSelectAllFee(true)}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Select All
                          </button>
                          <span className="text-gray-300">|</span>
                          <button
                            type="button"
                            onClick={() => handleSelectAllFee(false)}
                            className="text-gray-500 hover:text-gray-700"
                          >
                            Deselect All
                          </button>
                        </div>
                      )}
                    </div>

                    {formData.accessPermissions.includes('fees') && (
                      <div className="mt-3 pl-7 pr-2 pt-2 border-t border-gray-100 grid grid-cols-2 gap-2 text-xs">
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.view}
                            onChange={() => toggleFeeSubPerm('view')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">View Fees</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.pay}
                            onChange={() => toggleFeeSubPerm('pay')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Collect / Pay Fee</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.print}
                            onChange={() => toggleFeeSubPerm('print')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Print Receipt</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.create}
                            onChange={() => toggleFeeSubPerm('create')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Create Fee Structure</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.edit}
                            onChange={() => toggleFeeSubPerm('edit')}
                            className="rounded text-blue-600 focus:ring-0"
                          />
                          <span className="text-gray-700">Edit Fee</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer text-red-600">
                          <input
                            type="checkbox"
                            checked={feeSubPerms.delete}
                            onChange={() => toggleFeeSubPerm('delete')}
                            className="rounded text-red-600 focus:ring-0"
                          />
                          <span className="font-medium">Delete Fee</span>
                        </label>
                      </div>
                    )}
                  </div>

                </div>
              </div>

              <div className="md:col-span-2 flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center space-x-2"
                >
                  {loading ? (
                    <span>Updating...</span>
                  ) : (
                    <>
                      <HiPencil className="w-4 h-4" />
                      <span>Update</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageEmployee;

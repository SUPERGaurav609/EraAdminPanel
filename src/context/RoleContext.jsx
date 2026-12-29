import React, { createContext, useContext, useState, useEffect } from 'react';

const RoleContext = createContext();

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within RoleProvider');
  }
  return context;
};

export const RoleProvider = ({ children }) => {
  const [userRole, setUserRole] = useState(null);
  const [permissions, setPermissions] = useState({});
  const [departments, setDepartments] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const updateRoleFromLogin = (userData) => {
    // console.log('Updating role from login:', userData);
    const role = userData.role || (userData.email?.includes('admin') ? 'super_admin' : 'employee');
    setUserRole(role);
    setPermissions(userData.permissions || {});
    setDepartments(userData.departments || []);
    setIsLoaded(true);
    
    // Also save to localStorage for refresh persistence
    localStorage.setItem('admin', JSON.stringify({ ...userData, role }));
  };

  useEffect(() => {
    // Get role from localStorage first, then token
    const userData = localStorage.getItem('admin');
    const token = localStorage.getItem('authToken');
    
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        // console.log('Loading user from localStorage:', parsedUser);
        const role = parsedUser.role || (parsedUser.email?.includes('admin') ? 'super_admin' : 'employee');
        setUserRole(role);
        setPermissions(parsedUser.permissions || {});
        setDepartments(parsedUser.departments || []);
        setIsLoaded(true);
        return;
      } catch (error) {
        // console.error('Error parsing user data from localStorage:', error);
      }
    }
    
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        // console.log('Token payload:', payload);
        
        setUserRole(payload.role || 'super_admin');
        
        if (payload.permissions) {
          setPermissions(payload.permissions);
        } else {
          fetchUserData(token);
        }
        
        setDepartments(payload.departments || []);
      } catch (error) {
        // console.error('Token decode error:', error);
        fetchUserData(token);
      }
    } else {
      setUserRole(null);
      setPermissions({});
      setDepartments([]);
    }
    setIsLoaded(true);
  }, []);

  const fetchUserData = async (token) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'https://erabackend.onrender.com/api'}/auth/me`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        // console.log('Fetched user data:', data);
        setUserRole(data.role || 'super_admin');
        setPermissions(data.permissions || { studentManagement: true, feeManagement: true });
        setDepartments(data.departments || []);
      } else {
        // console.log('API call failed, using fallback');
        // Fallback for existing tokens
        setUserRole('super_admin');
        setPermissions({ studentManagement: true, feeManagement: true });
        setDepartments([]);
      }
    } catch (error) {
      // console.error('Fetch user data error:', error);
      // Fallback for existing tokens
      setUserRole('super_admin');
      setPermissions({ studentManagement: true, feeManagement: true });
      setDepartments([]);
    }
  };

  const hasPermission = (permission) => {
    // Check if user is super admin (super_admin has all permissions, normal employee does not)
    if (userRole === 'super_admin') return true;
    if (!permissions) return false;
    
    // Check dot notation like 'students.create' or 'fees.pay' or 'students.edit'
    if (permission.includes('.')) {
      const [moduleKey, actionKey] = permission.split('.');
      if (permissions[moduleKey] && permissions[moduleKey][actionKey] !== undefined) {
        return permissions[moduleKey][actionKey] === true;
      }
      return false;
    }

    // Map old permission names to new ones
    const permissionMap = {
      'student': 'studentManagement',
      'fee': 'feeManagement'
    };
    
    const actualPermission = permissionMap[permission] || permission;
    return permissions[actualPermission] === true;
  };

  const canAccessDepartment = (departmentId) => {
    if (userRole === 'super_admin') return true;
    return departments.some(dep => dep._id === departmentId);
  };

  const isSuperAdmin = () => {
    return userRole === 'super_admin' && !localStorage.getItem('admin')?.includes('"role":"employee"');
  };

  return (
    <RoleContext.Provider value={{
      userRole,
      permissions,
      departments,
      hasPermission,
      canAccessDepartment,
      isSuperAdmin,
      setUserRole,
      setPermissions,
      setDepartments,
      updateRoleFromLogin,
      isLoaded
    }}>
      {children}
    </RoleContext.Provider>
  );
};
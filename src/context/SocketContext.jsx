import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useRole } from './RoleContext';

const SocketContext = createContext(null);

export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const { admin } = useAuth();
  const { userRole } = useRole();
  const socketRef = useRef(null);

  useEffect(() => {
    // Determine backend socket url from environment or default to localhost:5000
    const apiUrl = import.meta.env.VITE_API_BASE_URL || 'https://erabackend.onrender.com/api';
    const socketUrl = apiUrl.replace(/\/api\/?$/, '');

    const newSocket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    newSocket.on('connect', () => {
      // console.log('Socket connected to server:', newSocket.id);
      setIsConnected(true);

      // Register client role & ID
      const user = admin || JSON.parse(localStorage.getItem('admin') || '{}');
      const role = userRole || user.role || 'super_admin';
      const userId = user._id || user.id;
      const name = user.name;

      if (userId || role) {
        newSocket.emit('register', { role, userId, name });
      }
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Re-register if user login/role changes
  useEffect(() => {
    if (socket && isConnected) {
      const user = admin || JSON.parse(localStorage.getItem('admin') || '{}');
      const role = userRole || user.role || 'super_admin';
      const userId = user._id || user.id;
      const name = user.name;

      if (userId || role) {
        socket.emit('register', { role, userId, name });
      }
    }
  }, [admin, userRole, socket, isConnected]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

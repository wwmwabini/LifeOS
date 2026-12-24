import React from 'react';
import { AuthProvider } from '../contexts/AuthContext';

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return <AuthProvider>{children}</AuthProvider>;
};

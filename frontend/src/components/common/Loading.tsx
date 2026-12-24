import React from 'react';

interface LoadingProps {
  label?: string;
}

export const Loading: React.FC<LoadingProps> = ({ label = 'Loading workspace...' }) => {
  return (
    <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
      <div className="w-6 h-6 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-indigo-600 dark:border-t-indigo-400 animate-spin" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
};

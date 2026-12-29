import React from 'react';

export const LoadingOverlay: React.FC = () => {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-surface/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border border-late border-t-transparent rounded-md animate-spin"></div>
        <p className="text-late-text font-bold text-sm tracking-wider ">Loading UKADA...</p>
      </div>
    </div>
  );
};

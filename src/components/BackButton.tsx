import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface BackButtonProps {
  fallbackTo?: string;
  label?: string;
  variant?: 'light' | 'dark';
  className?: string;
  onClick?: () => void;
}

export const BackButton: React.FC<BackButtonProps> = ({
  fallbackTo = '/accueil',
  label = 'Retour',
  variant = 'light',
  className,
  onClick,
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }

    const historyIdx =
      typeof window !== 'undefined' &&
      window.history.state &&
      typeof window.history.state.idx === 'number'
        ? window.history.state.idx
        : 0;

    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      className={cn(
        'group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer select-none shrink-0',
        variant === 'light'
          ? 'bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/90 shadow-xs'
          : 'bg-slate-800/80 hover:bg-slate-700/90 active:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/80',
        className
      )}
    >
      <ArrowLeft
        size={15}
        className="shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
      />
      <span>{label}</span>
    </button>
  );
};

export default BackButton;

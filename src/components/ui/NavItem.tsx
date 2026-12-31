
import React from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';

interface NavItemProps {
  id: string;
  icon: LucideIcon;
  label?: string;
  isActive: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
  badge?: string;
  className?: string;
  showLabel?: boolean;
}

export const NavItem: React.FC<NavItemProps> = ({
  id,
  icon: Icon,
  label,
  isActive,
  onClick,
  onMouseEnter,
  badge,
  className = '',
  showLabel = false
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      aria-label={label || id}
      aria-current={isActive ? "page" : undefined}
      className={`relative flex min-h-11 min-w-11 flex-col items-center justify-center rounded-xl transition-all p-1 min-[370px]:p-2 sm:p-3 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${className}`}
    >
      <div className="relative">
        <Icon
          size={18}
          aria-hidden="true"
          className={`transition-all duration-400 ${
            isActive ? 'text-blue-700 scale-110 drop-shadow-[0_2px_8px_rgba(22,115,233,0.24)]' : 'text-slate-600 group-hover:text-slate-900 group-active:scale-95'
          }`}
        />
        {badge && (
          <span className="absolute -top-1.5 -right-2 bg-indigo-700 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-tighter shadow-sm">
            {badge}
          </span>
        )}
      </div>

      {showLabel && label && (
        <span
          className={`text-[9px] min-[370px]:text-[10px] font-bold uppercase tracking-[-0.055em] min-[370px]:tracking-tight mt-1 transition-colors leading-none whitespace-nowrap text-center ${
            isActive ? 'text-blue-700' : 'text-slate-600 group-hover:text-slate-900'
          }`}
        >
          {label}
        </span>
      )}

      {isActive && (
        <motion.div
          layoutId="nav-dot"
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-blue-700 rounded-full"
        />
      )}
    </button>
  );
};

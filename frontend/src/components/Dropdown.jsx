import React, { useState, useRef, useEffect } from 'react';

export default function Dropdown({
  trigger,
  children,
  align = 'left',
  position = 'bottom',
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const alignmentClasses = {
    left: 'left-0',
    right: 'right-0',
    center: 'left-1/2 -translate-x-1/2'
  };

  const positionClasses = {
    bottom: 'mt-2',
    top: 'bottom-full mb-2'
  };

  return (
    <div ref={dropdownRef} className="relative inline-block">
      <div onClick={() => setIsOpen(!isOpen)}>
        {trigger}
      </div>

      {isOpen && (
        <div
          className={`
            absolute z-50 w-56 rounded-lg shadow-lg
            bg-white dark:bg-gray-800
            border border-gray-200 dark:border-gray-700
            py-1 animate-fadeIn
            ${positionClasses[position]}
            ${alignmentClasses[align]}
            ${className}
          `}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({ onClick, children, icon, variant = 'default' }) {
  const variants = {
    default: 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700',
    danger: 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20',
  };

  return (
    <button
      onClick={onClick}
      className={`
        w-full px-4 py-2 text-sm text-left flex items-center gap-2
        transition-colors duration-150
        ${variants[variant]}
      `}
    >
      {icon && <span className="w-4 h-4">{icon}</span>}
      {children}
    </button>
  );
}

export function DropdownDivider() {
  return <hr className="my-1 border-gray-200 dark:border-gray-700" />;
}

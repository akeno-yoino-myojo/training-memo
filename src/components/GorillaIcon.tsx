import React from 'react';

interface GorillaIconProps {
  className?: string;
  inverted?: boolean;
  showBg?: boolean;
}

export const GorillaIcon: React.FC<GorillaIconProps> = ({
  className = 'w-7 h-7',
  inverted = false,
  showBg = false,
}) => {
  const base = import.meta.env.BASE_URL || '/';
  const src = `${base}${inverted ? 'gorilla-logo-inverted.png' : 'gorilla-logo.png'}`;

  return (
    <img
      src={src}
      alt="Training MEMO ロゴ"
      className={`${className} object-contain select-none ${
        showBg
          ? inverted
            ? 'bg-[#111827] rounded-2xl p-1'
            : 'bg-white rounded-2xl p-1'
          : ''
      }`}
      draggable={false}
    />
  );
};

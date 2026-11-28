import React from 'react';

export default function RiskMeter({ score = 0, size = 128, label }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#10b981';
  let textColor = 'text-emerald-600';
  let riskText = 'Low Risk';

  if (clamped > 75) {
    strokeColor = '#e11d48';
    textColor = 'text-rose-600';
    riskText = 'Critical Risk';
  } else if (clamped > 50) {
    strokeColor = '#ea580c';
    textColor = 'text-orange-600';
    riskText = 'High Risk';
  } else if (clamped > 25) {
    strokeColor = '#d97706';
    textColor = 'text-amber-600';
    riskText = 'Medium Risk';
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="transform -rotate-90" width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            fill="transparent"
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-2xl font-extrabold ${textColor}`}>{clamped}</span>
          <span className="text-[10px] uppercase tracking-wider text-slate-400">/ 100</span>
        </div>
      </div>
      <span className={`mt-2 text-xs font-semibold ${textColor}`}>{label || riskText}</span>
    </div>
  );
}

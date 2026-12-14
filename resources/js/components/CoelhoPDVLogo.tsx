import React from 'react';

interface CoelhoPDVLogoProps {
    className?: string;
    iconClassName?: string;
    showText?: boolean;
    textClassName?: string;
    subtitle?: string;
}

export default function CoelhoPDVLogo({
    className = 'flex items-center gap-2.5',
    iconClassName = 'w-9 h-9',
    showText = false,
    textClassName = 'font-bold text-lg tracking-tight text-slate-900',
    subtitle,
}: CoelhoPDVLogoProps) {
    return (
        <div className={className}>
            <img
                src="/images/coelhopdv.png"
                alt="CoelhoPDV Logo"
                className={`${iconClassName} object-contain`}
            />

            {showText && (
                <div className="flex flex-col leading-none">
                    <span className={textClassName}>
                        Coelho<span className="text-violet-600">PDV</span>
                    </span>
                    {subtitle && (
                        <span className="text-[10px] font-medium text-slate-400 mt-0.5">
                            {subtitle}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

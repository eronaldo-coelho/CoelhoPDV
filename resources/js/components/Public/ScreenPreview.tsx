import type { ReactNode } from 'react';

interface ScreenPreviewProps {
    src: string;
    alt: string;
    title?: string;
    caption?: string;
    device?: 'desktop' | 'phone';
    priority?: boolean;
    className?: string;
    children?: ReactNode;
}

export default function ScreenPreview({
    src,
    alt,
    title,
    caption,
    device = 'desktop',
    priority = false,
    className = '',
    children,
}: ScreenPreviewProps) {
    return (
        <figure className={`min-w-0 ${className}`}>
            <div
                className={`relative overflow-hidden border border-white/70 bg-[#f7f4fc] shadow-[0_30px_90px_-42px_rgba(47,25,82,0.48)] ring-1 ring-violet-950/5 ${
                    device === 'phone'
                        ? 'mx-auto max-w-[19rem] rounded-[2rem] p-2'
                        : 'rounded-2xl p-2 sm:rounded-[1.65rem] sm:p-3'
                }`}
            >
                <img
                    src={src}
                    alt={alt}
                    loading={priority ? 'eager' : 'lazy'}
                    fetchPriority={priority ? 'high' : 'auto'}
                    decoding="async"
                    className={`block h-auto w-full ${device === 'phone' ? 'rounded-[1.35rem]' : 'rounded-xl'}`}
                />
                {children}
            </div>
            {(title || caption) && (
                <figcaption className="mt-4 flex flex-col gap-1 px-1 sm:flex-row sm:items-baseline sm:justify-between">
                    {title && <span className="text-sm font-semibold text-slate-900">{title}</span>}
                    {caption && <span className="text-xs leading-relaxed text-slate-500">{caption}</span>}
                </figcaption>
            )}
        </figure>
    );
}

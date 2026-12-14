import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';

interface SuccessSavedModalProps {
    open: boolean;
    onClose: () => void;
}

const CLOSE_ANIMATION_MS = 150;
const VISIBLE_DURATION_MS = 3000 - CLOSE_ANIMATION_MS;

export default function SuccessSavedModal({ open, onClose }: SuccessSavedModalProps) {
    const [closing, setClosing] = useState(false);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const closeTimerRef = useRef<number | null>(null);
    const isClosingRef = useRef(false);

    const triggerClose = useCallback(() => {
        if (isClosingRef.current) return;
        isClosingRef.current = true;
        setClosing(true);

        closeTimerRef.current = window.setTimeout(() => {
            onCloseRef.current();
        }, CLOSE_ANIMATION_MS);
    }, []);

    useEffect(() => {
        if (!open) {
            setClosing(false);
            isClosingRef.current = false;
            return;
        }

        isClosingRef.current = false;
        setClosing(false);

        const autoCloseTimer = window.setTimeout(() => {
            triggerClose();
        }, VISIBLE_DURATION_MS);

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                triggerClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.clearTimeout(autoCloseTimer);
            if (closeTimerRef.current !== null) {
                window.clearTimeout(closeTimerRef.current);
                closeTimerRef.current = null;
            }
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, triggerClose]);

    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-saved-modal-title"
            className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-xs ${
                closing ? 'coelho-saved-backdrop-out' : 'coelho-saved-backdrop-in'
            }`}
            onClick={triggerClose}
        >
            <div
                className={`relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-7 text-center shadow-2xl border border-slate-100 ring-1 ring-black/5 ${
                    closing ? 'coelho-saved-card-out' : 'coelho-saved-card-in'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={triggerClose}
                    aria-label="Fechar"
                    className="absolute top-3.5 right-3.5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                    <X className="w-4 h-4" />
                </button>

                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
                        <AlertCircle className="w-7 h-7" />
                    </div>
                </div>

                <h3
                    id="success-saved-modal-title"
                    className="text-xl font-extrabold tracking-tight text-slate-900"
                >
                    Salvo com sucesso!
                </h3>

                <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-100">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                        style={{
                            animation: `coelhoSavedProgress ${VISIBLE_DURATION_MS}ms linear forwards`,
                        }}
                    />
                </div>
            </div>

            <style>{`
                @keyframes coelhoSavedProgress {
                    from { width: 100%; }
                    to { width: 0%; }
                }
                @keyframes coelhoSavedBackdropIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes coelhoSavedBackdropOut {
                    from { opacity: 1; }
                    to { opacity: 0; }
                }
                @keyframes coelhoSavedCardIn {
                    from { opacity: 0; transform: scale(0.95); }
                    to { opacity: 1; transform: scale(1); }
                }
                @keyframes coelhoSavedCardOut {
                    from { opacity: 1; transform: scale(1); }
                    to { opacity: 0; transform: scale(0.95); }
                }
                .coelho-saved-backdrop-in {
                    animation: coelhoSavedBackdropIn 150ms ease-out forwards;
                }
                .coelho-saved-backdrop-out {
                    animation: coelhoSavedBackdropOut ${CLOSE_ANIMATION_MS}ms ease-out forwards;
                }
                .coelho-saved-card-in {
                    animation: coelhoSavedCardIn 150ms ease-out forwards;
                }
                .coelho-saved-card-out {
                    animation: coelhoSavedCardOut ${CLOSE_ANIMATION_MS}ms ease-out forwards;
                }
            `}</style>
        </div>
    );
}

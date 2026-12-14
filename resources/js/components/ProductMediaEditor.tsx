import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, GripVertical, ImagePlus, Star, Trash2, Upload, X } from 'lucide-react';

export interface ExistingProductImage {
    id: number | null;
    image_url: string;
    legacy?: boolean;
}

interface PhotoItem {
    key: string;
    url: string;
    id: number | null;
    legacy: boolean;
    file: File | null;
}

export interface ProductMediaData {
    images: File[];
    imageOrder: string[];
    removeImages: boolean;
    video: File | null;
    removeVideo: boolean;
}

interface ProductMediaEditorProps {
    existingImages?: ExistingProductImage[];
    existingVideoUrl?: string | null;
    onChange: (media: ProductMediaData) => void;
}

export default function ProductMediaEditor({
    existingImages = [],
    existingVideoUrl,
    onChange,
}: ProductMediaEditorProps) {
    const [items, setItems] = useState<PhotoItem[]>(() =>
        existingImages.map((image, index) => ({
            key: image.legacy ? 'legacy' : `existing-${image.id}-${index}`,
            url: image.image_url,
            id: image.id,
            legacy: Boolean(image.legacy),
            file: null,
        }))
    );
    const [videoUrl, setVideoUrl] = useState<string | null>(existingVideoUrl || null);
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [removeVideo, setRemoveVideo] = useState(false);
    const [draggedKey, setDraggedKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const imageCountLabel = useMemo(() => `${items.length}/5 fotos`, [items.length]);

    useEffect(() => {
        const files = items.flatMap((item) => (item.file ? [item.file] : []));
        let nextFileIndex = 0;
        const imageOrder = items.map((item) => {
            if (item.file) {
                return `new:${nextFileIndex++}`;
            }
            return item.legacy ? 'existing:legacy' : `existing:${item.id}`;
        });

        onChange({
            images: files,
            imageOrder,
            removeImages: items.length === 0 && existingImages.length > 0,
            video: videoFile,
            removeVideo,
        });
    }, [items, videoFile, removeVideo, existingImages.length, onChange]);

    useEffect(() => () => {
        items.forEach((item) => {
            if (item.file && item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
        });
        if (videoFile && videoUrl?.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
    }, []);

    const reorder = (sourceKey: string, targetKey: string) => {
        if (sourceKey === targetKey) return;
        setItems((current) => {
            const from = current.findIndex((item) => item.key === sourceKey);
            const to = current.findIndex((item) => item.key === targetKey);
            if (from < 0 || to < 0) return current;
            const next = [...current];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
    };

    const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        setError(null);
        const invalid = files.find((file) => !file.type.startsWith('image/') || file.size > 4 * 1024 * 1024);
        if (invalid) {
            setError('Use fotos JPG, PNG ou WEBP com até 4 MB cada.');
            return;
        }
        if (items.length + files.length > 5) {
            setError('Cada produto pode ter no máximo 5 fotos.');
            return;
        }

        setItems((current) => [
            ...current,
            ...files.map((file) => ({
                key: `file-${crypto.randomUUID()}`,
                url: URL.createObjectURL(file),
                id: null,
                legacy: false,
                file,
            })),
        ]);
    };

    const removePhoto = (key: string) => {
        setItems((current) => {
            const removed = current.find((item) => item.key === key);
            if (removed?.file && removed.url.startsWith('blob:')) URL.revokeObjectURL(removed.url);
            return current.filter((item) => item.key !== key);
        });
    };

    const chooseVideo = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] || null;
        event.target.value = '';
        setError(null);
        const extension = file?.name.split('.').pop()?.toLowerCase();
        const supportedMimeTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
        const supportedExtensions = ['mp4', 'webm', 'mov'];
        const hasSupportedFormat = Boolean(
            file && (supportedMimeTypes.includes(file.type) || supportedExtensions.includes(extension || ''))
        );
        if (file && (!hasSupportedFormat || file.size > 50 * 1024 * 1024)) {
            setError('Use um vídeo MP4, WebM ou MOV com até 50 MB.');
            return;
        }
        if (videoUrl?.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
        setVideoFile(file);
        setVideoUrl(file ? URL.createObjectURL(file) : null);
        setRemoveVideo(false);
    };

    const clearVideo = () => {
        if (videoUrl?.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
        setVideoFile(null);
        setVideoUrl(null);
        setRemoveVideo(Boolean(existingVideoUrl));
    };

    return (
        <section className="md:col-span-2 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/80 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-sm font-extrabold text-slate-800">Fotos e vídeo do produto</h3>
                    <p className="mt-1 text-xs text-slate-500">Arraste para ordenar. A primeira foto será usada no PDV e nos cards do cardápio.</p>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700">{imageCountLabel}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <AnimatePresence initial={false}>
                    {items.map((item, index) => (
                        <motion.div
                            key={item.key}
                            layout
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.85 }}
                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                            draggable
                            onDragStart={() => setDraggedKey(item.key)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={() => {
                                if (draggedKey) reorder(draggedKey, item.key);
                                setDraggedKey(null);
                            }}
                            onDragEnd={() => setDraggedKey(null)}
                            className={`group relative aspect-square overflow-hidden rounded-xl border bg-white shadow-sm transition ${draggedKey === item.key ? 'opacity-40' : 'hover:-translate-y-0.5 hover:shadow-md'} ${index === 0 ? 'border-blue-400 ring-2 ring-blue-500/15' : 'border-slate-200'}`}
                        >
                            <img src={item.url} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
                            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
                                <GripVertical className="h-3 w-3" /> {index + 1}
                            </span>
                            {index === 0 && (
                                <span className="absolute bottom-2 left-2 rounded-full bg-blue-600 px-2 py-1 text-[10px] font-bold text-white">Principal</span>
                            )}
                            {index > 0 && (
                                <button type="button" onClick={() => reorder(item.key, items[0].key)} className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-slate-700 shadow hover:text-blue-700">
                                    <Star className="h-3 w-3" /> Usar primeiro
                                </button>
                            )}
                            <button type="button" onClick={() => removePhoto(item.key)} aria-label={`Remover foto ${index + 1}`} className="absolute right-2 top-2 rounded-full bg-rose-600 p-1.5 text-white shadow transition hover:scale-105 hover:bg-rose-700">
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>

                {items.length < 5 && (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white/70 text-slate-500 transition hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700">
                        <ImagePlus className="h-6 w-6" />
                        <span className="text-center text-xs font-bold">Adicionar fotos</span>
                        <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={addPhotos} className="sr-only" />
                    </label>
                )}
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-500">
                        {videoUrl ? <video src={videoUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" /> : <Film className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800">Vídeo de apresentação</p>
                        <p className="truncate text-[11px] text-slate-500">{videoFile?.name || (videoUrl ? 'Vídeo cadastrado' : 'MP4, WebM ou MOV · até 50 MB')}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700">
                        <Upload className="h-3.5 w-3.5" /> {videoUrl ? 'Trocar vídeo' : 'Enviar vídeo'}
                        <input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" onChange={chooseVideo} className="sr-only" />
                    </label>
                    {videoUrl && (
                        <button type="button" onClick={clearVideo} aria-label="Remover vídeo" className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50">
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
        </section>
    );
}
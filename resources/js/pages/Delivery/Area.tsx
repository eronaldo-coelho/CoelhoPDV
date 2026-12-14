import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    MapPin,
    Plus,
    Search,
    Trash2,
    Navigation,
    Calculator,
    AlertCircle,
    X,
} from 'lucide-react';

interface NeighborhoodFee {
    neighborhood: string;
    fee: number;
}

interface DeliveryConfig {
    latitude: number | null;
    longitude: number | null;
    max_radius_km: number;
    price_per_km: number;
    neighborhood_fees: NeighborhoodFee[];
}

interface Props {
    storeAddress: string;
    deliveryConfig: DeliveryConfig;
}

declare global {
    interface Window {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        L: any;
    }
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function DeliveryArea({ storeAddress, deliveryConfig }: Props) {
    const primary = 'var(--brand-primary)';

    const [lat, setLat] = useState<number>(deliveryConfig.latitude ?? -23.55052);
    const [lng, setLng] = useState<number>(deliveryConfig.longitude ?? -46.633308);
    const [hasCoords, setHasCoords] = useState<boolean>(
        deliveryConfig.latitude !== null && deliveryConfig.longitude !== null
    );
    const [maxRadiusKm, setMaxRadiusKm] = useState<string>(
        String(deliveryConfig.max_radius_km ?? 10)
    );
    const [pricePerKm, setPricePerKm] = useState<string>(
        String(deliveryConfig.price_per_km ?? 2)
    );
    const [neighborhoodFees, setNeighborhoodFees] = useState<NeighborhoodFee[]>(
        deliveryConfig.neighborhood_fees ?? []
    );

    const [newNeighborhood, setNewNeighborhood] = useState('');
    const [newFee, setNewFee] = useState('');
    const [neighborhoodFilter, setNeighborhoodFilter] = useState('');

    const [searchAddr, setSearchAddr] = useState(storeAddress || '');
    const [searching, setSearching] = useState(false);
    const [geoError, setGeoError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    // Simulador rápido de frete por km
    const [simKm, setSimKm] = useState<string>('3');

    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapRef = useRef<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const markerRef = useRef<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const circleRef = useRef<any>(null);
    const neighborhoodInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const initMap = () => {
            if (!mapContainerRef.current || mapRef.current || !window.L) return;
            const L = window.L;

            const map = L.map(mapContainerRef.current).setView([lat, lng], hasCoords ? 14 : 12);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
            }).addTo(map);

            const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
            const radiusMeters = (parseFloat(maxRadiusKm) || 10) * 1000;
            const circle = L.circle([lat, lng], {
                color: primary,
                fillColor: primary,
                fillOpacity: 0.15,
                radius: radiusMeters,
            }).addTo(map);

            marker.on('dragend', () => {
                const pos = marker.getLatLng();
                setLat(pos.lat);
                setLng(pos.lng);
                setHasCoords(true);
            });

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            map.on('click', (e: any) => {
                setLat(e.latlng.lat);
                setLng(e.latlng.lng);
                setHasCoords(true);
            });

            mapRef.current = map;
            markerRef.current = marker;
            circleRef.current = circle;
        };

        if (window.L) {
            initMap();
        } else {
            if (!document.getElementById('leaflet-css')) {
                const link = document.createElement('link');
                link.id = 'leaflet-css';
                link.rel = 'stylesheet';
                link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
                document.head.appendChild(link);
            }

            const existingScript = document.querySelector(
                'script[src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"]'
            ) as HTMLScriptElement | null;

            if (existingScript) {
                existingScript.addEventListener('load', initMap);
            } else {
                const script = document.createElement('script');
                script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
                script.async = true;
                script.onload = initMap;
                document.body.appendChild(script);
            }
        }

        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!mapRef.current || !markerRef.current || !circleRef.current) return;
        markerRef.current.setLatLng([lat, lng]);
        circleRef.current.setLatLng([lat, lng]);
        circleRef.current.setRadius((parseFloat(maxRadiusKm) || 1) * 1000);
        circleRef.current.setStyle({
            color: primary,
            fillColor: primary,
        });
        mapRef.current.panTo([lat, lng]);
    }, [lat, lng, maxRadiusKm, primary]);

    const geocodeAddress = async () => {
        const query = searchAddr.trim();
        if (!query || searching) return;
        setSearching(true);
        setGeoError(null);
        try {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(
                    query
                )}`
            );
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                setLat(parseFloat(data[0].lat));
                setLng(parseFloat(data[0].lon));
                setHasCoords(true);
            } else {
                setGeoError(
                    'Endereço não encontrado no mapa. Tente informar rua, número e cidade ou clique no mapa.'
                );
            }
        } catch {
            setGeoError('Falha ao consultar o mapa. Você pode clicar diretamente no ponto da loja.');
        } finally {
            setSearching(false);
        }
    };

    const addNeighborhood = () => {
        const name = newNeighborhood.trim();
        const feeVal = parseFloat(newFee || '0');
        if (!name || Number.isNaN(feeVal) || feeVal < 0) return;

        setNeighborhoodFees((prev) => {
            const withoutDup = prev.filter(
                (n) => n.neighborhood.toLowerCase() !== name.toLowerCase()
            );
            return [...withoutDup, { neighborhood: name, fee: feeVal }];
        });
        setNewNeighborhood('');
        setNewFee('');
        neighborhoodInputRef.current?.focus();
    };

    const editNeighborhood = (item: NeighborhoodFee) => {
        setNewNeighborhood(item.neighborhood);
        setNewFee(String(item.fee));
        neighborhoodInputRef.current?.focus();
    };

    const removeNeighborhood = (name: string) => {
        setNeighborhoodFees((prev) => prev.filter((n) => n.neighborhood !== name));
    };

    const filteredNeighborhoods = useMemo(() => {
        const q = neighborhoodFilter.trim().toLowerCase();
        if (!q) return neighborhoodFees;
        return neighborhoodFees.filter((n) => n.neighborhood.toLowerCase().includes(q));
    }, [neighborhoodFees, neighborhoodFilter]);

    const parsedRadius = parseFloat(maxRadiusKm) || 0;
    const parsedPricePerKm = parseFloat(pricePerKm) || 0;
    const parsedSimKm = parseFloat(simKm) || 0;
    const simulatedFee = parsedSimKm * parsedPricePerKm;
    const isOutOfRadius = parsedRadius > 0 && parsedSimKm > parsedRadius;

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        router.post(
            '/delivery/area',
            {
                delivery_latitude: lat,
                delivery_longitude: lng,
                delivery_max_radius_km: parsedRadius > 0 ? parsedRadius : 10,
                delivery_price_per_km: parsedPricePerKm >= 0 ? parsedPricePerKm : 0,
                delivery_neighborhood_fees: neighborhoodFees,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <AppLayout title="Área de Entrega">
            <Head title="Área de Entrega - CoelhoPDV" />

            <form onSubmit={handleSave} className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
                {/* Cabeçalho */}
                <div className="w-full">
                    <button
                        type="submit"
                        disabled={saving}
                        style={{ backgroundColor: primary }}
                        className="w-full px-5 py-2.5 rounded-xl text-white text-sm font-bold flex items-center justify-center shadow-sm hover:opacity-95 active:scale-[0.99] cursor-pointer disabled:opacity-50 transition-all"
                    >
                        <span>Salvar</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
                    {/* Coluna Esquerda: Mapa */}
                    <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs">
                        <div className="flex flex-col sm:flex-row gap-2">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchAddr}
                                    onChange={(e) => {
                                        setSearchAddr(e.target.value);
                                        if (geoError) setGeoError(null);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            geocodeAddress();
                                        }
                                    }}
                                    placeholder="Digite o endereço da loja para localizar no mapa..."
                                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-emerald-500 transition-colors"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={geocodeAddress}
                                disabled={searching}
                                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors shrink-0"
                            >
                                <Navigation className="w-4 h-4" />
                                <span>{searching ? 'Buscando...' : 'Localizar'}</span>
                            </button>
                        </div>

                        {geoError && (
                            <div
                                role="alert"
                                className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium"
                            >
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>{geoError}</span>
                            </div>
                        )}

                        <div
                            ref={mapContainerRef}
                            className="w-full h-[420px] rounded-xl border border-slate-200 overflow-hidden z-0"
                        />

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                            <span>
                                Clique no mapa ou arraste o pino para ajustar a loja. Raio atual:{' '}
                                <strong className="text-slate-700 tabular-nums">
                                    {parsedRadius || 0} km
                                </strong>
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {lat.toFixed(6)}, {lng.toFixed(6)}
                            </span>
                        </div>
                    </div>

                    {/* Coluna Direita: Regras por KM + Simulador + Bairros */}
                    <div className="lg:col-span-5 space-y-5">
                        {/* Raio e Preço por KM */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Distância e Valor por KM
                            </h2>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label
                                        htmlFor="max-radius-km"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Raio máximo (km)
                                    </label>
                                    <input
                                        id="max-radius-km"
                                        type="number"
                                        step="0.5"
                                        min="0.5"
                                        max="200"
                                        value={maxRadiusKm}
                                        onChange={(e) => setMaxRadiusKm(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-500 tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="price-per-km"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Valor por KM (R$)
                                    </label>
                                    <input
                                        id="price-per-km"
                                        type="number"
                                        step="0.10"
                                        min="0"
                                        value={pricePerKm}
                                        onChange={(e) => setPricePerKm(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-500 tabular-nums"
                                    />
                                </div>
                            </div>

                            {/* Simulador rápido de frete */}
                            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                    <Calculator className="w-4 h-4 text-slate-500 shrink-0" />
                                    <div className="text-xs">
                                        <span className="font-semibold text-slate-700 block">
                                            Simular entrega
                                        </span>
                                        <span className="text-slate-400">Teste rápido de taxa</span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        value={simKm}
                                        onChange={(e) => setSimKm(e.target.value)}
                                        aria-label="Distância em km para simulação"
                                        className="w-16 px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-900 text-right tabular-nums outline-none focus:border-emerald-500"
                                    />
                                    <span className="text-xs text-slate-500">km =</span>
                                    <span
                                        className={`text-sm font-extrabold tabular-nums ${
                                            isOutOfRadius ? 'text-rose-600' : 'text-emerald-600'
                                        }`}
                                    >
                                        {formatBRL(simulatedFee)}
                                    </span>
                                </div>
                            </div>
                            {isOutOfRadius && (
                                <p className="text-[11px] font-semibold text-rose-600">
                                    A distância simulada passa do raio máximo configurado ({parsedRadius} km).
                                </p>
                            )}
                        </div>

                        {/* Taxas Fixas por Bairro */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Taxas Fixas por Bairro
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Tem prioridade sobre o valor por KM quando o bairro coincide.
                                    </p>
                                </div>
                                {neighborhoodFees.length > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold tabular-nums">
                                        {neighborhoodFees.length}
                                    </span>
                                )}
                            </div>

                            <div className="flex gap-2">
                                <input
                                    ref={neighborhoodInputRef}
                                    type="text"
                                    value={newNeighborhood}
                                    onChange={(e) => setNewNeighborhood(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addNeighborhood();
                                        }
                                    }}
                                    placeholder="Nome do bairro"
                                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-emerald-500"
                                />
                                <input
                                    type="number"
                                    step="0.50"
                                    min="0"
                                    value={newFee}
                                    onChange={(e) => setNewFee(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addNeighborhood();
                                        }
                                    }}
                                    placeholder="R$"
                                    className="w-24 px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-emerald-500 tabular-nums"
                                />
                                <button
                                    type="button"
                                    onClick={addNeighborhood}
                                    style={{ backgroundColor: primary }}
                                    aria-label="Adicionar bairro"
                                    className="px-3.5 py-2 rounded-xl text-white font-bold text-sm flex items-center justify-center cursor-pointer hover:opacity-95 transition-opacity shrink-0"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            {neighborhoodFees.length > 4 && (
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={neighborhoodFilter}
                                        onChange={(e) => setNeighborhoodFilter(e.target.value)}
                                        placeholder="Filtrar bairros cadastrados..."
                                        className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-none focus:border-slate-300"
                                    />
                                    {neighborhoodFilter && (
                                        <button
                                            type="button"
                                            onClick={() => setNeighborhoodFilter('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            )}

                            {neighborhoodFees.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-5 border border-dashed border-slate-200 rounded-xl">
                                    Nenhum bairro fixo cadastrado. O frete seguirá o valor por KM.
                                </p>
                            ) : filteredNeighborhoods.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-4">
                                    Nenhum bairro encontrado para "{neighborhoodFilter}".
                                </p>
                            ) : (
                                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
                                    {filteredNeighborhoods.map((item) => (
                                        <div
                                            key={item.neighborhood}
                                            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80 text-sm transition-colors"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => editNeighborhood(item)}
                                                title="Clique para editar valor"
                                                className="font-semibold text-slate-800 hover:underline text-left truncate pr-2 cursor-pointer"
                                            >
                                                {item.neighborhood}
                                            </button>
                                            <div className="flex items-center gap-3 shrink-0">
                                                <span className="font-bold text-emerald-600 tabular-nums">
                                                    {formatBRL(item.fee)}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeNeighborhood(item.neighborhood)}
                                                    aria-label={`Remover ${item.neighborhood}`}
                                                    className="text-slate-400 hover:text-rose-600 cursor-pointer transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
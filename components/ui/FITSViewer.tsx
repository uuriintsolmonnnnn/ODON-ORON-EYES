"use client";

import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';

// Mock FITS data visualization
// In a real app, this would use JS9 or a specific FITS library
export function FITSViewer() {
    const isFITSViewerOpen = useAppStore(s => s.isFITSViewerOpen);
    const selectedObject = useAppStore(s => s.selectedObject);
    const actions = useAppStore(s => s.actions);

    if (!isFITSViewerOpen || !selectedObject) return null;

    const body = Object.values(SOLAR_SYSTEM_DATA).find(b => b.id === selectedObject);

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-8">
            <div className="w-full max-w-6xl h-full max-h-[90vh] glass-panel border border-white/20 flex flex-col overflow-hidden relative">
                <button
                    onClick={() => actions.setFITSViewerOpen(false)}
                    className="absolute top-4 right-4 z-10 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 hover:bg-white text-white hover:text-black transition-colors"
                >
                    ✕
                </button>

                <div className="p-6 border-b border-white/10 flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            MONGOLIA OPEN SKY ARCHIVE
                        </h2>
                        <p className="text-white/50 font-mono text-sm uppercase">
                            Target: {body?.name.toUpperCase()} // ID: {body?.id.toUpperCase()}_OBS_2024
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <button className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded uppercase">Download FITS</button>
                        <button className="px-4 py-2 bg-white/10 text-white text-xs font-bold rounded uppercase">Open in Notebook</button>
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* Main Image View */}
                    <div className="flex-1 bg-black relative flex items-center justify-center">
                        <div className="w-[800px] h-[600px] bg-neutral-900 border border-white/10 relative overflow-hidden group">
                            {/* Placeholder for FITS content */}
                            <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2672&auto=format&fit=crop')] bg-cover bg-center opacity-80 mix-blend-screen" />

                            {/* Simulated analysis overlay */}
                            <svg className="absolute inset-0 w-full h-full opacity-30">
                                <rect x="30%" y="40%" width="10%" height="10%" fill="none" stroke="red" strokeWidth="1" />
                                <line x1="35%" y1="40%" x2="35%" y2="30%" stroke="red" strokeWidth="1" />
                                <text x="35%" y="28%" fill="red" fontSize="12" textAnchor="middle">RMag: 12.4</text>
                            </svg>

                            <div className="absolute bottom-4 left-4 font-mono text-xs text-green-400">
                                RA: 14h 29m 42s | DEC: -62° 40' 46"
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Data */}
                    <div className="w-80 border-l border-white/10 p-6 overflow-y-auto bg-black/20">
                        <h3 className="text-sm font-bold text-white uppercase mb-4">Metadata</h3>
                        <div className="space-y-4 font-mono text-xs text-white/70">
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Instrument</span>
                                <span className="text-white">MAO-1 (Khusel)</span>
                            </div>
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Filter</span>
                                <span className="text-white">H-Alpha</span>
                            </div>
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Exposure</span>
                                <span className="text-white">300s</span>
                            </div>
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Date</span>
                                <span className="text-white">2023-10-12</span>
                            </div>
                        </div>

                        <h3 className="text-sm font-bold text-white uppercase mt-8 mb-4">Histogram</h3>
                        <div className="h-32 bg-white/5 rounded flex items-end px-2 pb-2 gap-1">
                            {[40, 60, 30, 80, 50, 90, 20, 40, 60, 70].map((h, i) => (
                                <div key={i} style={{ height: `${h}%` }} className="flex-1 bg-blue-500/50" />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

"use client";

import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';

export function PythonLab() {
    const isPythonLabOpen = useAppStore(s => s.isPythonLabOpen);
    const selectedObject = useAppStore(s => s.selectedObject);
    const actions = useAppStore(s => s.actions);

    if (!isPythonLabOpen || !selectedObject) return null;

    const body = Object.values(SOLAR_SYSTEM_DATA).find(b => b.id === selectedObject);

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl p-4 animate-in fade-in duration-300">
            <div className="w-full max-w-7xl h-full max-h-[95vh] bg-[#0d1117] border border-white/20 flex flex-col rounded-lg overflow-hidden shadow-2xl">
                {/* Top Bar */}
                <div className="h-12 bg-[#161b22] border-b border-white/10 flex items-center justify-between px-4">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 text-white font-semibold text-sm">
                            <span className="w-3 h-3 rounded-full bg-orange-500" />
                            Mongolia Astronomy Lab
                        </div>
                        <div className="h-4 w-px bg-white/20" />
                        <div className="text-white/50 text-xs font-mono">
                            {body?.name}_star_detection.ipynb
                        </div>
                        <span className="text-xs bg-green-900/50 text-green-400 px-2 py-0.5 rounded border border-green-800">
                            Kernel: Python 3.11 (Active)
                        </span>
                    </div>

                    <button
                        onClick={() => actions.setPythonLabOpen(false)}
                        className="text-white/50 hover:text-white transition-colors"
                    >
                        ✕
                    </button>
                </div>

                {/* Toolbar */}
                <div className="h-10 bg-[#0d1117] border-b border-white/10 flex items-center px-2 gap-1">
                    {['File', 'Edit', 'View', 'Run', 'Kernel'].map(menu => (
                        <button key={menu} className="px-3 py-1 text-white/70 hover:bg-white/10 rounded text-xs">
                            {menu}
                        </button>
                    ))}
                    <div className="w-px h-4 bg-white/10 mx-2" />
                    <button className="p-1.5 text-white/70 hover:bg-white/10 rounded">▶</button>
                    <button className="p-1.5 text-white/70 hover:bg-white/10 rounded">■</button>
                    <button className="p-1.5 text-white/70 hover:bg-white/10 rounded">↻</button>
                </div>

                {/* Notebook Content */}
                <div className="flex-1 overflow-y-auto p-8 bg-[#0d1117] font-mono text-sm">

                    {/* Cell 1: Imports */}
                    <div className="mb-6 group">
                        <div className="flex gap-4">
                            <div className="w-16 text-right text-blue-500/50 pt-1 select-none">[1]:</div>
                            <div className="flex-1 bg-[#161b22] border border-white/5 rounded p-3 text-gray-300">
                                <span className="text-purple-400">import</span> numpy <span className="text-purple-400">as</span> np<br />
                                <span className="text-purple-400">import</span> matplotlib.pyplot <span className="text-purple-400">as</span> plt<br />
                                <span className="text-purple-400">from</span> astropy.io <span className="text-purple-400">import</span> fits<br />
                                <span className="text-purple-400">from</span> photutils.detection <span className="text-purple-400">import</span> DAOStarFinder
                            </div>
                        </div>
                    </div>

                    {/* Cell 2: Data Load */}
                    <div className="mb-6 group">
                        <div className="flex gap-4">
                            <div className="w-16 text-right text-blue-500/50 pt-1 select-none">[2]:</div>
                            <div className="flex-1 bg-[#161b22] border border-white/5 rounded p-3 text-gray-300">
                                <span className="text-green-500"># Load FITS data from OOOL Archive</span><br />
                                fits_url = <span className="text-yellow-300">"https://archive.oool.mn/data/{body?.id}/obs_latest.fits"</span><br />
                                hdul = fits.open(fits_url)<br />
                                data = hdul[0].data<br />
                                <span className="text-blue-400">print</span>(f<span className="text-yellow-300">"Loaded observation of {body?.name} from {`{fits_url}`}"</span>)
                            </div>
                        </div>
                        {/* Output */}
                        <div className="flex gap-4 mt-2">
                            <div className="w-16"></div>
                            <div className="flex-1 text-white/70 font-sans text-xs">
                                Loaded observation of {body?.name} from https://archive.oool.mn/data/{body?.id}/obs_latest.fits
                            </div>
                        </div>
                    </div>

                    {/* Cell 3: Visualization */}
                    <div className="mb-6 group">
                        <div className="flex gap-4">
                            <div className="w-16 text-right text-blue-500/50 pt-1 select-none">[3]:</div>
                            <div className="flex-1 bg-[#161b22] border border-white/5 rounded p-3 text-gray-300">
                                plt.imshow(data, cmap=<span className="text-yellow-300">'gray'</span>, origin=<span className="text-yellow-300">'lower'</span>)<br />
                                plt.colorbar()<br />
                                plt.title(<span className="text-yellow-300">"Star Field Detection"</span>)
                            </div>
                        </div>
                        {/* Output Image Placeholder */}
                        <div className="flex gap-4 mt-2">
                            <div className="w-16 text-right text-red-500/50 pt-1 select-none hover:text-red-400 cursor-pointer">[Out]:</div>
                            <div className="flex-1">
                                <div className="w-[400px] h-[300px] bg-black border border-white/20 relative">
                                    <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1464802686167-b939a6910659?q=80&w=2666&auto=format&fit=crop')] bg-cover bg-center opacity-60" />
                                    <div className="absolute top-2 right-2 w-4 h-full bg-gradient-to-b from-white to-black border-l border-white/20" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Interactive Cell */}
                    <div className="mb-6 group">
                        <div className="flex gap-4">
                            <div className="w-16 text-right text-blue-500/50 pt-1 select-none">[4]:</div>
                            <div className="flex-1 bg-[#161b22] border border-blue-500/30 rounded p-3 text-gray-300 ring-2 ring-blue-500/20">
                                <span className="text-gray-500"># Run extraction</span><br />
                                sources = daofind(data - median)<br />
                                sources[:5]
                                <span className="animate-pulse inline-block w-2 h-4 bg-white/50 ml-1 align-middle" />
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}

import React, { useState } from 'react';
import {
  Car,
  Download,
  FileUp,
  Globe,
  Map as MapIcon,
  X,
} from 'lucide-react';
import { CarSpec, CustomMapSpec } from '../data/carCatalog';
import { saveImportedAssetBuffer } from '../data/customAssetStore';
import {
  detectModelFormat,
  load3DModelFromUrl,
  parse3DModelBuffer,
  verifySceneHasMeshes,
} from '../three/customModelLoader';
import {
  createSampleCircuitJson,
  importMapFromFile,
  importMapFromUrl,
  parseMapTextContent,
} from '../three/mapImporter';

interface ImportCarModalProps {
  onImportCar: (car: CarSpec) => void;
  onClose: () => void;
}

export const ImportCarModal: React.FC<ImportCarModalProps> = ({
  onImportCar,
  onClose,
}) => {
  const [tab, setTab] = useState<'file' | 'url'>('file');
  const [carName, setCarName] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [tier, setTier] = useState<'A' | 'S'>('S');
  const [accentHex, setAccentHex] = useState('#dc2626');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const buildSpec = (
    id: string,
    rawName: string,
    sourceType: 'file' | 'url',
    format: 'glb' | 'gltf' | 'fbx',
    sourceUrl?: string,
  ): CarSpec => {
    const clean = (carName.trim() || rawName || 'Custom GT').slice(0, 22).toUpperCase();
    const isS = tier === 'S';
    return {
      id,
      fbxModelId: 'Fury',
      displayName: clean,
      tagline: `Imported ${format.toUpperCase()} 3D vehicle`,
      speed: isS ? 96 : 89,
      acceleration: isS ? 95 : 88,
      handling: isS ? 94 : 89,
      braking: isS ? 92 : 88,
      overall: isS ? 94 : 89,
      classLetter: isS ? 'S' : 'A',
      unlockCost: 0,
      bodyStyle: 'supercar',
      primaryColor: accentHex,
      accentColor: '#111827',
      rimColor: '#e2e8f0',
      caliperColor: accentHex,
      spoilerStyle: 'wing',
      isCustomImport: true,
      customSourceType: sourceType,
      customSourceUrl: sourceUrl,
      customFormat: format,
    };
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    const fmt = detectModelFormat(file.name);
    if (!fmt) {
      setErr('Please choose a .glb, .gltf, or .fbx 3D car model file.');
      return;
    }
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const grp = await parse3DModelBuffer(buf, fmt);
      if (!verifySceneHasMeshes(grp)) {
        throw new Error('This 3D file has no meshes.');
      }
      const id = `custom_car_${Date.now().toString(36)}`;
      await saveImportedAssetBuffer(id, buf);
      const baseName = file.name.replace(/\.[^.]+$/, '');
      onImportCar(buildSpec(id, baseName, 'file', fmt));
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Failed to parse 3D car model.');
    } finally {
      setBusy(false);
    }
  };

  const handleUrlImport = async () => {
    const clean = urlInput.trim();
    const fmt = detectModelFormat(clean);
    if (!clean || !fmt) {
      setErr('Enter a direct .glb, .gltf, or .fbx URL.');
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const grp = await load3DModelFromUrl(clean, fmt);
      if (!verifySceneHasMeshes(grp)) {
        throw new Error('Remote 3D file contains no meshes.');
      }
      const id = `custom_car_${Date.now().toString(36)}`;
      const baseName = clean.split('/').pop()?.replace(/\.[^.]+$/, '') || 'External Car';
      onImportCar(buildSpec(id, baseName, 'url', fmt, clean));
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Failed to load remote 3D model (check CORS/URL).');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06070A]/90 p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0A0C10] p-4 sm:p-5 shadow-2xl max-h-[90dvh] racing-scroll">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Car className="h-5 w-5 text-red-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white uppercase">Import Extra 3D Car Model</h2>
              <p className="text-xs text-slate-400">
                Supports .GLB, .GLTF, or .FBX from Blender, Sketchfab, or external URLs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-[#12151C] p-1.5 text-slate-300 hover:border-red-500/50 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {err && (
          <div className="mb-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {err}
          </div>
        )}

        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('file')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold cursor-pointer ${
              tab === 'file'
                ? 'border-red-500 bg-red-600/20 text-white'
                : 'border-white/10 bg-[#12151C] text-slate-400'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" /> Upload File
          </button>
          <button
            type="button"
            onClick={() => setTab('url')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold cursor-pointer ${
              tab === 'url'
                ? 'border-red-500 bg-red-600/20 text-white'
                : 'border-white/10 bg-[#12151C] text-slate-400'
            }`}
          >
            <Globe className="h-3.5 w-3.5" /> External URL
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                maxLength={22}
                value={carName}
                onChange={(e) => setCarName(e.target.value)}
                placeholder="e.g. SUPRA MK5"
                className="w-full rounded-xl border border-white/15 bg-[#12151C] px-3 py-2 text-xs font-semibold text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Performance Class
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['A', 'S'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTier(t)}
                    className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                      tier === t
                        ? 'border-red-500 bg-red-600/20 text-white'
                        : 'border-white/10 bg-[#12151C] text-slate-400'
                    }`}
                  >
                    Class {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#12151C] px-3 py-2">
            <span className="text-xs font-semibold text-slate-300">Showroom Accent Color</span>
            <input
              type="color"
              value={accentHex}
              onChange={(e) => setAccentHex(e.target.value)}
              className="h-7 w-12 cursor-pointer rounded border border-white/15 bg-transparent"
            />
          </div>

          {tab === 'file' ? (
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#12151C] p-6 text-center hover:border-red-500 cursor-pointer">
              <FileUp className="h-7 w-7 text-red-400" />
              <span className="mt-2 text-xs font-bold text-white">
                {busy ? 'Loading 3D Model...' : 'Choose .GLB, .GLTF, or .FBX Car File'}
              </span>
              <span className="mt-1 text-[11px] text-slate-400">
                Auto-scaled & stored locally in your Garage showroom
              </span>
              <input
                type="file"
                accept=".glb,.gltf,.fbx"
                disabled={busy}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="space-y-2.5">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/models/racecar.glb"
                className="w-full rounded-xl border border-white/15 bg-[#12151C] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleUrlImport}
                className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Importing...' : 'Import From URL'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface ImportMapModalProps {
  onImportMap: (map: CustomMapSpec) => void;
  onClose: () => void;
}

export const ImportMapModal: React.FC<ImportMapModalProps> = ({
  onImportMap,
  onClose,
}) => {
  const [tab, setTab] = useState<'file' | 'url' | 'paste'>('file');
  const [mapName, setMapName] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const spec = await importMapFromFile(file);
      if (mapName.trim()) spec.name = mapName.trim().slice(0, 32);
      onImportMap(spec);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Failed to parse map file.');
    } finally {
      setBusy(false);
    }
  };

  const handleUrl = async () => {
    setErr(null);
    setBusy(true);
    try {
      const spec = await importMapFromUrl(urlInput, mapName);
      onImportMap(spec);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Failed to fetch map URL.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = () => {
    setErr(null);
    try {
      const spec = parseMapTextContent(pasteText, mapName.trim() || 'Custom Circuit', 'json');
      onImportMap(spec);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Invalid JSON / GeoJSON / GPX circuit data.');
    }
  };

  const handleDownloadSample = () => {
    const json = createSampleCircuitJson();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sample-street-circuit.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06070A]/90 p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0A0C10] p-4 sm:p-5 shadow-2xl max-h-[90dvh] racing-scroll">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-red-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white uppercase">Import External Map</h2>
              <p className="text-xs text-slate-400">
                Supports JSON waypoints, GeoJSON, GPX GPS routes, or GLB/FBX 3D scenery
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-[#12151C] p-1.5 text-slate-300 hover:border-red-500/50 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {err && (
          <div className="mb-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {err}
          </div>
        )}

        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {[
            { id: 'file' as const, label: 'Upload File' },
            { id: 'url' as const, label: 'Map URL' },
            { id: 'paste' as const, label: 'Paste Data' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'border-red-500 bg-red-600/20 text-white'
                  : 'border-white/10 bg-[#12151C] text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mb-3">
          <label className="mb-1 block text-xs font-semibold text-slate-300">
            Map Name (optional)
          </label>
          <input
            type="text"
            maxLength={32}
            value={mapName}
            onChange={(e) => setMapName(e.target.value)}
            placeholder="e.g. Nashik Ring Road GP"
            className="w-full rounded-xl border border-white/15 bg-[#12151C] px-3 py-2 text-xs font-semibold text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
          />
        </div>

        {tab === 'file' && (
          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#12151C] p-6 text-center hover:border-red-500 cursor-pointer">
            <FileUp className="h-7 w-7 text-red-400" />
            <span className="mt-2 text-xs font-bold text-white">
              {busy ? 'Importing Map...' : 'Select .JSON, .GEOJSON, .GPX, .GLB, or .FBX'}
            </span>
            <span className="mt-1 text-[11px] text-slate-400">
              GPS routes & GeoJSON roads automatically scale into a smooth circuit
            </span>
            <input
              type="file"
              accept=".json,.geojson,.gpx,.glb,.gltf,.fbx"
              disabled={busy}
              onChange={handleFile}
              className="hidden"
            />
          </label>
        )}

        {tab === 'url' && (
          <div className="space-y-2.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/track.geojson or track.gpx"
              className="w-full rounded-xl border border-white/15 bg-[#12151C] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleUrl}
              className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-red-500 disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Fetching...' : 'Load Map From URL'}
            </button>
          </div>
        )}

        {tab === 'paste' && (
          <div className="space-y-2.5">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='Paste JSON { "name": "...", "points": [[0,120], [120,0], ...] }, GeoJSON, or GPX XML...'
              className="w-full rounded-xl border border-white/15 bg-[#12151C] p-3 font-mono text-[11px] text-slate-200 placeholder-slate-500 focus:border-red-500 focus:outline-none racing-scroll"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPasteText(createSampleCircuitJson())}
                className="rounded-xl border border-white/10 bg-[#12151C] px-3 py-2 text-xs font-bold text-slate-200 hover:border-white/25 cursor-pointer"
              >
                Load Sample JSON
              </button>
              <button
                type="button"
                onClick={handlePaste}
                className="flex-1 rounded-xl bg-red-600 py-2 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-red-500 cursor-pointer"
              >
                Import Pasted Map
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
          <span>Need a template?</span>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1 font-bold text-red-400 hover:text-red-300 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Download Sample JSON
          </button>
        </div>
      </div>
    </div>
  );
};

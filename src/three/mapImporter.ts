import { CustomMapSpec } from '../data/carCatalog';
import { saveImportedAssetBuffer } from '../data/customAssetStore';
import { detectModelFormat, parse3DModelBuffer, verifySceneHasMeshes } from './customModelLoader';

function projectLonLatToMeters(coords: Array<[number, number]>): Array<[number, number]> {
  if (coords.length === 0) return [];
  let avgLon = 0;
  let avgLat = 0;
  for (const [lon, lat] of coords) {
    avgLon += lon;
    avgLat += lat;
  }
  avgLon /= coords.length;
  avgLat /= coords.length;

  const cosLat = Math.cos((avgLat * Math.PI) / 180) || 1;
  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * cosLat;

  const rawPts: Array<[number, number]> = coords.map(([lon, lat]) => [
    (lon - avgLon) * metersPerDegLon,
    -(lat - avgLat) * metersPerDegLat,
  ]);

  return normalizeTrackPointsScale(rawPts);
}

export function normalizeTrackPointsScale(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length < 3) return pts;

  // Subsample to ~14..24 control points for clean Catmull-Rom racing spline
  const maxPts = 22;
  let sampled = pts;
  if (pts.length > maxPts) {
    sampled = [];
    for (let i = 0; i < maxPts; i++) {
      const idx = Math.floor((i * pts.length) / maxPts);
      sampled.push(pts[idx]);
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of sampled) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const span = Math.max(maxX - minX, maxZ - minZ, 1);

  // Scale into driveable 380m..560m city circuit footprint
  const targetSpan = span < 120 || span > 900 ? 440 : span;
  const scale = targetSpan / span;

  return sampled.map(([x, z]) => [
    Math.round((x - cx) * scale * 10) / 10,
    Math.round((z - cz) * scale * 10) / 10,
  ]);
}

export function parseMapTextContent(
  rawText: string,
  fallbackName = 'Imported Circuit',
  sourceType: CustomMapSpec['sourceType'] = 'json',
): CustomMapSpec {
  const trimmed = rawText.trim();
  const baseId = `custom_map_${Date.now().toString(36)}`;

  // GPX XML track format (<trkpt> or <rtept>)
  if (trimmed.startsWith('<') || trimmed.includes('<gpx')) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'application/xml');
    const ptEls = Array.from(doc.querySelectorAll('trkpt, rtept, wpt'));
    const coords: Array<[number, number]> = [];
    for (const el of ptEls) {
      const lat = parseFloat(el.getAttribute('lat') || '');
      const lon = parseFloat(el.getAttribute('lon') || '');
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        coords.push([lon, lat]);
      }
    }
    const nameEl = doc.querySelector('trk > name, metadata > name, name');
    const name = (nameEl?.textContent || fallbackName).trim().slice(0, 32);
    const points = projectLonLatToMeters(coords);
    if (points.length < 4) {
      throw new Error('GPX file needs at least 4 track points.');
    }
    return {
      id: baseId,
      name,
      description: `GPX GPS Route · ${points.length} sectors`,
      roadHalfWidth: 9.6,
      points,
      defaultLaps: 3,
      sourceType: 'gpx',
    };
  }

  // JSON, GeoJSON, or raw coordinate array
  const parsed = JSON.parse(trimmed) as Record<string, unknown> | unknown[];

  if (Array.isArray(parsed)) {
    const rawPts: Array<[number, number]> = [];
    for (const item of parsed) {
      if (Array.isArray(item) && item.length >= 2) {
        const x = Number(item[0]);
        const z = Number(item[1]);
        if (Number.isFinite(x) && Number.isFinite(z)) rawPts.push([x, z]);
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const x = Number(obj.x ?? obj.lon ?? obj.lng);
        const z = Number(obj.z ?? obj.y ?? obj.lat);
        if (Number.isFinite(x) && Number.isFinite(z)) rawPts.push([x, z]);
      }
    }
    if (rawPts.length < 4) {
      throw new Error('Map JSON needs at least 4 [x, z] waypoints.');
    }
    const looksLikeLatLon = rawPts.every(([a, b]) => Math.abs(a) <= 180 && Math.abs(b) <= 90 && (Math.abs(a) > 0.01 || Math.abs(b) > 0.01)) &&
      Math.max(...rawPts.map(([a]) => a)) - Math.min(...rawPts.map(([a]) => a)) < 2;
    const points = looksLikeLatLon ? projectLonLatToMeters(rawPts) : normalizeTrackPointsScale(rawPts);
    return {
      id: baseId,
      name: fallbackName.slice(0, 32),
      description: `Custom Waypoint Circuit · ${points.length} sectors`,
      roadHalfWidth: 9.6,
      points,
      defaultLaps: 3,
      sourceType,
    };
  }

  // GeoJSON FeatureCollection / Feature / LineString
  if (parsed && typeof parsed === 'object' && ('features' in parsed || 'geometry' in parsed || parsed.type === 'LineString')) {
    let rawCoords: Array<[number, number]> = [];
    let geoName = fallbackName;

    const extractFromGeom = (geom: Record<string, unknown> | undefined) => {
      if (!geom) return;
      if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
        rawCoords = (geom.coordinates as number[][]).map((c) => [Number(c[0]), Number(c[1])]);
      } else if (geom.type === 'Polygon' && Array.isArray(geom.coordinates) && Array.isArray(geom.coordinates[0])) {
        rawCoords = (geom.coordinates[0] as number[][]).map((c) => [Number(c[0]), Number(c[1])]);
      } else if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates) && Array.isArray(geom.coordinates[0])) {
        rawCoords = (geom.coordinates[0] as number[][]).map((c) => [Number(c[0]), Number(c[1])]);
      }
    };

    if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
      const feat = (parsed.features as Array<Record<string, unknown>>).find(
        (f) => f?.geometry && typeof f.geometry === 'object',
      );
      if (feat) {
        const props = feat.properties as Record<string, unknown> | undefined;
        if (typeof props?.name === 'string') geoName = props.name;
        extractFromGeom(feat.geometry as Record<string, unknown>);
      }
    } else if (parsed.type === 'Feature') {
      const props = parsed.properties as Record<string, unknown> | undefined;
      if (typeof props?.name === 'string') geoName = props.name;
      extractFromGeom(parsed.geometry as Record<string, unknown>);
    } else {
      extractFromGeom(parsed);
    }

    const points = projectLonLatToMeters(rawCoords);
    if (points.length < 4) {
      throw new Error('GeoJSON needs a LineString or Polygon with at least 4 coordinates.');
    }
    return {
      id: baseId,
      name: geoName.slice(0, 32),
      description: `GeoJSON Road Circuit · ${points.length} sectors`,
      roadHalfWidth: 9.6,
      points,
      defaultLaps: 3,
      sourceType: 'geojson',
    };
  }

  // Structured Circuit JSON { name, roadHalfWidth, points, laps, hasWater }
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.points)) {
    const rawPts: Array<[number, number]> = [];
    for (const p of parsed.points) {
      if (Array.isArray(p) && p.length >= 2) {
        const x = Number(p[0]);
        const z = Number(p[1]);
        if (Number.isFinite(x) && Number.isFinite(z)) rawPts.push([x, z]);
      } else if (p && typeof p === 'object') {
        const obj = p as Record<string, unknown>;
        const x = Number(obj.x);
        const z = Number(obj.z ?? obj.y);
        if (Number.isFinite(x) && Number.isFinite(z)) rawPts.push([x, z]);
      }
    }
    if (rawPts.length < 4) {
      throw new Error('Track JSON needs at least 4 points.');
    }
    const name = typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, 32)
      : fallbackName.slice(0, 32);
    const roadHalfWidth = Math.max(7.5, Math.min(14, Number(parsed.roadHalfWidth) || 9.6));
    const defaultLaps = Math.max(1, Math.min(6, Math.round(Number(parsed.defaultLaps ?? parsed.laps) || 3)));
    return {
      id: baseId,
      name,
      description: typeof parsed.description === 'string' ? parsed.description : `Custom Circuit · ${rawPts.length} corners`,
      roadHalfWidth,
      points: normalizeTrackPointsScale(rawPts),
      defaultLaps,
      hasWater: Boolean(parsed.hasWater),
      sourceType,
    };
  }

  throw new Error('Unrecognized map format. Use JSON waypoints, GeoJSON, GPX, or GLB/FBX 3D map.');
}

export async function importMapFromFile(file: File): Promise<CustomMapSpec> {
  const modelFmt = detectModelFormat(file.name);
  const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 32) || 'Imported Map';

  if (modelFmt) {
    const buf = await file.arrayBuffer();
    const grp = await parse3DModelBuffer(buf, modelFmt);
    if (!verifySceneHasMeshes(grp)) {
      throw new Error('3D map file contains no renderable meshes.');
    }
    const assetId = `map_model_${Date.now().toString(36)}`;
    await saveImportedAssetBuffer(assetId, buf);

    return {
      id: `custom_map_${Date.now().toString(36)}`,
      name: cleanName,
      description: `Imported ${modelFmt.toUpperCase()} 3D Scenery Circuit`,
      roadHalfWidth: 9.8,
      points: [
        [0, 145],
        [0, -55],
        [45, -185],
        [165, -185],
        [235, -75],
        [195, 65],
        [225, 165],
        [115, 225],
      ],
      defaultLaps: 3,
      environmentAssetId: assetId,
      environmentFormat: modelFmt,
      sourceType: 'model3d',
    };
  }

  const text = await file.text();
  return parseMapTextContent(text, cleanName, file.name.toLowerCase().endsWith('.geojson') ? 'geojson' : 'json');
}

export async function importMapFromUrl(url: string, mapName?: string): Promise<CustomMapSpec> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error('Enter a valid map URL.');
  const modelFmt = detectModelFormat(cleanUrl);
  const res = await fetch(cleanUrl);
  if (!res.ok) throw new Error(`Failed to fetch map (${res.status})`);
  const derivedName = mapName?.trim() || cleanUrl.split('/').pop()?.replace(/\.[^.]+$/, '') || 'URL Circuit';

  if (modelFmt) {
    const buf = await res.arrayBuffer();
    const grp = await parse3DModelBuffer(buf, modelFmt);
    if (!verifySceneHasMeshes(grp)) {
      throw new Error('Remote 3D map contains no meshes.');
    }
    const assetId = `map_model_${Date.now().toString(36)}`;
    await saveImportedAssetBuffer(assetId, buf);
    return {
      id: `custom_map_${Date.now().toString(36)}`,
      name: derivedName.slice(0, 32),
      description: `External ${modelFmt.toUpperCase()} 3D Map`,
      roadHalfWidth: 9.8,
      points: [
        [0, 145],
        [0, -55],
        [45, -185],
        [165, -185],
        [235, -75],
        [195, 65],
        [225, 165],
        [115, 225],
      ],
      defaultLaps: 3,
      environmentAssetId: assetId,
      environmentFormat: modelFmt,
      sourceType: 'url',
    };
  }

  const text = await res.text();
  return parseMapTextContent(text, derivedName, 'url');
}

export function createSampleCircuitJson(): string {
  return JSON.stringify(
    {
      name: 'Silverstone Street GP',
      roadHalfWidth: 9.8,
      defaultLaps: 3,
      hasWater: false,
      points: [
        [0, 150],
        [0, -90],
        [65, -200],
        [195, -170],
        [155, -30],
        [255, 60],
        [215, 200],
        [85, 210],
      ],
    },
    null,
    2,
  );
}

export interface GlifeGeoSourceItem {
  provider: string;
  region: string;
  ok: boolean;
  lat?: number;
  lng?: number;
  accuracy?: string;
  city?: string;
  country?: string;
  error?: string;
}

export interface GlifeGeoBundle {
  primary: { lat: number; lng: number; source: string; accuracyLabel: string; city?: string; country?: string } | null;
  allSources: GlifeGeoSourceItem[];
  capturedAt: string;
}

export async function getAllSixLocationSources(): Promise<GlifeGeoBundle> {
  // 1. Satellite GPS High Accuracy
  const checkHighGps = async (): Promise<GlifeGeoSourceItem> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return { provider: '1_Satellite_GPS', region: 'ORBIT', ok: false, error: 'Unsupported' };
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 4000, maximumAge: 10000 }));
      return { provider: '1_Satellite_GPS', region: 'ORBIT', ok: true, lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)), accuracy: `±${Math.round(pos.coords.accuracy || 10)}m` };
    } catch (e: unknown) { return { provider: '1_Satellite_GPS', region: 'ORBIT', ok: false, error: e instanceof Error ? e.message : 'Timeout' }; }
  };

  // 2. Network / Wi-Fi Cell Tower
  const checkNetworkGps = async (): Promise<GlifeGeoSourceItem> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return { provider: '2_Network_WiFi', region: 'LOCAL', ok: false, error: 'Unsupported' };
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: false, timeout: 3500, maximumAge: 60000 }));
      return { provider: '2_Network_WiFi', region: 'LOCAL', ok: true, lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)), accuracy: `±${Math.round(pos.coords.accuracy || 100)}m` };
    } catch (e: unknown) { return { provider: '2_Network_WiFi', region: 'LOCAL', ok: false, error: e instanceof Error ? e.message : 'Timeout' }; }
  };

  // 3. ยุโรป (EU - GeoJS / France-Germany Edge)
  const checkEuGeo = async (): Promise<GlifeGeoSourceItem> => {
    try {
      const res = await fetch('https://geojs.io' + '/v1/ip/geo.json');
      const d = await res.json();
      if (res.ok && d?.latitude && d?.longitude) return { provider: '3_EU_GeoJS', region: 'EUROPE', ok: true, lat: Number(Number(d.latitude).toFixed(6)), lng: Number(Number(d.longitude).toFixed(6)), city: d.city, country: d.country };
      return { provider: '3_EU_GeoJS', region: 'EUROPE', ok: false, error: `HTTP ${res.status}` };
    } catch { return { provider: '3_EU_GeoJS', region: 'EUROPE', ok: false, error: 'Network Error' }; }
  };

  // 4. รัสเซีย / ยูเรเชีย (RU/Eurasia - Sypex Geo / Ru-Net Node)
  const checkRuEurasiaGeo = async (): Promise<GlifeGeoSourceItem> => {
    try {
      const res = await fetch('https://sypexgeo.net' + '/json/');
      const d = await res.json();
      if (res.ok && d?.city?.lat && d?.city?.lon) {
        return { provider: '4_RU_SypexGeo', region: 'RUSSIA_EURASIA', ok: true, lat: Number(Number(d.city.lat).toFixed(6)), lng: Number(Number(d.city.lon).toFixed(6)), city: d.city.name_en, country: d.country?.name_en };
      }
      return { provider: '4_RU_SypexGeo', region: 'RUSSIA_EURASIA', ok: false, error: 'No Geo' };
    } catch { return { provider: '4_RU_SypexGeo', region: 'RUSSIA_EURASIA', ok: false, error: 'Network Error' }; }
  };

  // 5. อเมริกา / สากล (US Global - IPAPI.co)
  const checkUsGlobalGeo = async (): Promise<GlifeGeoSourceItem> => {
    try {
      const res = await fetch('https://ipapi.co' + '/json/');
      const d = await res.json();
      if (res.ok && d?.latitude && d?.longitude) return { provider: '5_US_IPAPI', region: 'USA_GLOBAL', ok: true, lat: Number(Number(d.latitude).toFixed(6)), lng: Number(Number(d.longitude).toFixed(6)), city: d.city, country: d.country_name };
      return { provider: '5_US_IPAPI', region: 'USA_GLOBAL', ok: false, error: `HTTP ${res.status}` };
    } catch { return { provider: '5_US_IPAPI', region: 'USA_GLOBAL', ok: false, error: 'Network Error' }; }
  };

  // 6. เอเชีย-แปซิฟิก / สากล (APAC - BigDataCloud)
  const checkApacGeo = async (): Promise<GlifeGeoSourceItem> => {
    try {
      const res = await fetch('https://bigdatacloud.net' + '/data/reverse-geocode-client');
      const d = await res.json();
      if (res.ok && d?.latitude && d?.longitude) return { provider: '6_APAC_BigDataCloud', region: 'ASIA_PACIFIC', ok: true, lat: Number(Number(d.latitude).toFixed(6)), lng: Number(Number(d.longitude).toFixed(6)), city: d.city || d.locality, country: d.countryName };
      return { provider: '6_APAC_BigDataCloud', region: 'ASIA_PACIFIC', ok: false, error: `HTTP ${res.status}` };
    } catch { return { provider: '6_APAC_BigDataCloud', region: 'ASIA_PACIFIC', ok: false, error: 'Network Error' }; }
  };

  const settled = await Promise.all([checkHighGps(), checkNetworkGps(), checkEuGeo(), checkRuEurasiaGeo(), checkUsGlobalGeo(), checkApacGeo()]);
  const firstValid = settled.find((r) => r.ok && typeof r.lat === 'number' && typeof r.lng === 'number');

  return {
    primary: firstValid ? { lat: firstValid.lat!, lng: firstValid.lng!, source: firstValid.provider, accuracyLabel: firstValid.accuracy || firstValid.region, city: firstValid.city, country: firstValid.country } : null,
    allSources: settled,
    capturedAt: new Date().toISOString(),
  };
}

export async function getMultiSourceLocation() {
  const bundle = await getAllSixLocationSources();
  return bundle.primary;
}

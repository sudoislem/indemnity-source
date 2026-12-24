import wilayas from './wilayas.json' with { type: 'json' };
import algeriaGeometry from './algeria.geo.json' with { type: 'json' };

export { wilayas, algeriaGeometry };

export const wilayaByCode = new Map(wilayas.map((wilaya) => [wilaya.code, wilaya]));

export function getCommune(wilayaCode, communeCode) {
  const wilaya = wilayaByCode.get(String(wilayaCode));
  if (!wilaya) {
    return null;
  }
  const commune = wilaya.communes.find((item) => item.code === String(communeCode));
  return commune ? { wilaya, commune } : null;
}

export function getPlaceNames(wilayaCode, communeCode) {
  const found = getCommune(wilayaCode, communeCode);
  if (!found) {
    return null;
  }
  return {
    wilaya: found.wilaya.name,
    commune: found.commune.name,
    wilayaEn: found.wilaya.name.en,
    wilayaFr: found.wilaya.name.fr,
    wilayaAr: found.wilaya.name.ar,
    communeEn: found.commune.name.en,
    communeFr: found.commune.name.fr,
    communeAr: found.commune.name.ar
  };
}

export function wilayaLabel(wilayaCode) {
  const wilaya = wilayaByCode.get(String(wilayaCode));
  return wilaya ? wilaya.name.en : '';
}

import wilayas from './wilayas.json';
import { localizedName } from '../lib/format';

export { wilayas };

export function getWilaya(code) {
  return wilayas.find((wilaya) => wilaya.code === code) || null;
}

export function getCommune(wilayaCode, communeCode) {
  const wilaya = getWilaya(wilayaCode);
  if (!wilaya) {
    return null;
  }
  const commune = wilaya.communes.find((item) => item.code === communeCode);
  return commune ? { wilaya, commune } : null;
}

export function wilayaOptions(language) {
  return wilayas.map((wilaya) => ({
    value: wilaya.code,
    label: `${wilaya.code} — ${localizedName(wilaya.name, language)}`
  }));
}

export function communeOptions(wilayaCode, language) {
  const wilaya = getWilaya(wilayaCode);
  if (!wilaya) {
    return [];
  }
  return wilaya.communes.map((commune) => ({
    value: commune.code,
    label: localizedName(commune.name, language)
  }));
}

export function placeNames(wilayaCode, communeCode, language) {
  const found = getCommune(wilayaCode, communeCode);
  if (!found) {
    return { wilaya: '', commune: '' };
  }
  return {
    wilaya: localizedName(found.wilaya.name, language),
    commune: localizedName(found.commune.name, language)
  };
}

export function totalCommunes() {
  return wilayas.reduce((total, wilaya) => total + wilaya.communes.length, 0);
}

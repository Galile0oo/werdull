import { ALL_COUNTRIES } from '../data/countries';

const FLAG_TO_CODE = new Map<string, string>(
  ALL_COUNTRIES.map((c) => [c.flag, c.code])
);

const NAME_TO_CODE = new Map<string, string>(
  ALL_COUNTRIES.map((c) => [c.name.toLowerCase(), c.code])
);

export function resolveCountryCode(
  countryCode?: string | null,
  countryFlag?: string | null,
  countryName?: string | null
): string {
  if (countryCode && /^[A-Za-z]{2}$/.test(countryCode.trim())) {
    return countryCode.trim().toUpperCase();
  }
  if (countryFlag && FLAG_TO_CODE.has(countryFlag)) {
    return FLAG_TO_CODE.get(countryFlag)!;
  }
  if (countryName && NAME_TO_CODE.has(countryName.toLowerCase())) {
    return NAME_TO_CODE.get(countryName.toLowerCase())!;
  }
  return 'US';
}

export function getFlagCdnUrl(code: string): string {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
}

const GEMINI_HOSTNAME_SUFFIX = '.geminisuite.com';
const GEMINI_PATH_PREFIX = '/portal/api/proxy/map/';
export const ALLOWED_IMAGE_TYPES = new Set([
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export const ALLOWED_XML_TYPES = new Set([
  'application/vnd.ogc.se_xml',
  'application/vnd.ogc.wms_xml',
  'application/xml',
  'text/xml',
]);
const CAPABILITIES_PARAMETERS = new Set([
  'service', 'request', 'version', 'format', 'updatesequence',
]);
const MAP_PARAMETERS = new Set([
  'service', 'request', 'version', 'format', 'bbox', 'crs', 'srs', 'width',
  'height', 'layers', 'styles', 'transparent', 'bgcolor', 'exceptions', 'time', 'elevation',
]);
const VERSION_PATTERN = /^1\.\d+\.\d+$/;
export const WMS_URL_STORAGE_KEY = 'gmi-validator-wms-url';

export class WmsAddressError extends Error {
  constructor(code) {
    super(code);
    this.name = 'WmsAddressError';
    this.code = code;
  }
}

export function normalizeGeminiHostname(hostname) {
  if (typeof hostname !== 'string') {
    return null;
  }
  const canonical = hostname.toLowerCase().replace(/\.$/, '');
  const tenant = canonical.slice(0, -GEMINI_HOSTNAME_SUFFIX.length);
  const validLabel = (label) =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label);
  return canonical.length <= 253 &&
    canonical.endsWith(GEMINI_HOSTNAME_SUFFIX) &&
    tenant &&
    tenant.split('.').every(validLabel)
    ? canonical
    : null;
}

export function isAllowedGeminiPath(pathname) {
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith(GEMINI_PATH_PREFIX) ||
    /%(?:00|2e|2f|5c)/i.test(pathname)
  ) {
    return false;
  }

  let decodedPathname;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    return false;
  }

  if (
    !decodedPathname.startsWith(GEMINI_PATH_PREFIX) ||
    decodedPathname.includes('%') ||
    decodedPathname.includes('\\') ||
    decodedPathname.includes('\0')
  ) {
    return false;
  }

  return !decodedPathname
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

function parseEndpoint(address) {
  if (typeof address !== 'string' || address.length > 8192 ||
      /[\\#\p{Cc}]/u.test(address) || !/^https:\/\/[^/?]+/i.test(address)) {
    throw new WmsAddressError('invalid_address');
  }
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new WmsAddressError('invalid_address');
  }
  if (url.username || url.password || /^https:\/\/[^/?]*@/i.test(address)) {
    throw new WmsAddressError('credentials_in_address');
  }
  const hostname = normalizeGeminiHostname(url.hostname);
  if (url.protocol !== 'https:' || url.port || !hostname || !isAllowedGeminiPath(url.pathname)) {
    throw new WmsAddressError('invalid_address');
  }
  url.hostname = hostname;
  return url;
}

function readParameters(url, allowed) {
  const parameters = new Map();
  for (const [name, value] of url.searchParams) {
    const key = name.toLowerCase();
    if (!allowed.has(key) || parameters.has(key) || /[\p{Cc}\uFFFD]/u.test(value)) {
      throw new WmsAddressError('invalid_parameters');
    }
    parameters.set(key, value);
  }
  const version = parameters.get('version');
  const format = parameters.get('format');
  if ((version !== undefined && !VERSION_PATTERN.test(version)) ||
      (allowed === CAPABILITIES_PARAMETERS && format !== undefined && !ALLOWED_XML_TYPES.has(format.toLowerCase()))) {
    throw new WmsAddressError('invalid_parameters');
  }
  return parameters;
}

function validatePositiveDimension(value) {
  return (
    typeof value === 'string' &&
    /^[1-9]\d*$/.test(value) &&
    Number(value) <= 4096
  );
}

function validateBoundingBox(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const coordinates = value.split(',');
  const decimalNumber =
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  return (
    coordinates.length === 4 &&
    coordinates.every(
      (coordinate) => {
        const trimmed = coordinate.trim();
        return (
          decimalNumber.test(trimmed) &&
          Number.isFinite(Number(trimmed))
        );
      },
    )
  );
}

function validateGetMap(parameters) {
  const layers = parameters.get('layers');
  const bbox = parameters.get('bbox');
  const width = parameters.get('width');
  const height = parameters.get('height');
  const format = parameters.get('format');
  const version = parameters.get('version');
  const crs = parameters.get('crs');
  const srs = parameters.get('srs');

  if (
    !layers ||
    !layers.split(',').every((layer) => layer.trim()) ||
    !validateBoundingBox(bbox) ||
    !validatePositiveDimension(width) ||
    !validatePositiveDimension(height) ||
    !format ||
    !ALLOWED_IMAGE_TYPES.has(format.toLowerCase()) ||
    !version?.trim() ||
    (crs === undefined) === (srs === undefined) ||
    !(crs ?? srs).trim()
  ) {
    throw new WmsAddressError('invalid_parameters');
  }
}

export function parseWmsRequestTarget(address) {
  const url = parseEndpoint(address);
  const operation = [...url.searchParams].find(([key]) => key.toLowerCase() === 'request')?.[1].toLowerCase();
  if (operation !== 'getcapabilities' && operation !== 'getmap') {
    throw new WmsAddressError('invalid_parameters');
  }
  const parameters = readParameters(url, operation === 'getmap' ? MAP_PARAMETERS : CAPABILITIES_PARAMETERS);
  if (parameters.get('service')?.toLowerCase() !== 'wms') {
    throw new WmsAddressError('invalid_parameters');
  }
  if (operation === 'getmap') validateGetMap(parameters);
  return { operation, url };
}

export function parseWmsServiceAddress(address) {
  const url = parseEndpoint(typeof address === 'string' ? address.trim() : address);
  const parameters = readParameters(url, CAPABILITIES_PARAMETERS);
  if ((parameters.has('service') && parameters.get('service').toLowerCase() !== 'wms') ||
      (parameters.has('request') && parameters.get('request').toLowerCase() !== 'getcapabilities')) {
    throw new WmsAddressError('invalid_parameters');
  }
  url.search = new URLSearchParams(parameters).toString();
  return url;
}

export function wmsProxyUrl(target) {
  const { url } = parseWmsRequestTarget(target);
  return `/api/wms-proxy?url=${encodeURIComponent(url.toString())}`;
}

export function wmsCapabilitiesProxyUrl(address) {
  const url = parseWmsServiceAddress(address);
  url.searchParams.set('service', 'WMS');
  url.searchParams.set('request', 'GetCapabilities');
  return wmsProxyUrl(url.toString());
}

export function readSavedWmsAddress(storage) {
  const saved = storage.getItem(WMS_URL_STORAGE_KEY);
  if (saved === null) return { url: '', discarded: false };

  try {
    return { url: parseWmsServiceAddress(saved).toString(), discarded: false };
  } catch (error) {
    if (!(error instanceof WmsAddressError)) throw error;
    try { storage.removeItem(WMS_URL_STORAGE_KEY); } catch { /* Never return an invalid address. */ }
    return { url: '', discarded: true };
  }
}

export function wmsBasicAuthHeader(username, password) {
  if (!username || !password || /[:\p{Cc}]/u.test(username) ||
      /\p{Cc}/u.test(password) || /[^\x20-\xff]/u.test(username + password)) {
    throw new Error('Invalid WMS credentials');
  }
  return `Basic ${btoa(`${username}:${password}`)}`;
}

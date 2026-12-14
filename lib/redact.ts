export const MASK = '••••••';

const SECRET_KEY = /pass(word|wd|code)?$|secret|token$|apikey|authorization|cookie|sessionid|^otp$|^pin$|cvv|cvc|ssn|cardnumber|privatekey/;

export const isSecretKey = (key: string) => SECRET_KEY.test(key.toLowerCase().replace(/[-_\s]/g, ''));

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [key, isSecretKey(key) && v != null && v !== '' ? MASK : redact(v)]),
  );
}

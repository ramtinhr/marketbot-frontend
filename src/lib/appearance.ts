export const appearanceCookie = 'pce_theme';
export const designs = {
  modern: 'مدرن',
  classic: 'کلاسیک',
  aurora: 'شفق',
  compact: 'فشرده',
};
export const modes = { light: 'روشن', dark: 'تیره', system: 'سیستم' };
export type Appearance = { design: keyof typeof designs; mode: keyof typeof modes };
export const defaultAppearance: Appearance = { design: 'modern', mode: 'light' };
export function readAppearance(raw?: string): Appearance {
  const [design, mode, ...extra] = raw?.split('.') ?? [];
  if (extra.length || !Object.hasOwn(designs, design) || !Object.hasOwn(modes, mode))
    return defaultAppearance;
  return { design, mode } as Appearance;
}

export function appearanceCookieValue(value: Appearance, hostname: string, secure: boolean) {
  const shared =
    secure &&
    [
      'parscryptoexchange.com',
      'www.parscryptoexchange.com',
      'portal.parscryptoexchange.com',
    ].includes(hostname);
  return (
    appearanceCookie +
    '=' +
    value.design +
    '.' +
    value.mode +
    '; Path=/; Max-Age=31536000; SameSite=Lax' +
    (secure ? '; Secure' : '') +
    (shared ? '; Domain=parscryptoexchange.com' : '')
  );
}

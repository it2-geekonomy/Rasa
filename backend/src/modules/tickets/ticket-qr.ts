import QRCode = require('qrcode');

export function qrPayload(token: string, siteUrl?: string) {
  const base = (siteUrl ?? process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return `${base}/ticket/${token}`;
}

export async function qrDataUrl(token: string, siteUrl?: string) {
  return QRCode.toDataURL(qrPayload(token, siteUrl), {
    width: 360,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}

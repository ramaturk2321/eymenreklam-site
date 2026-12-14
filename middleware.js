// /demo/ altındaki müşteri demolarına şifreli giriş (Vercel Routing Middleware).
// Şifre kodda AÇIK YAZILMAZ: repo herkese açık. Yalnız çift SHA-256 özeti tutulur.
// Çerez = sha256(TUZ + şifre); kontrol: sha256(çerez) === o demonun özeti (DEMOLAR).
// Her müşteri demosunun KENDİ şifresi ve çerezi var (bir müşteri diğerinin demosunu açamaz).
// Şifreyi değiştirmek için:
//   node -e 'const c=require("crypto"),h=s=>c.createHash("sha256").update(s).digest("hex");console.log(h(h("eymen-demo|YENISIFRE")))'
// çıkan değeri DEMOLAR'daki ilgili 'ozet' alanına yaz; o demonun eski çerezleri kendiliğinden geçersiz olur.
import { next } from '@vercel/functions';

export const config = {
  matcher: ['/demo', '/demo/:path*'],
};

const TUZ = 'eymen-demo|';
const GIRIS_YOLU = '/demo/giris/';
// Sıra önemli: özel yollar önce, '/demo/' (Dinçerler Group / Little Caesars) en sonda varsayılan.
const DEMOLAR = [
  { yol: '/demo/polisan/', cerez: 'eymen_demo_pls', cerezYolu: '/demo/polisan', ozet: '840a1cd192f43cd671db31ff285c957abcc3053eee8d8b5b55e669cc40e15213', ana: '/demo/polisan/', renk: '#D2232A', baslik: 'Bayi tabela takip paneli' },
  { yol: '/demo/', cerez: 'eymen_demo', cerezYolu: '/demo', ozet: '34aab8d0674e89eae29a91280bd4c83db09dea32baf36d0228e4ae22ed691764', ana: '/demo/little-caesars/', renk: '#F37034', baslik: 'Takip paneli' },
];
const demoBul = (yol) => DEMOLAR.find((d) => (yol.replace(/\/?$/, '/') + '').startsWith(d.yol)) || DEMOLAR[DEMOLAR.length - 1];
const GUN = 30;

async function sha256(metin) {
  const veri = new TextEncoder().encode(metin);
  const ozet = await crypto.subtle.digest('SHA-256', veri);
  return [...new Uint8Array(ozet)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cerezOku(request, ad) {
  const satir = request.headers.get('cookie') || '';
  for (const parca of satir.split(';')) {
    const [k, ...v] = parca.trim().split('=');
    if (k === ad) return v.join('=');
  }
  return '';
}

function guvenliHedef(r) {
  return typeof r === 'string' && r.startsWith('/demo/') && !r.startsWith('//') && !r.startsWith(GIRIS_YOLU)
    ? r
    : '/demo/little-caesars/';
}

function yolOnly(r) {
  return r.split('?')[0];
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function girisSayfasi(hedef, hatali) {
  const d = demoBul(yolOnly(hedef));
  const html = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Giriş · Eymen Reklam</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#16181d;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#1d1f24;padding:20px}
.kutu{background:#fff;border-radius:14px;padding:32px 28px;width:100%;max-width:360px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
h1{font-size:19px;margin:0 0 6px}p{margin:0 0 20px;color:#5b616e;font-size:14px;line-height:1.5}
label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}
input{width:100%;font-size:16px;padding:11px 12px;border:1px solid #c9ced8;border-radius:8px}
input:focus{outline:2px solid ${d.renk};border-color:${d.renk}}
button{margin-top:14px;width:100%;font-size:15px;font-weight:600;padding:12px;border:0;border-radius:8px;background:${d.renk};color:#fff;cursor:pointer}
.hata{background:#fdecea;color:#a3261b;border-radius:8px;padding:9px 12px;font-size:13px;margin-bottom:14px}
.alt{margin-top:18px;font-size:12px;color:#8a909c;text-align:center}
</style></head><body>
<form class="kutu" method="post" action="${GIRIS_YOLU}">
<h1>${esc(d.baslik)}</h1>
<p>Bu sayfa yalnız davetli kişilere açıktır. Size verilen şifreyi girin.</p>
${hatali ? '<div class="hata">Şifre yanlış. Tekrar deneyin.</div>' : ''}
<label for="s">Şifre</label>
<input id="s" name="sifre" type="password" autocomplete="current-password" autofocus required>
<input type="hidden" name="r" value="${esc(hedef)}">
<button type="submit">Giriş</button>
<div class="alt">Eymen Reklam</div>
</form></body></html>`;
  return new Response(html, {
    status: 401,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

export default async function middleware(request) {
  const url = new URL(request.url);

  // Giriş formu gönderildi
  if (url.pathname.replace(/\/?$/, '/') === GIRIS_YOLU && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const sifre = form ? String(form.get('sifre') || '') : '';
    const hedef = guvenliHedef(form ? String(form.get('r') || '') : '');
    const d = demoBul(yolOnly(hedef));
    const cerez = await sha256(TUZ + sifre);
    if ((await sha256(cerez)) !== d.ozet) return girisSayfasi(hedef, true);
    return new Response(null, {
      status: 303,
      headers: {
        location: hedef,
        'cache-control': 'no-store',
        'set-cookie': `${d.cerez}=${cerez}; Path=${d.cerezYolu}; Max-Age=${GUN * 86400}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }

  // Geçerli çerez varsa sayfa açılır
  if (url.pathname.replace(/\/?$/, '/') === GIRIS_YOLU) {
    return girisSayfasi(guvenliHedef(url.searchParams.get('r') || ''), false);
  }
  const d = demoBul(url.pathname);
  const cerez = cerezOku(request, d.cerez);
  if (cerez && (await sha256(cerez)) === d.ozet) {
    return next({ headers: { 'cache-control': 'private, no-store' } });
  }

  return girisSayfasi(guvenliHedef(url.pathname + url.search), false);
}

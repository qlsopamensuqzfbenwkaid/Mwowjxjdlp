// SPRtix - Match Picker ke liye key wali API call (GitHub Actions mein chalta hai, keys GitHub Secrets se aati hain)
// Input : data/pickerRequest.json  { id, url, headers }   (Admin panel likhta hai; URL / headers mein key ki jagah YOUR_KEY hota hai)
// Output: data/pickerResult.json   { id, t, ok, status, body | error }
'use strict';
const fs = require('fs');
const REQ = 'data/pickerRequest.json', OUT = 'data/pickerResult.json';
// sirf ye sites allowed hain, aur har site ke liye sirf apna secret lagta hai (key kisi aur site ko nahi jaati)
const HOSTS = [
  ['api-sports.io', 'APISPORTS_KEY'],
  ['balldontlie.io', 'BALLDONTLIE_KEY'],
  ['api-ninjas.com', 'APININJAS_KEY'],
  ['cricapi.com', 'CRICAPI_KEY'],
  ['rapidapi.com', 'RAPIDAPI_KEY'],
  ['thesportsdb.com', 'THESPORTSDB_KEY']
];
function save(o) { o.t = Date.now(); fs.writeFileSync(OUT, JSON.stringify(o)); }
(async function () {
  let req;
  try { req = JSON.parse(fs.readFileSync(REQ, 'utf8')); } catch (e) { save({ id: '', ok: false, status: 0, error: 'pickerRequest.json padh nahi paaye' }); return; }
  const id = String(req.id || '');
  let u;
  try { u = new URL(String(req.url || '')); } catch (e) { save({ id, ok: false, status: 0, error: 'Link galat hai' }); return; }
  const h = HOSTS.find(x => u.protocol === 'https:' && (u.hostname === x[0] || u.hostname.endsWith('.' + x[0])));
  if (!h) { save({ id, ok: false, status: 0, error: 'Ye website allowed nahi: ' + u.hostname + ' (scripts/picker_fetch.js ki HOSTS list mein add karein)' }); return; }
  const key = process.env[h[1]] || '';
  let url = String(req.url), headers = {};
  Object.keys(req.headers || {}).forEach(k => { headers[k] = String(req.headers[k]); });
  const needsKey = url.indexOf('YOUR_KEY') > -1 || Object.keys(headers).some(k => headers[k].indexOf('YOUR_KEY') > -1);
  if (needsKey && !key) { save({ id, ok: false, status: 0, error: 'GitHub Secret "' + h[1] + '" nahi mila. Repo > Settings > Secrets and variables > Actions mein ye naam se key add karein.' }); return; }
  url = url.split('YOUR_KEY').join(key);
  Object.keys(headers).forEach(k => { headers[k] = headers[k].split('YOUR_KEY').join(key); });
  headers['accept'] = 'application/json';
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(25000) });
    let text = await r.text();
    if (key) text = text.split(key).join('***');                 // key kabhi result mein na jaye
    if (text.length > 8e6) { save({ id, ok: false, status: r.status, error: 'Jawab bohat bada hai (8MB se zyada)' }); return; }
    let body; try { body = JSON.parse(text); } catch (e) { body = null; }
    if (body === null) { save({ id, ok: false, status: r.status, error: 'API ne JSON nahi diya (HTTP ' + r.status + ')' }); return; }
    save({ id, ok: r.ok, status: r.status, body });
  } catch (e) {
    save({ id, ok: false, status: 0, error: 'Request fail: ' + (e && e.message) });
  }
})();

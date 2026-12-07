const express = require('express');
const app = express();

const KEY = process.env.API_KEY;
const RID = process.env.RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070';
const cache = new Map();

function norm(r) {
    const o = {};
    for (const k in r) o[k.toLowerCase()] = r[k];
    return {
        state: o.state, district: o.district, market: o.market,
        commodity: o.commodity, variety: o.variety, date: o.arrival_date,
        min: o.min_price, max: o.max_price, modal: o.modal_price
    };
}

app.get('/api/prices', async (req, res) => {
    try {
        if (!KEY) return res.status(500).json({ error: 'API_KEY set nahi hai' });
        const { state, district } = req.query;
        const p = new URLSearchParams({ 'api-key': KEY, format: 'json', limit: '1000' });
        if (state) p.set('filters[state]', state);
        if (district) p.set('filters[district]', district);
        const url = 'https://api.data.gov.in/resource/' + RID + '?' + p;

        const hit = cache.get(url);
        if (hit && Date.now() - hit.t < 10 * 60 * 1000) return res.json(hit.d);

        const r = await fetch(url);
        if (!r.ok) return res.status(502).json({ error: 'Sarkari API error: ' + r.status });
        const j = await r.json();
        const d = (j.records || []).map(norm);
        cache.set(url, { t: Date.now(), d });
        res.json(d);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

const HTML = `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mandi Rates</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:system-ui,Arial,sans-serif;background:#f1f8e9;color:#1b1b1b}
  header{background:#2e7d32;color:#fff;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  header h1{margin:0;font-size:22px}
  #lang{padding:8px 10px;font-size:16px;border-radius:8px;border:none;background:#fff;color:#1b1b1b}
  main{max-width:900px;margin:auto;padding:12px}
  .filters{display:grid;grid-template-columns:1fr;gap:10px;margin-bottom:12px}
  @media(min-width:600px){.filters{grid-template-columns:1fr 1fr}}
  label{font-weight:600;font-size:15px;display:block;margin-bottom:4px}
  .filters select{width:100%;padding:12px;font-size:16px;border:2px solid #81c784;border-radius:8px;background:#fff}
  #msg{padding:12px;text-align:center;font-size:16px}
  .err{color:#b71c1c}
  .wrap{overflow-x:auto;background:#fff;border-radius:8px}
  table{width:100%;border-collapse:collapse;font-size:15px}
  th,td{padding:10px;text-align:left;border-bottom:1px solid #e0e0e0;white-space:nowrap}
  th{background:#c8e6c9}
  tr.best td{background:#fff59d;font-weight:700}
  footer{text-align:center;font-size:13px;color:#555;padding:16px}
</style>
</head>
<body>
<header>
  <h1 id="title"></h1>
  <select id="lang" aria-label="Language">
    <option value="hi">हिन्दी</option>
    <option value="en">English</option>
    <option value="pa">ਪੰਜਾਬੀ</option>
    <option value="mr">मराठी</option>
    <option value="gu">ગુજરાતી</option>
    <option value="bn">বাংলা</option>
    <option value="ta">தமிழ்</option>
    <option value="te">తెలుగు</option>
  </select>
</header>
<main>
  <div class="filters">
    <div><label id="l_state"></label><select id="state"><option value="">—</option></select></div>
    <div><label id="l_district"></label><select id="district"><option value=""></option></select></div>
    <div><label id="l_market"></label><select id="market"><option value=""></option></select></div>
    <div><label id="l_crop"></label><select id="commodity"><option value=""></option></select></div>
  </div>
  <div id="msg"></div>
  <div class="wrap" id="wrap" style="display:none">
    <table>
      <thead><tr>
        <th id="th_market"></th><th id="th_crop"></th><th id="th_variety"></th>
        <th id="th_min"></th><th id="th_max"></th><th id="th_modal"></th><th id="th_date"></th>
      </tr></thead>
      <tbody id="rows"></tbody>
    </table>
  </div>
  <p id="note" style="font-size:13px;color:#555"></p>
</main>
<footer>Source: Agmarknet, Govt of India (data.gov.in)
<p>Developed by  Tarun upadhyay</p>
</footer>

<script>
var T = {
  hi:{title:"🌾 मंडी भाव",state:"राज्य",district:"ज़िला",market:"मंडी",crop:"फसल",all:"सभी",pickState:"पहले राज्य चुनें",loading:"लोड हो रहा है...",error:"गलती: ",noData:"आज का डेटा उपलब्ध नहीं है",variety:"किस्म",min:"न्यूनतम ₹",max:"अधिकतम ₹",modal:"औसत ₹",date:"तारीख",note:"भाव ₹ प्रति क्विंटल में हैं। पीली लाइन = सबसे ज़्यादा भाव।"},
  en:{title:"🌾 Mandi Rates",state:"State",district:"District",market:"Mandi",crop:"Crop",all:"All",pickState:"Please select a state first",loading:"Loading...",error:"Error: ",noData:"Today's data is not available",variety:"Variety",min:"Min ₹",max:"Max ₹",modal:"Modal ₹",date:"Date",note:"Prices are in ₹ per quintal. Yellow row = highest price."},
  pa:{title:"🌾 ਮੰਡੀ ਭਾਅ",state:"ਰਾਜ",district:"ਜ਼ਿਲ੍ਹਾ",market:"ਮੰਡੀ",crop:"ਫ਼ਸਲ",all:"ਸਾਰੇ",pickState:"ਪਹਿਲਾਂ ਰਾਜ ਚੁਣੋ",loading:"ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ...",error:"ਗਲਤੀ: ",noData:"ਅੱਜ ਦਾ ਡਾਟਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ",variety:"ਕਿਸਮ",min:"ਘੱਟੋ-ਘੱਟ ₹",max:"ਵੱਧ ਤੋਂ ਵੱਧ ₹",modal:"ਔਸਤ ₹",date:"ਤਾਰੀਖ਼",note:"ਭਾਅ ₹ ਪ੍ਰਤੀ ਕੁਇੰਟਲ ਹਨ। ਪੀਲੀ ਲਾਈਨ = ਸਭ ਤੋਂ ਵੱਧ ਭਾਅ।"},
  mr:{title:"🌾 मंडी भाव",state:"राज्य",district:"जिल्हा",market:"मंडी",crop:"पीक",all:"सर्व",pickState:"आधी राज्य निवडा",loading:"लोड होत आहे...",error:"चूक: ",noData:"आजचा डेटा उपलब्ध नाही",variety:"वाण",min:"किमान ₹",max:"कमाल ₹",modal:"सरासरी ₹",date:"तारीख",note:"भाव ₹ प्रति क्विंटल आहेत. पिवळी ओळ = सर्वाधिक भाव."},
  gu:{title:"🌾 મંડી ભાવ",state:"રાજ્ય",district:"જિલ્લો",market:"મંડી",crop:"પાક",all:"બધા",pickState:"પહેલા રાજ્ય પસંદ કરો",loading:"લોડ થઈ રહ્યું છે...",error:"ભૂલ: ",noData:"આજનો ડેટા ઉપલબ્ધ નથી",variety:"જાત",min:"લઘુત્તમ ₹",max:"મહત્તમ ₹",modal:"સરેરાશ ₹",date:"તારીખ",note:"ભાવ ₹ પ્રતિ ક્વિન્ટલમાં છે. પીળી લાઇન = સૌથી વધુ ભાવ."},
  bn:{title:"🌾 মান্ডি দর",state:"রাজ্য",district:"জেলা",market:"মান্ডি",crop:"ফসল",all:"সব",pickState:"আগে রাজ্য বেছে নিন",loading:"লোড হচ্ছে...",error:"ত্রুটি: ",noData:"আজকের তথ্য পাওয়া যায়নি",variety:"জাত",min:"সর্বনিম্ন ₹",max:"সর্বোচ্চ ₹",modal:"গড় ₹",date:"তারিখ",note:"দাম ₹ প্রতি কুইন্টালে। হলুদ সারি = সর্বোচ্চ দাম।"},
  ta:{title:"🌾 மண்டி விலை",state:"மாநிலம்",district:"மாவட்டம்",market:"மண்டி",crop:"பயிர்",all:"அனைத்தும்",pickState:"முதலில் மாநிலத்தைத் தேர்ந்தெடுக்கவும்",loading:"ஏற்றுகிறது...",error:"பிழை: ",noData:"இன்றைய தரவு கிடைக்கவில்லை",variety:"ரகம்",min:"குறைந்தபட்சம் ₹",max:"அதிகபட்சம் ₹",modal:"சராசரி ₹",date:"தேதி",note:"விலை ₹ குவிண்டாலுக்கு. மஞ்சள் வரிசை = அதிக விலை."},
  te:{title:"🌾 మండీ ధరలు",state:"రాష్ట్రం",district:"జిల్లా",market:"మండీ",crop:"పంట",all:"అన్నీ",pickState:"ముందుగా రాష్ట్రాన్ని ఎంచుకోండి",loading:"లోడ్ అవుతోంది...",error:"లోపం: ",noData:"ఈ రోజు డేటా అందుబాటులో లేదు",variety:"రకం",min:"కనిష్ఠ ₹",max:"గరిష్ఠ ₹",modal:"సగటు ₹",date:"తేదీ",note:"ధరలు ₹ క్వింటాల్‌కు. పసుపు వరుస = అత్యధిక ధర."}
};

var STATES = ["Andhra Pradesh","Assam","Bihar","Chandigarh","Chattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Odisha","Punjab","Rajasthan","Tamil Nadu","Telangana","Uttar Pradesh","Uttrakhand","West Bengal"];

var $ = function(id){ return document.getElementById(id); };
var data = [];
var lang = 'hi';
try { lang = localStorage.getItem('lang') || 'hi'; } catch (e) {}
if (!T[lang]) lang = 'hi';
var cur = { key: 'pickState', extra: '', err: false };

function t(k){ return T[lang][k]; }
function esc(s){
  return String(s == null ? '-' : s).replace(/[&<>"]/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];
  });
}
function uniq(key){
  var seen = {}, out = [];
  data.forEach(function(r){ var v = r[key]; if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
  return out.sort();
}

function showMsg(key, extra, err){
  cur = { key: key, extra: extra || '', err: !!err };
  var m = $('msg');
  m.textContent = key ? t(key) + (extra || '') : '';
  m.className = err ? 'err' : '';
  m.style.display = key ? 'block' : 'none';
}

function fill(id, list){
  var el = $(id), old = el.value;
  el.innerHTML = '<option value="">' + esc(t('all')) + '</option>' +
    list.map(function(v){ return '<option>' + esc(v) + '</option>'; }).join('');
  if (list.indexOf(old) > -1) el.value = old;
}

function applyLang(){
  document.documentElement.lang = lang;
  document.title = t('title').replace('🌾 ', '');
  $('title').textContent = t('title');
  $('l_state').textContent = t('state');
  $('l_district').textContent = t('district');
  $('l_market').textContent = t('market');
  $('l_crop').textContent = t('crop');
  $('th_market').textContent = t('market');
  $('th_crop').textContent = t('crop');
  $('th_variety').textContent = t('variety');
  $('th_min').textContent = t('min');
  $('th_max').textContent = t('max');
  $('th_modal').textContent = t('modal');
  $('th_date').textContent = t('date');
  $('note').textContent = t('note');
  ['district', 'market', 'commodity'].forEach(function(id){ $(id).options[0].textContent = t('all'); });
  $('state').options[0].textContent = '—';
  if (cur.key) showMsg(cur.key, cur.extra, cur.err);
}

function load(){
  var state = $('state').value, district = $('district').value;
  if (!state) { showMsg('pickState'); $('wrap').style.display = 'none'; return; }
  showMsg('loading'); $('wrap').style.display = 'none';
  var q = new URLSearchParams({ state: state });
  if (district) q.set('district', district);
  fetch('/api/prices?' + q).then(function(r){
    return r.json().then(function(j){
      if (!r.ok) throw new Error(j.error || 'Error');
      return j;
    });
  }).then(function(j){
    data = j;
    if (!district) fill('district', uniq('district'));
    fill('market', uniq('market'));
    fill('commodity', uniq('commodity'));
    render();
  }).catch(function(e){ showMsg('error', e.message, true); });
}

function render(){
  var m = $('market').value, c = $('commodity').value;
  var list = data.filter(function(r){ return (!m || r.market === m) && (!c || r.commodity === c); });
  if (!list.length) { showMsg('noData'); $('wrap').style.display = 'none'; return; }
  var best = Math.max.apply(null, list.map(function(r){ return +r.modal || 0; }));
  $('rows').innerHTML = list.map(function(r){
    return '<tr class="' + ((+r.modal === best && c) ? 'best' : '') + '">' +
      '<td>' + esc(r.market) + '</td><td>' + esc(r.commodity) + '</td><td>' + esc(r.variety) + '</td>' +
      '<td>' + esc(r.min) + '</td><td>' + esc(r.max) + '</td><td>' + esc(r.modal) + '</td><td>' + esc(r.date) + '</td></tr>';
  }).join('');
  showMsg(''); $('wrap').style.display = 'block';
}

$('state').innerHTML += STATES.map(function(s){ return '<option>' + s + '</option>'; }).join('');
$('lang').value = lang;
$('lang').onchange = function(){
  lang = $('lang').value;
  try { localStorage.setItem('lang', lang); } catch (e) {}
  applyLang();
};
$('state').onchange = function(){ $('district').innerHTML = '<option value="">' + esc(t('all')) + '</option>'; load(); };
$('district').onchange = load;
$('market').onchange = render;
$('commodity').onchange = render;

applyLang();
showMsg('pickState');
</script>
</body>
</html>`;

app.get('/', (req, res) => res.type('html').send(HTML));

module.exports = app;
if (require.main === module) {
    app.listen(process.env.PORT || 3000, () => console.log('Chal raha hai: http://localhost:3000'));
}
# -*- coding: utf-8 -*-
import csv, json, re, unicodedata, statistics, os

import sys
SRC=sys.argv[1] if len(sys.argv)>1 else 'listings.csv'
OUT='data'
SQM_PER_BIGHA=2529.31
SQM_PER_HA=10000.0

DISTRICT={'जयपुर':('Jaipur','जयपुर'),'jaipur':('Jaipur','जयपुर'),
 'अलवर':('Alwar','अलवर'),'alwar':('Alwar','अलवर'),
 'उदयपुर':('Udaipur','उदयपुर'),'udaipur':('Udaipur','उदयपुर'),
 'दौसा':('Dausa','दौसा'),'dausa':('Dausa','दौसा'),
 'बूँदी':('Bundi','बूँदी'),'बून्दी':('Bundi','बूँदी'),'bundi':('Bundi','बूँदी'),
 'खैरथल तिजारा':('Khairthal-Tijara','खैरथल तिजारा'),'khairthal tijara':('Khairthal-Tijara','खैरथल तिजारा'),
 'जैसलमेर':('Jaisalmer','जैसलमेर'),'jaisalmer':('Jaisalmer','जैसलमेर'),
 'टोंक':('Tonk','टोंक'),'tonk':('Tonk','टोंक'),
 'भीलवाड़ा':('Bhilwara','भीलवाड़ा'),'bhilwara':('Bhilwara','भीलवाड़ा'),
 'कोटा':('Kota','कोटा'),'kota':('Kota','कोटा'),
 'बीकानेर':('Bikaner','बीकानेर'),'bikaner':('Bikaner','बीकानेर'),
 'पाली':('Pali','पाली'),'pali':('Pali','पाली'),
 'नागौर':('Nagaur','नागौर'),'सवाई माधोपुर':('Sawai Madhopur','सवाई माधोपुर'),
 'अजमेर':('Ajmer','अजमेर'),'सीकर':('Sikar','सीकर'),'झुंझुनू':('Jhunjhunu','झुंझुनू'),
 'चूरू':('Churu','चूरू'),'बांसवाड़ा':('Banswara','बांसवाड़ा'),'चित्तौड़गढ़':('Chittorgarh','चित्तौड़गढ़'),
 'जोधपुर':('Jodhpur','जोधपुर'),'बारां':('Baran','बारां'),'झालावाड़':('Jhalawar','झालावाड़'),
 'प्रतापगढ़':('Pratapgarh','प्रतापगढ़'),'राजसमंद':('Rajsamand','राजसमंद'),'डूंगरपुर':('Dungarpur','डूंगरपुर'),
 'हनुमानगढ़':('Hanumangarh','हनुमानगढ़'),'गंगानगर':('Ganganagar','गंगानगर'),'श्रीगंगानगर':('Sri Ganganagar','श्रीगंगानगर'),
 'सिरोही':('Sirohi','सिरोही'),'जालोर':('Jalore','जालोर'),'बाड़मेर':('Barmer','बाड़मेर'),
 'धौलपुर':('Dholpur','धौलपुर'),'करौली':('Karauli','करौली'),'दीदवाना':('Didwana-Kuchaman','दीदवाना'),
}

# --- Devanagari transliteration (readable Latin, good enough for place names) ---
CONS={'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'n','च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'n',
'ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n',
'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'sh','ष':'sh',
'स':'s','ह':'h','ळ':'l'}
CONS2={'क़':'q','ख़':'kh','ग़':'g','ज़':'z','ड़':'r','ढ़':'rh','फ़':'f','ऩ':'n','ऱ':'r','य़':'y'}
VOW={'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऍ':'e','ऑ':'o'}
MATRA={'ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','ॅ':'e','ॉ':'o'}
VIRS='्'
def tr(s):
    if not s: return ''
    s=unicodedata.normalize('NFC',s)
    out=[];i=0;n=len(s)
    while i<n:
        two=s[i:i+2]
        if two in CONS2:
            out.append(CONS2[two])
            j=i+2
            if j<n and s[j] in MATRA: out.append(MATRA[s[j]]); i=j+1; continue
            if j<n and s[j]==VIRS: i=j+1; continue
            out.append('a'); i=j; continue
        ch=s[i]
        if ch in CONS:
            out.append(CONS[ch])
            j=i+1
            if j<n and s[j] in MATRA: out.append(MATRA[s[j]]); i=j+1; continue
            if j<n and s[j]==VIRS: i=j+1; continue
            out.append('a'); i+=1; continue
        if ch in VOW: out.append(VOW[ch]); i+=1; continue
        if ch in MATRA: out.append(MATRA[ch]); i+=1; continue
        if ch=='\u093c': i+=1; continue
        if ch in ('ं','ँ'): out.append('n'); i+=1; continue
        if ch=='ः': out.append('h'); i+=1; continue
        if ch=='ऽ': i+=1; continue
        if ch in '।॥': out.append('.'); i+=1; continue
        if ch=='़': i+=1; continue
        out.append(ch); i+=1
    t=''.join(out)
    words=[]
    for w in t.split():
        if len(w)>5 and w.endswith('a') and not w.endswith('aa'):
            w=w[:-1]
        words.append(w)
    return ' '.join(words)

NAMES={
'अलवर':'Alwar','आंधी':'Andhi','ईन्द्रगढ़':'Indragarh','किशनगढ रेनवाल':'Kishangarh Renwal','कुरावड़':'Kuravad',
'खैरथल':'Khairthal','गिर्वा':'Girwa','गोगुंदा':'Gogunda','चाकसू':'Chaksu','जमवारामगढ़':'Jamwa Ramgarh',
'जालसू':'Jalsu','टपूकड़ा':'Tapukara','थानागाजी':'Thanagazi','दिगोद':'Digod','दूदू':'Dudu','निवाई':'Niwai',
'नौगांवा':'Naugaon','पूगल':'Pugal','पोकरण':'Pokhran','प्रतापगढ':'Pratapgarh','फागी':'Phagi','फुलेरा':'Phulera',
'बडगाँव':'Badgaon','बनेड़ा':'Baneda','बस्सी':'Bassi','माधोराजपुरा':'Madhorajpura','मावली':'Mawli',
'मौजमाबाद':'Mauzmabad','रामगढ़':'Ramgarh','रैणी':'Raini','लालसोट':'Lalsot','वल्लभनगर':'Vallabhnagar',
'साँगानेर':'Sanganer','सैंथल':'Sainthal','अंगारी':'Angari','ईश्वरीसिंहपुरा':'Ishwarisinghpura','कराडिया':'Karadiya',
'कारोली':'Karoli','कालीखोल':'Kalikhol','खपरिया':'Khapariya','गिदानी':'Gidani','गौतोली':'Gautoli','चौकी':'Chauki',
'छापरी':'Chhapri','जगमालपुरा':'Jagmalpura','जयपुरा':'Jaipura','जाबड':'Jabad','जुगरावर':'Jugrawar','जुनसिया':'Junsia',
'ठीकरिया':'Thikariya','डाबलाबुजुर्ग':'Dablabujurg','डाबिच':'Dabich','डिगो':'Digo','नंगलाडूँगर':'Nangaladungar',
'नंगलीमेघा':'Nangalimegha','नगलाभूरिया':'Naglabhuriya','नवानिया A':'Navaniya A',
'नानकपुरा उर्फ हेमा की नांगल':'Nanakpura urf Hema ki Nangal','पिनान':'Pinan','पीलवा':'Pilwa','बड़ाखेड़ा':'Barakhada',
'बाँधोली':'Bandholi','बाढ़भाजूपुरा':'Badhbhajupura','बापी':'Bapi','बालावाला':'Balawala','बीजवा':'Bijwa','बैरां':'Bairan',
'भणावतावाला':'Bhanwatavala','भापुरा':'Bhapura','भूरियावास':'Bhuriyawas','भैसङा':'Bhainsa','मण्डावरी':'Mandawari',
'ममाणा':'Mamana','मरतडी':'Martadi','महापुरा':'Mahapura','रघुनाथपुरा उर्फ रातल्या':'Raghunathpura urf Ratlya',
'रामनिवास':'Ramniwas','लोसिंग':'Losing','शहर':'Shahar','श्यामपुरा':'Shyampura','श्रीरामपुरा':'Shrirampura',
'सवानिया':'Sawaniya','साखून':'Sakhun','सिरोही':'Sirohi','सुखिया':'Sukhiya','सुरण':'Suran','हनोतिया बुजुर्ग':'Hanotiya Bujurg',
'हबसपुरा':'Habsapura','हरगुन की नांगल उर्फ चारणवाला':'Hargun ki Nangal urf Charanwala','हरूका बास':'Haruka Bas',
}
OVERRIDE={'aandhee':'Aandhi','aleegadh':'Aligarh'}
def fixname(en, hi):
    if hi.strip() in NAMES: return NAMES[hi.strip()]
    k=en.lower().strip()
    if k in OVERRIDE: return OVERRIDE[k]
    return en

def is_devanagari(s):
    return any('\u0900'<=c<='\u097f' for c in s)

def title_case(s):
    if not s: return s
    if s.isupper(): s=s.lower()
    return ' '.join(w[:1].upper()+w[1:] for w in s.split())

def num(x):
    try:
        v=float(str(x).strip())
        return v
    except: return None

def slug(s):
    s=tr(s) if is_devanagari(s) else s
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode()
    s=re.sub(r'[^a-zA-Z0-9]+','-',s).strip('-').lower()
    return s or 'area'

PHONE=re.compile(r'(\+?91[\s-]?)?[6-9]\d{9}')
def clean_desc(d):
    d=re.sub(r'Key Highlights:.*$','',d, flags=re.S)
    d=PHONE.sub('',d)
    d=re.sub(r'\b(call me|call|whatsapp)\b[^.]*$','',d,flags=re.I)
    d=re.sub(r'\s{2,}',' ',d).strip(' .|-')
    return d

def feats(s):
    return [x.strip() for x in (s or '').split('|') if x.strip()]

rows=list(csv.DictReader(open(SRC,encoding='utf-8-sig')))
seen=set(); out=[]
for r in rows:
    code=(r['propertyCode'] or '').strip()
    key=((r['title'] or '').strip(), num(r['area_bigha']), num(r['price']))
    if key in seen: continue
    if code in {o['code'] for o in out}: continue
    seen.add(key)

    dist_raw=(r['district'] or '').strip()
    dl=dist_raw.lower()
    eng,hi = DISTRICT.get(dist_raw) or DISTRICT.get(dl) or (title_case(tr(dist_raw)), dist_raw)
    if dist_raw.upper()==dist_raw and not is_devanagari(dist_raw):
        eng=title_case(dist_raw)

    city_raw=(r['city'] or '').strip(); teh_raw=(r['tehsil'] or '').strip()
    city_en = fixname(title_case(tr(city_raw)), city_raw) if is_devanagari(city_raw) else title_case(city_raw)
    teh_en = fixname(title_case(tr(teh_raw)), teh_raw) if is_devanagari(teh_raw) else title_case(teh_raw)

    unit=(r['areaUnit'] or '').strip()
    area=num(r['area']); ab=num(r['area_bigha'])
    if unit=='Hectare' and area: sqm=area*SQM_PER_HA
    elif unit in ('SqYrd','Sq. Yards') and area: sqm=area*0.836127
    elif unit in ('SqFt','Sq. Feet') and area: sqm=area*0.092903
    elif area: sqm=area*SQM_PER_BIGHA
    elif ab: sqm=ab*SQM_PER_BIGHA
    else: sqm=None
    if sqm: ab = round(sqm/SQM_PER_BIGHA,3); ha=round(sqm/SQM_PER_HA,3)
    else: ha=None

    price=num(r['price']) or 0
    ppb=None
    if price and ab: ppb=round(price/ab/100000,2)

    # title: build clean English title
    t=r['title'] or ''
    t=t.replace('(Copy)','').strip()
    t=re.sub(r'\s+',' ',t)
    if is_devanagari(t):
        t=tr(t)
    t=re.sub(r'\b(sir|ji)\b','',t,flags=re.I)
    t=t.replace(' ,',',').strip()

    flags=[]
    if not price: flags.append('price_missing')
    if ppb is not None and (ppb>2000 or ppb<5): flags.append('rate_suspect')
    if price>5e10: flags.append('rate_suspect')

    out.append(dict(
        code=code, title=t, type=(r['propertyType'] or '').strip(),
        district=eng, district_hi=hi, city=city_en, city_hi=city_raw,
        tehsil=teh_en, tehsil_hi=teh_raw,
        area_bigha=ab, area_hectare=ha, area_sqm=round(sqm,1) if sqm else None,
        area_input=f"{r['area']} {unit}".strip(), unit=unit,
        price=price, price_per_bigha_lakh=ppb,
        road=(r['roadWidth'] or '').strip(),
        seller=(r['sellerRole'] or '').strip(),
        verified=(r['isVerified']=='True'), trending=(r['isTrending']=='True'),
        features=feats(r['features']),
        lat=num(r['latitude']), lon=num(r['longitude']),
        listed=(r['createdAt'] or '')[:10],
        desc=clean_desc(r['description'] or ''),
        flags=flags,
    ))

# district aggregation -> per-district files
by_dist={}
for it in out: by_dist.setdefault(it['district'],[]).append(it)
os.makedirs(OUT+'/cities',exist_ok=True)
index={'generated':'2026-12-30','total':len(out),'bigha_sqm':SQM_PER_BIGHA,'cities':[]}
for dist,items in sorted(by_dist.items(), key=lambda kv:-len(kv[1])):
    fn=slug(dist)+'.json'
    lats=[i['lat'] for i in items if i['lat']]; lons=[i['lon'] for i in items if i['lon']]
    idx={
      'district':dist,'district_hi':items[0]['district_hi'],'count':len(items),
      'center':[round(statistics.mean(lats),5),round(statistics.mean(lons),5)] if lats else None,
      'price_per_bigha_lakh_median': (statistics.median([i['price_per_bigha_lakh'] for i in items if i['price_per_bigha_lakh'] and 'rate_suspect' not in i['flags']]) if any(i['price_per_bigha_lakh'] and 'rate_suspect' not in i['flags'] for i in items) else None),
      'file':'data/cities/'+fn}
    index['cities'].append(idx)
    json.dump({'district':dist,'district_hi':items[0]['district_hi'],'listings':sorted(items,key=lambda x:(x['price_per_bigha_lakh'] is None, x['price_per_bigha_lakh'] or 0))}, open(OUT+'/cities/'+fn,'w'), ensure_ascii=False, indent=1)

json.dump(index, open(OUT+'/index.json','w'), ensure_ascii=False, indent=1)
print('listings',len(out),'districts',len(by_dist))
print('suspect',sum(1 for i in out if 'rate_suspect' in i['flags']),'missing price',sum(1 for i in out if 'price_missing' in i['flags']))
print(json.dumps(index['cities'][:3],ensure_ascii=False))
for i in out[:3]: print(json.dumps(i,ensure_ascii=False)[:400])

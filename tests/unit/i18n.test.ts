import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { readFileSync as tenruslReadFileSync } from 'node:fs';
import { tenruslGetUiDictionary, tenruslGetAllTranslations, tenruslGetSupportedLanguages, tenruslNegotiateLanguage, tenruslDetectLanguage, tenruslGetLevelName } from '../../src/core/i18n.ts';
import { tenruslGetEntityDisplayName, tenruslGetJenisName, tenruslGetAllJenisNames } from '../../src/core/geo-language.ts';
import { TENRUSL_JENIS_BY_LEVEL } from '../../src/core/types.ts';
import { tenruslRowsFixture } from '../../vitest.config.ts';
test('TenRusl ID/EN/AR registry parity and defensive UI copy', () => { tenruslAssert.deepEqual(tenruslGetSupportedLanguages().sort(), ['ar', 'en', 'id']); const tenruslUi = tenruslGetUiDictionary(); tenruslAssert.deepEqual(Object.keys(tenruslUi.id).sort(), Object.keys(tenruslUi.en).sort()); tenruslAssert.deepEqual(Object.keys(tenruslGetAllTranslations('id')).sort(), Object.keys(tenruslGetAllTranslations('en')).sort()); tenruslAssert.ok(Object.values(tenruslUi.id).every(Boolean)); tenruslAssert.ok(Object.values(tenruslUi.en).every(Boolean)); });
test('TenRusl language precedence, q-weight and fallback', () => { tenruslAssert.equal(tenruslNegotiateLanguage('id', 'en', 'id'), 'en'); tenruslAssert.equal(tenruslNegotiateLanguage('id', undefined, 'en'), 'en'); tenruslAssert.equal(tenruslDetectLanguage('en-US;q=0.2,id-ID;q=0.9'), 'id'); tenruslAssert.equal(tenruslDetectLanguage('id;q=0,en;q=0.8'), 'en'); tenruslAssert.equal(tenruslDetectLanguage('fr-FR'), 'id'); tenruslAssert.equal(tenruslNegotiateLanguage('en', 'zz', undefined), 'en'); });
test('TenRusl level localization does not translate official name', () => { const tenruslRegion = { ...tenruslRowsFixture().provinsi[0], level: 'provinsi' as const }; tenruslAssert.notEqual(tenruslGetLevelName('provinsi', 'id'), tenruslGetLevelName('provinsi', 'en')); tenruslAssert.equal(tenruslGetEntityDisplayName(tenruslRegion, 'en'), tenruslRegion.nama); tenruslAssert.match(tenruslGetEntityDisplayName(tenruslRegion, 'en', { includeLevel: true }), /UJI$/); });

test('TenRusl frontend dictionary snapshot equals canonical registry', () => {
    const tenruslHtml = tenruslReadFileSync(new URL('../../public/assets/js/catalog.js', import.meta.url), 'utf8');
    const tenruslMatch = tenruslHtml.match(/export const dictionary=(\{[^\n]*\});/);
    tenruslAssert.ok(tenruslMatch);
    const tenruslUi = tenruslGetUiDictionary();
    tenruslAssert.deepEqual(JSON.parse(tenruslMatch[1]), {
        id: { ...tenruslGetAllTranslations('id'), ...tenruslUi.id },
        en: { ...tenruslGetAllTranslations('en'), ...tenruslUi.en },
        ar: { ...tenruslGetAllTranslations('ar'), ...tenruslUi.ar },
    });
});
test('TenRusl canonical lowercase jenis and legacy display keys agree', () => {
    for (const tenruslLanguage of ['id', 'en', 'ar'] as const) {
        const tenruslLabels = tenruslGetAllJenisNames(tenruslLanguage);
        tenruslAssert.equal(tenruslGetJenisName('kota', tenruslLanguage), tenruslGetJenisName('Kota', tenruslLanguage));
        tenruslAssert.equal(tenruslLabels.desa, tenruslLabels.Desa);
        tenruslAssert.equal(tenruslLabels.kabupaten, tenruslLabels.Kabupaten);
        tenruslAssert.equal(tenruslLabels.kelurahan, tenruslLabels.Kelurahan);
    }
});

test('Every canonical kind has ID, EN and AR labels and preserves official names',()=>{
  for(const kinds of Object.values(TENRUSL_JENIS_BY_LEVEL))for(const kind of kinds)for(const lang of ['id','en','ar'] as const){
    const label=tenruslGetJenisName(kind,lang);tenruslAssert.ok(label.trim());tenruslAssert.equal(tenruslGetAllJenisNames(lang)[kind],label);
  }
  for(const row of Object.values(tenruslRowsFixture()).flat())for(const lang of ['id','en','ar'] as const)tenruslAssert.equal(tenruslGetEntityDisplayName(row,lang),row.nama);
});

import { tenruslSelectPlural, tenruslDirection, tenruslGetLocalizedMessage, tenruslTranslateGeoError } from '../../src/core/i18n.ts';
test('Arabic parity, plural categories, direction and negotiation',()=>{
  const ui=tenruslGetUiDictionary();
  tenruslAssert.deepEqual(Object.keys(ui.ar).sort(),Object.keys(ui.id).sort());
  tenruslAssert.deepEqual(Object.keys(tenruslGetAllTranslations('ar')).sort(),Object.keys(tenruslGetAllTranslations('id')).sort());
  tenruslAssert.ok(Object.values(ui.ar).every(Boolean));
  tenruslAssert.equal(tenruslNegotiateLanguage('en','ar','id'),'ar');
  tenruslAssert.equal(tenruslDetectLanguage('ar-SA;q=0.9,en;q=0.8'),'ar');
  tenruslAssert.equal(tenruslDetectLanguage('ar;q=0,en;q=0.8'),'en');
  tenruslAssert.equal(tenruslDirection('ar'),'rtl');
  const forms={zero:'zero',one:'one',two:'two',few:'few',many:'many',other:'other'};
  tenruslAssert.deepEqual([0,1,2,3,11,100].map(n=>tenruslSelectPlural(n,forms,'ar')),['zero','one','two','few','many','other']);
  tenruslAssert.match(tenruslGetLocalizedMessage('total_items',{count:2,item:'قرية'},'ar'),/قرية/);
  tenruslAssert.match(tenruslTranslateGeoError('PROVINSI_NOT_FOUND',{id:'6201'},'ar'),/6201/);
});

test('All three complete dictionaries and explicit Arabic negotiation under language restrictions',()=>{
 const ui=tenruslGetUiDictionary();const base=Object.keys(ui.id).sort();
 for(const language of ['id','en','ar'] as const){tenruslAssert.deepEqual(Object.keys(ui[language]).sort(),base);tenruslAssert.ok(Object.values(ui[language]).every(v=>v.trim().length>0));tenruslAssert.deepEqual(Object.keys(tenruslGetAllTranslations(language)).sort(),Object.keys(tenruslGetAllTranslations('id')).sort());}
 tenruslAssert.equal(tenruslNegotiateLanguage('ar-SA','ar',undefined,['id','en'],'id'),'id');
});

test('UI administrative labels reuse canonical kinds and preserve language parity',()=>{
 const ui=tenruslGetUiDictionary();
 for(const language of ['id','en','ar'] as const){
  for(const kind of ['kabupaten','kota','kabupaten_administrasi','kota_administrasi'] as const)tenruslAssert.equal(ui[language][`region_${kind}`],tenruslGetJenisName(kind,language));
  for(const key of ['primary_nav','footer_nav','docs_nav','toc_nav','docs_menu','reset_request'] as const)tenruslAssert.ok(ui[language][key].trim());
 }
});

test('Region types and live UI states have nonempty translations in every locale',()=>{
 const dict=tenruslGetUiDictionary();
 for(const lang of ['id','en','ar'] as const){
  const d=dict[lang];for(const key of ['region_kabupaten','region_kota','region_kabupaten_administrasi','region_kota_administrasi','pg_cancel_all','download_pin_status','download_pin_unknown','download_digest_invalid','quality_sources'] as const)tenruslAssert.ok(d[key]?.trim(),`${lang}:${key}`);
  tenruslAssert.equal(new Set([d.region_kabupaten,d.region_kota,d.region_kabupaten_administrasi,d.region_kota_administrasi]).size,4);
 }
});

import * as locale from '../../src/core/i18n.ts';
import * as geo from '../../src/core/geo-language.ts';
import type { TenRuslWilayahEntity } from '../../src/core/types.ts';
test('Localized number, currency, date, plural and templates follow Intl contract',()=>{
 for(const lang of ['id','en','ar'] as const){
  const loc=locale.tenruslLocaleFor(lang);
  tenruslAssert.equal(locale.tenruslFormatNumber(12345.6,lang),new Intl.NumberFormat(loc).format(12345.6));
  tenruslAssert.equal(locale.tenruslFormatCurrency(12000,lang),new Intl.NumberFormat(loc,{style:'currency',currency:'IDR',minimumFractionDigits:0,maximumFractionDigits:0}).format(12000));
  const date=new Date('2025-01-02T00:00:00Z'),options={year:'numeric',month:'long',day:'numeric',timeZone:'UTC'} as const;
  for(const value of [date,date.toISOString(),date.getTime()])tenruslAssert.equal(locale.tenruslFormatDate(value,lang,options),new Intl.DateTimeFormat(loc,options).format(date));
  tenruslAssert.equal(locale.tenruslDirection(lang),lang==='ar'?'rtl':'ltr');
  tenruslAssert.deepEqual({...locale.tenruslTranslateMultiple(['success','error'],lang)},{success:locale.tenruslTranslate('success',lang),error:locale.tenruslTranslate('error',lang)});
  tenruslAssert.ok(locale.tenruslGetLocalizedMessage('total_items',{count:2,item:'X'},lang).includes('2'));
  tenruslAssert.equal(Object.keys(locale.tenruslGetAllLevelNames(lang)).length,4);
 }
 tenruslAssert.equal(locale.tenruslFormatMessage('{count}:{missing}',{count:0}),'0:{missing}');
 tenruslAssert.equal(locale.tenruslPluralize(1,'city',undefined,'en'),'city');tenruslAssert.equal(locale.tenruslPluralize(2,'city','cities','en'),'cities');tenruslAssert.equal(locale.tenruslPluralize(2,'region',undefined,'en'),'regions');tenruslAssert.equal(locale.tenruslPluralize(2,'wilayah'),'wilayah');
 tenruslAssert.equal(locale.tenruslSelectPlural(2,{two:'two',other:'other'},'ar'),'two');tenruslAssert.equal(locale.tenruslSelectPlural(2,{other:'other'},'ar'),'other');
 const originalNow=Date.now;try{const now=Date.UTC(2025,0,2);Date.now=()=>now;for(const [ms,unit,amount] of [[86400000,'day',1],[-7200000,'hour',-2],[120000,'minute',2],[-5000,'second',-5]] as const){const date=now+ms;tenruslAssert.equal(locale.tenruslFormatRelativeTime(date,'en'),new Intl.RelativeTimeFormat('en-US',{numeric:'auto'}).format(amount,unit));}}finally{Date.now=originalNow;}
});
test('Geographic display paths and download metadata retain authoritative names and valid media types',()=>{
 const rows=tenruslRowsFixture();const province=rows.provinsi[0] as TenRuslWilayahEntity;const region=rows.kabupaten[0] as TenRuslWilayahEntity;
 for(const lang of ['id','en','ar'] as const){
  tenruslAssert.equal(geo.tenruslGetEntityShortName(region,lang),region.nama);
  tenruslAssert.equal(geo.tenruslGetEntityDisplayName(region,lang,{includeCode:true}),`${region.kode_kemendagri} - ${region.nama}`);
  const path=geo.tenruslGetEntityFullPath(region,[province],lang);tenruslAssert.ok(path.includes(province.nama)&&path.endsWith(region.nama));
  const localized=geo.tenruslLocalizeSearchResult(region,lang,[province]);tenruslAssert.equal(localized.display_name,region.nama);tenruslAssert.equal(localized.full_path,path);tenruslAssert.equal(localized.jenis_name,geo.tenruslGetJenisName('kota',lang));tenruslAssert.equal(geo.tenruslLocalizeSearchResult(province,lang).jenis_name,undefined);
  const meta=geo.tenruslBuildLocalizedMeta({version:'fixture'},lang);tenruslAssert.equal(meta.version,'fixture');tenruslAssert.ok(meta._localized);
  tenruslAssert.equal(geo.tenruslGetGeoErrorMessage('not_found',{},lang),locale.tenruslTranslateGeoError('not_found',{},lang));
  for(const [format,mime] of [['json','application/json'],['csv','text/csv'],['ndjson','application/x-ndjson']] as const){const info=geo.tenruslGetDownloadFileInfo(format,lang);tenruslAssert.equal(info.mime_type,mime);tenruslAssert.equal(info.extension,'.'+format);tenruslAssert.ok(info.description);}
 }
 tenruslAssert.equal(geo.tenruslNegotiateLanguage('id','en',undefined),'en');
});

test('Language fallback is deterministic for empty support, malformed ranges and restricted preferences',()=>{
 tenruslAssert.equal(locale.tenruslDetectLanguage('en',[]),'id');
 tenruslAssert.equal(locale.tenruslDetectLanguage(undefined,['en'],'id'),'en');
 tenruslAssert.equal(locale.tenruslDetectLanguage('en'.repeat(4097),['ar','en'],'ar'),'ar');
 tenruslAssert.equal(locale.tenruslDetectLanguage('*;q=0.9,en;q=0,id;q=0',['id','en','ar']),'ar');
 tenruslAssert.equal(locale.tenruslDetectLanguage('en;q=0.3,en;q=0.9,ar;q=0.8'),'en');
 tenruslAssert.equal(locale.tenruslDetectLanguage('en;q=0.8,ar;q=0.8'),'en');
 tenruslAssert.equal(locale.tenruslDetectLanguage('id;q=9,ar;q=0.7'),'ar');
 tenruslAssert.equal(locale.tenruslNegotiateLanguage('ar','not_a_locale',' EN-us '),'en');
 tenruslAssert.equal(locale.tenruslNegotiateLanguage('ar','en','id',['id','ar']),'id');
 const unknownLanguage='xx' as 'id';
 tenruslAssert.deepEqual(locale.tenruslGetAllTranslations(unknownLanguage),locale.tenruslGetAllTranslations('id'));
 tenruslAssert.equal(locale.tenruslTranslate('success',unknownLanguage),locale.tenruslTranslate('success','id'));
 tenruslAssert.equal(locale.tenruslTranslate('unknown_key' as 'success'),'unknown_key');
 tenruslAssert.equal(locale.tenruslGetLocalizedMessage('unknown_key' as 'total_items',{},unknownLanguage),'unknown_key');
 tenruslAssert.equal(locale.tenruslGetLocalizedMessage('total_items',{count:1,item:'X'},unknownLanguage),locale.tenruslGetLocalizedMessage('total_items',{count:1,item:'X'},'id'));
 const date=new Date('2025-01-02T00:00:00Z');const now=Date.now;
 try{Date.now=()=>date.getTime();tenruslAssert.equal(locale.tenruslFormatRelativeTime(date,'en'),new Intl.RelativeTimeFormat('en-US',{numeric:'auto'}).format(0,'second'));}finally{Date.now=now;}
});

# Davam etmək üçün kontekst (Claude üçün)

Yeni sessiyada ilk bunu oxu: bu fayl + `TODO.md`.

## İstifadəçi ilə iş qaydaları
- Həmişə Azərbaycanca yaz. Qısa yaz, tokenlərə qənaət et.
- Məzmun/səhnə/geyim agentləri üçün ucuz model (Sonnet). İşi kiçik agentlərə böl, hər agent öz faylında.
- Agentləri izləmə (poll etmə); bitəndə qısa xəbər ver.
- Commit mesajları Azərbaycanca; sonuna sessiyanın Co-Authored-By və Claude-Session sətirləri.
- **main-ə push = canlı sayt (GitHub Pages).** Hər dəfə istifadəçidən açıq icazə al. Əvvəl `claude/<mövzu>` budağına push, sonra soruş.
- Tag push 403 verir; geri qaytarma nöqtəsi üçün budaq istifadə et.
- Bədii məzmun: oyunçu terror aktı planlaya və ya ona qoşula bilməz (yalnız qarşısını alır/araşdırır). Silah, partlayıcı, hücum barədə əməli detal yoxdur. Zorakılıq ciddi göstərilir, şişirdilmir.
- Video promptlarına CLAUDE.md-dəki PS1/PS2 üslub mətni olduğu kimi əlavə olunur.

## Oyun: "Həyat, sən nə qəribəsən"
- Repo: bu qovluq. Canlı sayt: https://elshadguliyev1.github.io/H-yat/
- Vanilla JS PWA, oflayn, IndexedDB yaddaş. Köhnə həyatlar heç vaxt pozulmamalıdır.
- `engine.js`: `P` (oyunçu), `P.people` (NPC), `apply(fx)`, `log()`, seed-li RNG (`R`, `rnd`, `chance`, `pick`), `Cal`, rüb sistemi (`actsCap`, `actDays`), `ACTIONS` (fəaliyyətlər), `softenFx`/`tireFx`.
- Hadisələr: `data/events/*.json`, `js/interp.js` şərh edir. Modullar `globalThis.INTERP_EXT` ilə qeydiyyatdan keçir; `interp.js` onlardan SONRA yüklənməlidir (`tests/run.js` oxuma ardıcıllığında da).
- Modullar: `js/gig.js` (əlavə qazanc), `js/agents.js` (NPC agentləri), `js/intrigue.js` (mafiya/təhlükəsizlik), `js/prices.js` + `data/prices.json` (illərə görə qiymət), `js/world.js` + `data/abroad.json` (xaric, valyuta), `js/sound.js` + `js/sound_state.js` (adaptiv səs), `js/sport.js`, `js/soul.js`.
- Animasiya: `js/anim/` (rig, anim, director, stage, world, wardrobe, registry). Plugin API: `ANIM_API.md`. Pluginlər `js/anim/plugins/<ad>.js` + `index.js` manifestində bir sətir. Yeni: `ANIM.registerActionScene(id, ssenari)` → `Director.actionStage(a)` fəaliyyət kartında.
- Şəhər şəkilləri: `js/sprites.js` `cityArt(c)` (11 şəhər, raster sprite). Plan: `globalThis.CITY_SVG[şəhər] = opts => svg`, `cityArt` əvvəl onu yoxlasın.
- `sw.js`: CACHE adı (canlıda `heyat-v38`) + FILES massivi. Yeni fayl əlavə edəndə FILES-a yaz, yükləmədən əvvəl CACHE versiyasını artır.
- Testlər: `node tests/run.js` (~5 dəq, vm sandbox; const-lar görünmür → globalThis-ə çıxar). Son nəticə main-də 101/101.
- Brauzer yoxlaması: `python3 -m http.server 8805` + `docs/claude/g_smoke.cjs` (Playwright, iPhone 13).
- Agent qaydaları və simulyasiya hesabatları: `AGENT_BRIEF.md`, `SCENE_BRIEF.md`, `LIFE_PLAN.md`, `sim_*_report.md`. Qiymət araşdırması: `prices_*.json`.

## Budaqlar
- `main`: canlı sayt (v38).
- `claude/seher-ses`: səs düyməsi, səhnə qoşulma nöqtəsi, ağıl düzəlişi (test edilməyib), bu sənədlər. Sayta yüklənməyib.
- `claude/canli-dunya`: main ilə eyni (birləşdirilib).

## Müsahibə saytı (`musahibe/`)
- Canlı: https://elshadguliyev1.github.io/H-yat/musahibe/ (SW v25). Tək `index.html`, 5 tema (`css/themes.css`, `js/fx.js`), `js/ambient.js` sakit musiqi.
- Geri qaytarma budağı: `claude/musahibe-redesign-oncesi`.
- `server/Code.gs`: `ADMIN_SIFRE = "BURAYA-SIFRE-YAZIN"` sətrinə toxunma (əsl şifrə yalnız istifadəçinin Apps Script-indədir). İstifadəçi `qurulum`-u yenidən işlətməməlidir.
- Tibbi müayinə/attestasiya tarixləri yalnız Excel-dən gəlir.
- Namizəd/işçi məlumatları üçüncü tərəfə getməz. Testlərdə yalnız uydurma adlar və `musahibe/tools/mock_server.cjs` (port 8795). Əsl API-yə testdə müraciət yoxdur.
- Dizayn qaydaları: `HR_BRIEF.md`.

# Ortaq brif — "Həyat, sən nə qəribəsən…" (bütün agentlər əvvəlcə bunu oxusun)

## Layihə
Azərbaycan dilində mətn əsaslı həyat simulyatoru (BitLife tipli janr, orijinal oyun). Statik PWA, GitHub Pages.
- Vanilla HTML/CSS/JS, framework və xarici asılılıq YOXDUR. Hər şey offline işləməlidir.
- `index.html` — bütün UI (renderStart, renderCreate, renderGame, panelLife/Act/Soc/Ppl/Me, showNextEvent, sheet(html, cls), renderEnd, bookReader, toast).
- `engine.js` — əsas mühərrik: `P` (aktiv həyat), `newLife`, `advanceQuarter`, `playYear`, `die`, `ACTIONS` (fəaliyyətlər: `{id,t,icon,min,max,cost,if,fx,r,after,special}`), `TRAITS`, `migrateLife` + `LIFE_VERSION` (indi 9), `recordChoice`, `lifeSummary`.
- `js/*.js` modullar, index.html-də bu sırayla yüklənir: core, db, engine, career, justice, sport, team, club, politics, items, family, place, kin, art, sprites, trade, fall, book, soul, interp.
  - `js/core.js`: seeded `R()`, `rnd(a,b)`, `pick`, `chance`, `clamp`. Kriminal/məhkəmə: `js/justice.js` (`inPrison`, `hasRecord`, `P.legal`). Kitab: `js/book.js`, `js/soul.js` (`soulReport`, `finalScene`, `whatIf`, `traitHit`). Qohumlar/ölümdən sonra: `js/kin.js`. İllüstrasiyalar: `js/art.js`, `js/sprites.js`.
- Hadisələr JSON-dadır: `data/events/*.json`, `js/interp.js` interpretatoru ilə (`Interp.validate`, `Interp.choose`, `Interp.byId`, `Interp.lib`). Nümunə üçün `data/events/life3.json`-a bax (zəncirlər `schedule`, `remember`, `cond`, `odds`, `trait`).
  Yeni JSON faylı əlavə edəndə onu 3 yerə yaz: `index.html` EVENT_FILES, `sw.js` FILES, `tests/run.js` EVENT_FILES.
- Dizayn sistemi: `css/app.css` ("Kəhrəba gecə": tünd fon, fil sümüyü mətn, kəhrəba vurğu; tokenlər `--accent`, `--surface`, `--r-lg`, `--ease` və s.). Yeni UI bu tokenlərlə yazılsın.
- Service worker `sw.js`: `FILES` siyahısı + keş adı `heyat-v32`. Yeni fayl əlavə etsən FILES-ə yaz; keş versiyasını DƏYİŞMƏ (birləşdirmədə mən qaldıracağam).
- Yaddaş: IndexedDB (`js/db.js`). Saxlanan strukturu pozma. `P`-yə yeni sahə əlavə edirsənsə, köhnə həyatlar üçün `if (!P.x) ...` kimi təhlükəsiz default ver (LIFE_VERSION-u dəyişmə; lazımdırsa migrateLife-də `L.x = L.x || ...` sətri əlavə et).

## Qaydalar
1. YALNIZ sənə verilmiş qovluqda işlə (məs. `/home/user/hw-kriminal`). Başqa qovluqlara, xüsusilə `/home/user/h-yat`-a toxunma.
2. Mümkün qədər YENİ fayllarda işlə (yeni `js/xxx.js`, yeni `data/events/xxx.json`). Ortaq fayllarda (index.html, engine.js, css/app.css, sw.js, tests/run.js) dəyişikliyi minimal və lokal saxla ki, başqa agentlərin işi ilə birləşdirmək asan olsun. Ortaq faylda böyük bloku yenidən yazma.
   Yeni js modulu index.html-də `<script src="js/soul.js"></script>` sətrindən SONRA, `interp.js`-dən ƏVVƏL qoşulsun; testlərdə də `tests/run.js` sandbox-unda `read("js/soul.js")`-dan sonra.
3. Oyun təsadüfiliyi seeded `R()`-dir. UI/animasiya/səs kodu `R()`, `rnd`, `pick`, `chance` çağırmamalıdır (yalnız `Math.random`), yoxsa oyun nəticələri dəyişir.
4. Bütün oyun mətni təbii, səlis Azərbaycan dilində. Real şəxslərin adı/məlumatı yoxdur. Real dünyada zərərli konkret təlimat yoxdur (cinayət mexanikası oyun abstraksiyasıdır).
5. Dekorativ, heç nə etməyən düymə olmasın. Hər yeni mexanikanın oyuna real, uzunmüddətli təsiri olsun.
6. Mobil-first (iPhone 390px), üfüqi daşma yoxdur, `prefers-reduced-motion` hörmət olunur.
7. Test: `cd <qovluğun> && node tests/run.js` — mövcud 43 test keçməlidir. Öz sisteminə ən azı 1–2 yeni avtomatik test əlavə et (`tests/run.js`-dəki `test("...", () => {...})` nümunəsi ilə; sandbox `S.` vasitəsilə qlobal funksiyalara çatır).
8. Brauzer yoxlaması: Playwright quraşdırılıb (`require('playwright')`, `chromium.launch()`). Öz qovluğundan `python3 -m http.server <PORT>` işə sal (sənə verilən portu istifadə et), işin bitəndə yalnız öz serverini dayandır (`pkill -f "http.server <PORT>"`). Ekran şəkillərini `/tmp/claude-0/s/516722316490/scratchpad/` qovluğuna `<adın>_*.png` adı ilə yaz. Konsolda xəta olmamalıdır.
9. İşin sonunda öz budağında commit et (push ETMƏ). Commit mesajı Azərbaycan dilində, sonunda:
   ```
   Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01MN3nd3BVFGzYv88b2LR3mr
   ```
   Commit/kodda model adı yazma.
10. Bash bəzən heredoc-u bloklayır: onda skripti `.py` faylına yazıb `python3` ilə işlət.
11. Yekun hesabatın (mənə) qısa olsun: nə əlavə etdin (fayllar), ortaq fayllarda hansı sətirlərə toxundun, test nəticəsi, məlum problemlər.

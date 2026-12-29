# Popeyes HR — yeni görünüş (ortaq brief)

Layihə: `/home/user/h-yat/musahibe/` — tək səhifəli PWA. Bütün HTML+CSS+JS `index.html` içindədir (CSS ~12–524 sətir, JS ~862–1772). Server Google Apps Script-dir (`server/Code.gs`).

## Mütləq qaydalar
- `index.html`-in mövcud CSS, HTML və JS-inə, `server/Code.gs`-ə, `sw.js`-in məntiqinə TOXUNMA. İstisna: yalnız briefdə adı çəkilən kiçik hook-lar, onları da agent özü əlavə etmir, ehtiyac varsa yekun hesabatda yazır.
- Hər agent YALNIZ öz faylına yazır:
  - Dizayn agenti: `musahibe/css/themes.css`
  - Hərəkət/səs agenti: `musahibe/js/fx.js`
- git commit/push ETMƏ. Başqa agentin faylını dəyişmə.
- Real serverə (script.google.com) heç bir sorğu göndərmə. Real şəxs məlumatı yoxdur, istifadə etmə.
- Bütün UI mətnləri Azərbaycan dilində olmalıdır.

## Rejimlər (kontrakt)
`document.documentElement.dataset.theme` dəyərləri: `classic`, `popeyes` (standart), `executive`, `playful`, `minimal`. localStorage açarı: `musahibe-theme`. `index.html` başında kiçik skript onu rəngləmədən əvvəl qoyur.
- `classic` = original dizayn PİKSELƏ QƏDƏR eyni. `themes.css` bütün qaydaları `html[data-theme="popeyes"]` və s. altında yazır, classic üçün heç bir qayda olmur. `fx.js` classic rejimdə heç bir görünüş dəyişikliyi etmir. Yeganə istisna rejim dəyişdirici düyməsidir, geri qayıtmaq üçün lazımdır.
- Rejim dəyişəndə səhifə yenidən yüklənmir, məlumat və açıq səhifə qalır.

## Marka
Popeyes narıncısı `#E35205` (mövcud `--or`), tünd göy `#1C2841` (`--nv`), krem `#FFF8ED` (`--cr`), ağ, balanslı tünd səthlər. Uşaq cizgi filmi üslubu olmasın, həddən çox narıncı fon olmasın, adi şablon dashboard görünüşü olmasın.

## Saxta API ilə sınaq
```
node /home/user/h-yat/musahibe/tools/mock_server.cjs 8795 &     # (artıq işləyirsə, təkrar başlatma)
cd /home/user/h-yat/musahibe && python3 -m http.server 8793 &
URL: http://localhost:8793/index.html?api=http://localhost:8795/
Giriş: admin / test (bütün bölmələr), filial / test (restoran hesabı)
```
Nümunə Playwright skripti: `musahibe/tools/login_smoke.cjs`. JS qapalı blokdadır: `go()` qlobal deyil, bölmələrə `.nav a[data-view=...]` klikləri ilə keç.
Bölmələr: `#v-login`, `#v-dash`, `#v-cand`, `#v-med` (tablar: tibbi müayinə, 50% ödəniş, attestasiya, hamısı), `#v-users`.
Drawer və modallar: `dialog.drawer` (`#dInvite`, `#dReg`, `#dDetail`, `#dNotif`, `#dEmp`, `#dImp`), `dialog.modal`.
Toast: `.toasts .toast`. Mobil alt naviqasiya: `nav.bnav`. Yan panel: `aside.side`.
Brauzer: Playwright quraşdırılıb, `require('playwright')` işləyir, `playwright install` etmə.
Ekran şəkilləri: `/tmp/claude-0/s/516722316490/scratchpad/hr/` qovluğuna.

## Keyfiyyət
- `prefers-reduced-motion`-a hörmət et. Layout shift olmasın. Klaviatura ilə istifadə qorunsun. Kontrast WCAG AA.
- Mobil (iPhone 13), planşet (iPad), desktop (1440): üfüqi sürüşmə, xırda mətn və üst-üstə düşən element olmasın.
- Yeni asılılıq, CDN və şrift yükləmə olmasın. Offline PWA işləməlidir.
- Konsolda xəta olmasın.

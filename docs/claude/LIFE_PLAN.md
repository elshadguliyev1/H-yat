# "Həyat, sən nə qəribəsən" — canlı dünya planı (agentlər üçün ortaq sənəd)

Repo: /home/user/h-yat (vanilla JS PWA). Mühərrik: engine.js (P = oyunçu vəziyyəti, P.people = NPC-lər, apply(fx), log(), chance(), rnd(), pick(), clamp(), Cal.*, P.sched planlı hadisələr, P.day günlər, rüb = 3 ay).
UI: index.html (render, sheet(), sidePicker() ~717, useAct(), actsCap(), actDays). Hadisələr: data/events/*.json, şərtlər/effektlər: js/interp.js. Modullar: js/*.js (kin.js bağlar, family.js npcLifeTick, career.js iş/maaş/kredit, world.js mühacirət, place.js məkan, sound.js səs, book.js həyat kitabı, meta.js nailiyyətlər).
Testlər: `node tests/run.js` (~4 dəq, 73 test, vm sandbox-da; const-lar sandbox-da görünmür → globalThis.X və ya function declaration). Hər yeni sistem üçün test əlavə et.

## Ümumi qaydalar
- Köhnə yaddaşları (IndexedDB) SIFIRLAMA: yeni sahələr lazy init (P.x = P.x || ...), LIFE_VERSION dəyişmə ehtiyacı varsa miqrasiya yaz.
- Offline PWA: yeni js faylları index.html-də <script> + sw.js FILES; sw CACHE-i mən dəyişəcəm.
- Oyun təsadüfiliyi yalnız mövcud seeded RNG (R()/rnd/chance/pick) ilə — Math.random oyun məntiqində YOX (səs istisna).
- Bütün mətnlər Azərbaycan dilində, təbii, real həyata uyğun (Azərbaycan konteksti: ₼, Bakı/rayonlar, Bolt/Wolt kuryer, taksi, repetitor, bazarda satış, mövsümi meyvə yığımı, tikinti köməkçisi, toy/yas mərasimləri).
- Ağır AI çağırışı yoxdur: qaydaya əsaslanan, hadisə yönümlü, ucuz simulyasiya. Rüb tick-i < 2 ms.
- git commit ETMƏ (mən birləşdirəcəm). Yalnız öz faylların + minimal hook-lar.

## 15 ideya (qısa)
1. Gig bazarı (frilans islahatı) — bacarıq, reputasiya, müştəri tapılması, rədd, ödənişsiz iş, gecikmiş ödəniş, mübahisə, vergi/komissiya, avadanlıq/internet, gün və enerji.
2. Əlavə gəlir növləri — kuryer, taksi, part-time satış, restoran növbəsi, repetitor, mövsümi kənd təsərrüfatı, tikinti köməkçisi, həftəsonu işi, köhnə əşya satışı, evdə kiçik biznes, təmir, konsaltinq, kontent, onlayn frilans, müvəqqəti müqavilə — hər birinin şərti, gəliri, vaxtı, xərci, riski.
3. Fürsət şəbəkəsi — fürsətlər avtomatik deyil: dostlar, qohumlar, keçmiş həmkarlar, elanlar, sosial media, reputasiya, təsadüfi görüş, keçmiş qərarlar. Münasibətin iqtisadi dəyəri var, amma zəmanət yoxdur. Fürsətin son müddəti var (qaçırılan fürsətlər).
4. Avtonom NPC agentləri — hər NPC-nin motivasiyası, məqsədi, xarakteri (5 əsas xüsusiyyət), pulu/vəziyyəti, işi, yaddaşı. Rüblük ucuz tick: iş dəyişir, köçür, evlənir, uşaq, borc, uğur, iflas, mübahisə, barışıq — oyunçunu gözləmədən.
5. NPC yaddaşı — yüngül qeydlər (kim nə vaxt kömək etdi/xəyanət etdi/küsdü), illər sonra geri dönür: kömək etdiyin adam kömək edir, xəyanət etdiyin imtina edir.
6. Dünya hadisələri NPC vəziyyətindən doğur — dost varlanır, qardaş xaricə köçür, keçmiş sevgili evlənir, həmkar biznes açır, şirkət bağlanır, qonşu borc istəyir, uşaq valideyndən fərqli arzu seçir.
7. "Həyat ədalətli deyil" — nəticə modeli: yaxşı qərar ≠ zəmanətli yaxşı nəticə (gizli şans + struktur amillər: məzun işsizliyi, görünməyən zəhmət, riskli biznesin uğuru, varlı amma tənha). Məntiqli əlaqə saxlanır.
8. Maliyyə təzyiqi — gözlənilməz tibbi xərc, kirayə artımı, iş itkisi, təcili fond, qohumlara dəstək, kredit tarixi, borc təzyiqi; çətin seçimlər (telefon al / borc ödə / kirayə üçün yığ / qohuma kömək).
9. Gizli reputasiya (icma + peşəkar) — sözünə əməl, borcunu qaytarmaq, kömək, dedi-qodu; məhəllə/şəhər yaddaşı; fürsətlərə və etibara təsir.
10. Sosial təbəqə və mobillik — gəlir+təhsil+əlaqələrdən təbəqə; qapılar açır/bağlayır; nəsillərarası ötürülür.
11. Yaşla dəyişən ambisiyalar — 15, 25, 40, 60 yaşda arzular yenidən formalaşır; çatılmayan arzu → peşmanlıq, çatılan → məmnuniyyət/boşluq.
12. Ailə sirləri — gizli qohum, köhnə borc, övladlığa götürülmə, mirasdakı sürpriz; doğru anda açılır.
13. Gözlənilməz görüşlər və nostalji — uşaqlıq dostu illər sonra qayıdır; yaşlılıqda xatirələr (həyat kitabından) musiqi ilə.
14. Qaçırılmış fürsətlər və peşmanlıq jurnalı — "Bu yolu seçsəydin..." ; yaşlılıqda peşmanlıq/barışıq.
15. Nəsillərarası nəticələr — sənin reputasiyan, borcun, mirasın, təbəqən övladların başlanğıcına təsir edir.
16. Adaptiv səs — emosiya/hadisə/hava/məkan qatları, crossfade, kateqoriyalı kitabxana, ayrı səs səviyyələri.

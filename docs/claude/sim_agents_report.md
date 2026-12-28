# Avtonom NPC agentləri — simulyasiya hesabatı

200 tam həyat (seed 900000…900199), ümumi vaxt 23.3 s.

## Həyat başına
- Göstərilən agent səhnələri (data/events/agents.json): orta **15.6**, median 16, max 29
- Avtonom NPC vəziyyət dəyişiklikləri (iş tapdı/itirdi, biznes, borc, evləndi, uşaq, köçdü, qayıtdı, küsdü, barışdı…; səhnəsiz): orta **152.5**
- Eyni mətnin bir həyatda təkrarı: orta 0.06 təkrar/həyat; təkrarı olan həyatlar 11/200
  - 1×: «Yuxarıda vəzifə boşaldı. Hamı bilirdi ki, sıra sənindir: göstəriciləri…»
  - 1×: «Lamiyə səni yanına çağırdı: “Sənin necə çalışdığını illərdir görürəm. …»
  - 1×: «İşdə pıçıltılar gəzir. Mühasibatlıqdan eşitdim: bankla problem var, he…»
  - 1×: «İşdə pıçıltılar gəzir. Deyirlər, sahiblər şirkəti satmaq istəyir. Son …»
  - 1×: «Bu gün hamını böyük zala yığdılar. Direktor kağızdan oxuyurdu, səsi ti…»

## Rüb tick-i (agentsTick) müddəti
- 58776 çağırış: orta 0.041 ms, median 0.027 ms, p95 0.116 ms, p99 0.170 ms, max 1.99 ms (hədəf < 2 ms)

## NPC əhalisi (canlı, aktiv rollar) yaşa görə
- 5–17: orta 7.0, max 14
- 18–29: orta 8.4, max 16
- 30–44: orta 8.7, max 29
- 45–59: orta 8.2, max 34
- 60–74: orta 6.1, max 40
- 75+: orta 4.3, max 35

## Hadisə növlərinin paylanması
- npc_ag_xat: 365 (1.82/həyat, 11.7%)
- npc_ag_pesman: 283 (1.42/həyat, 9.1%)
- npc_ag_xeste: 204 (1.02/həyat, 6.5%)
- npc_ag_amb15: 200 (1.00/həyat, 6.4%)
- npc_ag_amb25: 194 (0.97/həyat, 6.2%)
- npc_ag_dava: 189 (0.94/həyat, 6.0%)
- npc_ag_amb40: 187 (0.94/həyat, 6.0%)
- npc_ag_amb60: 179 (0.90/həyat, 5.7%)
- npc_ag_tanis: 127 (0.64/həyat, 4.1%)
- npc_ag_borc: 123 (0.61/həyat, 3.9%)
- npc_ag_issiz: 121 (0.60/həyat, 3.9%)
- npc_ag_xeyanet: 93 (0.47/həyat, 3.0%)
- npc_ag_haqsiz: 79 (0.40/həyat, 2.5%)
- npc_ag_sans: 67 (0.34/həyat, 2.1%)
- npc_ag_tenha: 65 (0.33/həyat, 2.1%)
- npc_ag_sirr_borc: 63 (0.32/həyat, 2.0%)
- npc_ag_varl: 58 (0.29/həyat, 1.9%)
- npc_ag_kin: 51 (0.26/həyat, 1.6%)
- npc_ag_qayid: 50 (0.25/həyat, 1.6%)
- npc_ag_sirr_miras: 46 (0.23/həyat, 1.5%)
- npc_ag_borcq: 43 (0.21/həyat, 1.4%)
- npc_ag_biz: 41 (0.20/həyat, 1.3%)
- npc_ag_sirr_xala: 41 (0.20/həyat, 1.3%)
- npc_ag_sirr_ovlad: 36 (0.18/həyat, 1.2%)
- npc_ag_yaxsi: 35 (0.17/həyat, 1.1%)
- npc_ag_geri: 32 (0.16/həyat, 1.0%)
- npc_ag_qdost: 32 (0.16/həyat, 1.0%)
- npc_ag_sirket: 27 (0.14/həyat, 0.9%)
- npc_ag_sirket2: 22 (0.11/həyat, 0.7%)
- npc_ag_mezun: 21 (0.10/həyat, 0.7%)
- npc_ag_usaq: 15 (0.07/həyat, 0.5%)
- npc_ag_bizr: 14 (0.07/həyat, 0.4%)
- npc_ag_ex: 12 (0.06/həyat, 0.4%)
- npc_ag_borcu: 10 (0.05/həyat, 0.3%)

## Nümunə hekayələr (ilk 3 həyatdan)

### seed 900000 — 73 yaş yaşadı; reputasiya com 55 / pro 65 / fam 84; qaçırılmış fürsət 4
- **14 yaş** (npc_ag_dava): Ailədə küsülülük var: Fatimə ilə Vüqar danışmırlar. Böyüklər küsüb, sən isə arada qalmısan. İkisi də ayrı-ayrılıqda sənə zəng edib öz haqlı olduğunu danışır. → _Fatimənin tərəfini tut_
- **15 yaş** (npc_ag_amb15): On beş yaş: dünyanın sənə nə qədər böyük göründüyü yaş. Bu gün özünə sual verdin: böyüyəndə nə istəyirəm, doğrudan? → _Məşhur olmaq_
- **22 yaş** (npc_ag_tanis): Anan Fatimə sirli-sirli gülümsəyirdi: “Bir nəfər var, adı Arzu. Çox yaxşı insandır. Bir dəfə görüşün, nə itirirsən?” → _“Hələ hazır deyiləm”_
- **24 yaş** (npc_ag_borc): Axşam qapı döyüldü. İş yoldaşın Səbinə idi, gözlərini qaçırırdı. Bankdan götürdüyü kredit boğazına çıxıb. “1.400 ₼ lazımdır. Qaytaracağam, and içirəm.” → _“İndi özüm də çətindəyəm”_
- **25 yaş** (npc_ag_amb25): 15 yaşında məşhur olmaq istəyirdin. Alınmadı. Hərdən gecələr bu barədə düşünürsən. İyirmi beş yaş: yolların ayrıldığı yer. Qarşıdakı on ildən nə istəyirsən? → _Xaricdə yaşamaq_
- **28 yaş** (npc_ag_xeste): Baban Vüqar xəstəxanadadır. Həkim dəhlizdə səni kənara çəkdi: “Ciddi müalicə lazımdır. Özəl klinikada təxminən 8.700 ₼ tutacaq. Dövlət xəstəxanasında növbə uzundur.” → _Ən yaxşı klinikaya apar (8.700 ₼)_
- **36 yaş** (npc_ag_xeste): Anan Fatimə xəstəxanadadır. Həkim dəhlizdə səni kənara çəkdi: “Ciddi müalicə lazımdır. Özəl klinikada təxminən 8.800 ₼ tutacaq. Dövlət xəstəxanasında növbə uzundur.” → _Dövlət xəstəxanasında müalicə etdir_
- **38 yaş** (npc_ag_sirr_miras): Notariusdan zəng gəldi. Heç tanımadığın uzaq bir qohum, babanın xalası qızı, Şamaxı rayonundakı bağ evini sənə vəsiyyət edib. Evin dəyəri təxminən 19.000 ₼. Qohumlar arasında artıq söz-söhbət başlayıb: “Niyə ona?” → _Kənd məktəbinə bağışla_
- **40 yaş** (npc_ag_amb40): 25 yaşında xaricdə yaşamaq istəyirdin. Bacardın. Bu, kiçik iş deyildi. Qırx yaş. Daha “hər şey qabaqdadır” demək olmur, “hər şey arxadadır” da demək olmur. Bundan sonra nə vacibdir? → _Öz evimə sahib olmaq_
- **43 yaş** (npc_ag_biz): Dostun Zaur kafe açmaq qərarına gəlib. Gecə saat on birdə zəng etdi: “Ortaq ol. 18.000 ₼ lazımdır. Riskdir, bilirəm, amma mən bu işə inanıram.” → _“Bu iş batacaq” de_
- **60 yaş** (npc_ag_amb60): 40 yaşında öz evinə sahib olmaq istəyirdin. Alınmadı. Hərdən gecələr bu barədə düşünürsən. Altmış yaş. Saçlar ağarıb, amma ürək hələ nəsə istəyir. Qalan illərdən nə istəyirsən? → _Küsülü olduqlarımla barışmaq_
- **66 yaş** (npc_ag_pesman): Gecə yuxun qaçdı. Yenə o fikir: «Fatimə səni Arzu ilə tanış etmək istəyirdi. “Hazır deyiləm” dedin.» Bu yolu seçsəydin, indi harada olardın? → _Dəftərə yaz_
- **67 yaş** (npc_ag_xat): Köhnə bir qutuda bir şəkil tapdın və birdən yadına düşdü: 35 yaşında dostlarla səyahət. Elə bil dünən idi. → _Heç kimə demə, sadəcə xatırla_

Həyat kitabından:  O illərdə ölkədə iqtisadi durğunluq başladı: iş elanları azaldı, qiymətlər artdı.  On beş yaşında məşhur olmaq arzulayırdı.  Həyat başqa yola apardı və bu arzu bir küncdə, köhnə məktublar kimi qaldı.

### seed 900001 — 86 yaş yaşadı; reputasiya com 52 / pro 55 / fam 31; qaçırılmış fürsət 3
- **15 yaş** (npc_ag_amb15): On beş yaş: dünyanın sənə nə qədər böyük göründüyü yaş. Bu gün özünə sual verdin: böyüyəndə nə istəyirəm, doğrudan? → _Tez pul qazanmaq_
- **24 yaş** (npc_ag_mezun): Diplom əlində, otuz yerə CV göndərilib. Cavab verən üç yerin üçü də “təcrübə lazımdır” yazıb. Bu il iqtisadiyyat durğundur: şirkətlər işçi götürmür, əksinə, ixtisar edir. Kursundan iyirmi nəfərdən cəmi üçü iş tapıb, onların da ikisi tanışlıqla. → _İxtisasdan kənar işə gir_
- **25 yaş** (npc_ag_amb25): 15 yaşında tez pul qazanmaq istəyirdin. Alınmadı. Hərdən gecələr bu barədə düşünürsən. İyirmi beş yaş: yolların ayrıldığı yer. Qarşıdakı on ildən nə istəyirsən? → _Öz işimi qurmaq_
- **27 yaş** (npc_ag_varl): Anan Esmira indi hamının dilindədir. Xaricdə illərlə yığdığı pulla qayıdıb tikinti işinə girdi. Ailə məclislərində indi hamı onun sözünə qulaq asır, qohumlar məsləhəti ondan soruşur. → _Ürəkdən təbrik et_
- **31 yaş** (npc_ag_xeste): Anan Esmira xəstəxanadadır. Həkim dəhlizdə səni kənara çəkdi: “Ciddi müalicə lazımdır. Özəl klinikada təxminən 8.200 ₼ tutacaq. Dövlət xəstəxanasında növbə uzundur.” → _Ən yaxşı klinikaya apar (8.200 ₼)_
- **34 yaş** (npc_ag_sans): Orxan səni yanına çağırdı: “Sənin necə çalışdığını illərdir görürəm. Bir tanışım adam axtarır. Diplom soruşmur, adam soruşur. Getmək istəyirsən?” → _Utan, imtina et_
- **37 yaş** (npc_ag_haqsiz): Yuxarıda vəzifə boşaldı. Hamı bilirdi ki, sıra sənindir: göstəricilərin ən yaxşısı idi. Amma əmr iş yoldaşın Leylanın adına çıxdı. Müdirlə hər həftəsonu balığa gedirlər. Qərar orada, qayığın içində verilib. → _Başqa iş axtarmağa başla_
- **40 yaş** (npc_ag_amb40): 25 yaşında öz işini qurmaq istəyirdin. Bacardın. Bu, kiçik iş deyildi. Qırx yaş. Daha “hər şey qabaqdadır” demək olmur, “hər şey arxadadır” da demək olmur. Bundan sonra nə vacibdir? → _Ailə qurmaq_
- **54 yaş** (npc_ag_dava): Ailədə küsülülük var: Esmira ilə Səbuhi danışmırlar. Köhnə ev, miras söhbəti: kim nəyi haqq edir, kim nə vaxt kömək edib. İkisi də ayrı-ayrılıqda sənə zəng edib öz haqlı olduğunu danışır. → _Esmiranın tərəfini tut_
- **56 yaş** (npc_ag_varl): Həyat yoldaşın Səbuhi indi hamının dilindədir. Açdığı avtoservis iki ildə ayağa qalxdı: səhərdən gecəyə qədər işləyirdi. Ailə məclislərində indi hamı onun sözünə qulaq asır, qohumlar məsləhəti ondan soruşur. → _Borc istə_
- **59 yaş** (npc_ag_geri): 3 il əvvəl Səbuhi sənə 10.000 ₼ borc vermişdi. Bu gün zəng etdi. Əvvəl hal-əhval, sonra bir az sükut, sonra: “O məsələ yadındadır?”  → _“Hansı borc? O, hədiyyə idi”_
- **60 yaş** (npc_ag_amb60): 40 yaşında ailə qurmaq istəyirdin. Alınmadı. Hərdən gecələr bu barədə düşünürsən. Altmış yaş. Saçlar ağarıb, amma ürək hələ nəsə istəyir. Qalan illərdən nə istəyirsən? → _Küsülü olduqlarımla barışmaq_
- **62 yaş** (npc_ag_pesman): Gecə yuxun qaçdı. Yenə o fikir: «15 yaşında tez pul qazanmaq istəyirdin, amma həyat başqa yola apardı.» Bu yolu seçsəydin, indi harada olardın? → _Özünlə barış_
- **67 yaş** (npc_ag_xat): Bazarda bir qoxu səni 40 yaşına apardı: 30 illik məzun görüşü. Bir anlıq dayandın, gülümsədin. → _Köhnə bir yaxına zəng et_

Həyat kitabından:  O illərdə ölkədə iqtisadi durğunluq başladı: iş elanları azaldı, qiymətlər artdı.  On beş yaşında tez pul qazanmaq arzulayırdı.  Həyat başqa yola apardı və bu arzu bir küncdə, köhnə məktublar kimi qaldı.

### seed 900002 — 75 yaş yaşadı; reputasiya com 66 / pro 87 / fam 69; qaçırılmış fürsət 0
- **15 yaş** (npc_ag_amb15): On beş yaş: dünyanın sənə nə qədər böyük göründüyü yaş. Bu gün özünə sual verdin: böyüyəndə nə istəyirəm, doğrudan? → _Xaricdə yaşamaq_
- **21 yaş** (npc_ag_dava): Ailədə küsülülük var: Xəyalə ilə Rauf danışmırlar. Köhnə ev, miras söhbəti: kim nəyi haqq edir, kim nə vaxt kömək edib. İkisi də ayrı-ayrılıqda sənə zəng edib öz haqlı olduğunu danışır. → _Xəyalənin tərəfini tut_
- **25 yaş** (npc_ag_amb25): 15 yaşında xaricdə yaşamaq istəyirdin. Bacardın. Bu, kiçik iş deyildi. İyirmi beş yaş: yolların ayrıldığı yer. Qarşıdakı on ildən nə istəyirsən? → _Karyerada yüksəlmək_
- **27 yaş** (npc_ag_borc): Axşam qapı döyüldü. İş yoldaşın Orxan idi, gözlərini qaçırırdı. Kirayəni üç aydır ödəyə bilmir. “2.200 ₼ lazımdır. Qaytaracağam, and içirəm.” → _Yarısını ver (1.100 ₼)_
- **29 yaş** (npc_ag_borcq): 2 il əvvəl iş yoldaşın Orxana 1.100 ₼ borc vermişdin. Çoxdan unutmuşdun. Bu gün o, qapında dayanıb, əlində bir zərf. → _“Saxla, sənə lazımdır”_
- **31 yaş** (npc_ag_xeyanet): Elnur sənin hazırladığın layihəni müdirə öz adı ilə təqdim edib. İclasda hamı onu təbrik edirdi. → _Əlaqəni kəs_
- **33 yaş** (npc_ag_qdost): Küçədə biri arxadan adını çağırdı. Döndün: Elnur. Uşaqlıq dostun. Axırıncı dəfə 9 yaşında bir-birinizi doğru-dürüst görmüşdünüz. İndi hüquqşünas, evlidir, 1 uşağı var. → _Nömrə al: “Zəng edərəm”_
- **33 yaş** (npc_ag_sirr_ovlad): Atan Rauf səni yanına çağırdı. Əlləri titrəyirdi: “Ölməmişdən əvvəl bunu bilməlisən. Mən o evin doğma övladı deyiləm. Məni körpə ikən götürüblər. İndiyə qədər bunu heç kimə deməmişəm.” → _“Bu, heç nəyi dəyişmir” de, mövzunu bağla_
- **33 yaş** (npc_ag_xeste): Atan Rauf xəstəxanadadır. Həkim dəhlizdə səni kənara çəkdi: “Ciddi müalicə lazımdır. Özəl klinikada təxminən 2.600 ₼ tutacaq. Dövlət xəstəxanasında növbə uzundur.” → _Xərci qardaş-bacı ilə böl_
- **37 yaş** (npc_ag_haqsiz): Yuxarıda vəzifə boşaldı. Hamı bilirdi ki, sıra sənindir: göstəricilərin ən yaxşısı idi. Amma əmr iş yoldaşın Aytənin adına çıxdı. Müdirlə hər həftəsonu balığa gedirlər. Qərar orada, qayığın içində verilib. → _Başqa iş axtarmağa başla_
- **40 yaş** (npc_ag_amb40): 25 yaşında karyerada yüksəlmək istəyirdin. Bacardın. Bu, kiçik iş deyildi. Qırx yaş. Daha “hər şey qabaqdadır” demək olmur, “hər şey arxadadır” da demək olmur. Bundan sonra nə vacibdir? → _Ailə qurmaq_
- **49 yaş** (npc_ag_haqsiz): Yuxarıda vəzifə boşaldı. Hamı bilirdi ki, sıra sənindir: göstəricilərin ən yaxşısı idi. Amma əmr iş yoldaşın Aytənin adına çıxdı. Müdirlə hər həftəsonu balığa gedirlər. Qərar orada, qayığın içində verilib. → _Müdirə şikayət et_
- **54 yaş** (npc_ag_xeste): Anan Lalə xəstəxanadadır. Həkim dəhlizdə səni kənara çəkdi: “Ciddi müalicə lazımdır. Özəl klinikada təxminən 8.400 ₼ tutacaq. Dövlət xəstəxanasında növbə uzundur.” → _Ən yaxşı klinikaya apar (8.400 ₼)_
- **60 yaş** (npc_ag_amb60): 40 yaşında ailə qurmaq istəyirdin. Bacardın. Bu, kiçik iş deyildi. Altmış yaş. Saçlar ağarıb, amma ürək hələ nəsə istəyir. Qalan illərdən nə istəyirsən? → _Küsülü olduqlarımla barışmaq_

Həyat kitabından: ” On beş yaşında qarşısına bir arzu qoymuşdu: xaricdə yaşamaq.  Vaxtilə verdiyi borc illər sonra qayıtdı.  Uşaqlığı orta təbəqə ailəsində keçmişdi.

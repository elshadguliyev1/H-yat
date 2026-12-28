# İqtisadiyyat auditi və balans hesabatı — “Həyat, sən nə qəribəsən”

Skript: `node tests/sim_economy.js [həyat/strategiya] [--root=DIR] [--out=FILE]` (5 bot strategiyası, 16–70 yaş; exit 2 = ekspluatasiya tapıldı).
Hər iki ölçmə 300 həyatdır (60 × 5 strategiya), eyni seed-lər, eyni botlar. "Əvvəl" = HEAD (d3b67da) kodu, "sonra" = bu budaq.

## Qısa nəticə

| göstərici (30 yaş, median xalis sərvət) | əvvəl | sonra |
|---|---|---|
| passive | 28 516 ₼ | 29 866 ₼ |
| hard (iş + 1 əlavə iş/rüb) | 220 893 ₼ | 75 905 ₼ |
| greedy (bütün boş günlər pul işinə) | **1 243 645 ₼** | 69 708 ₼ |
| educated (İT/iqtisad + frilans + depozit) | 529 781 ₼ | 105 258 ₼ |
| risk (biznes, səhm, lotereya, mərc) | 646 905 ₼ | 74 961 ₼ |
| greedy: əlavə işdən illik gəlir (29–30 yaş) | 100 198 ₼/il (maaşın 8,7 qatı) | 2 718 ₼/il (maaşın 29%-i) |
| educated: frilans illik (29–30 yaş) | 32 115 ₼/il | 3 385 ₼/il |
| biznes karyerası lv4 "Milyonçu"ya çatan | 16 / 63 | 0 / 63 (28-i bağlandı) |
| ekspluatasiya bayraqları | 10 | 0 |

## Tapılan dövrələr və düzəlişlər

1. **Frilans / SIDE_JOBS** (engine.js): bir hərəkət 2 000–6 000 ₼, rübdə ~9 dəfə → ildə 100 000 ₼-a qədər. → `js/gig.js` ilə əvəz olundu: gün büdcəsi, rüb limiti, tələbat azalması, işləyənə rübdə maks. 24 gün, gecikmiş/ödənməyən ödəniş, komissiya, vergi, risklər.
2. **Lotereya** (soul.js): 10 ₼-lıq biletin gözlənilən gəliri ~103 ₼ idi (10×). → cekpot ehtimalı 0,4% → 0,01%; EV ≈ 5 ₼.
3. **Onlayn mərc** (fall.js): EV +12,5%. → 25% × 120–450 ₼; EV ≈ −29%.
4. **Alver/flip** (trade.js): rübdə 10 flip, hər biri müsbət. → eyni rübdə hər növbəti satış 9% ucuz (min 70%); maşın flipinin marjası azaldıldı.
5. **Biznes karyerası** (career.js): 5 000 ₼ ilə açılan dükan avtomatik "Milyonçu"ya qədər böyüyürdü (25% həyat). → gəlir bazası 600/2 000/6 000/18 000/50 000 ₼/ay, illik iflas riski 5–22%, böyümə üçün 15k/60k/200k/700k ₼ yenidən yatırım.
6. **Bank depoziti**: illik 5–9% (oyunda inflyasiya yoxdur) → 2,5–4,5%.
7. **Reklam paylaşımı** (engine.js): rübdə istənilən sayda → hər növbəti reklam 1/(n+1) ödəyir.
8. Yoxlanıldı, dəyişmədi: maaş artımı (diapazon × 1,12 ilə məhduddur), kinMoney/kidHelp (yalnız 62+ və bağdan asılı; övlada kömək çıxışdır), hadisə mükafatları (böyük pullar `once` və ya `cool`), kriminal ödənişlər (həbs riski ilə balanslı), səhm (−30…+40%).

## Sonra (tam hesabat)

300 həyat (60 hər strategiya), 16–70 yaş, 43 san. Kök: bu repo

## Xalis sərvət yaşa görə (pul + əmlak − kredit), ₼

| strategiya | 20 median / p90 / max | 25 median / p90 / max | 30 median / p90 / max | 40 median / p90 / max | 50 median / p90 / max | 65 median / p90 / max |
|---|---|---|---|---|---|---|
| passive | 0 / 13 040 / 70 530 | 7 138 / 50 293 / 97 725 | 29 866 / 94 424 / 182 467 | 49 518 / 227 348 / 534 571 | 63 456 / 406 476 / 814 780 | 152 665 / 673 587 / 1 566 437 |
| hard | 9 846 / 28 845 / 67 461 | 42 932 / 88 664 / 597 593 | 75 905 / 198 854 / 1 801 002 | 130 432 / 271 536 / 2 207 232 | 210 099 / 625 174 / 5 207 691 | 332 227 / 1 034 045 / 5 696 345 |
| greedy | 28 225 / 51 244 / 114 413 | 52 495 / 95 843 / 649 622 | 69 708 / 153 405 / 651 411 | 75 618 / 181 898 / 742 615 | 98 158 / 246 241 / 546 260 | 120 407 / 281 296 / 634 699 |
| educated | 9 371 / 40 899 / 113 408 | 47 266 / 103 393 / 706 818 | 105 258 / 291 139 / 1 304 481 | 253 129 / 982 253 / 3 714 543 | 504 930 / 1 489 121 / 7 206 930 | 1 494 953 / 3 105 692 / 12 012 883 |
| risk | 15 770 / 50 393 / 68 692 | 42 637 / 137 972 / 380 323 | 74 961 / 178 169 / 439 652 | 215 216 / 496 676 / 704 805 | 379 953 / 741 337 / 1 976 495 | 690 345 / 1 777 193 / 5 811 664 |

## Gəlir mənbələri (həyat boyu, strategiya üzrə cəmi payı)

- **passive**: Maaş 92%, Təqaüd 4%, hadisələr 2%, Ailə biznesindən pay 2%, Sosial yardım 0%, Övladların köməyi 0%, Biznes gəliri 0%, fəaliyyət 0%
- **hard**: Maaş 93%, əlavə iş 3%, Təqaüd 1%, Ailə biznesindən pay 1%, hadisələr 1%, Övladların köməyi 0%, Analıq müavinəti 0%, Uşağa qulluq müavinəti 0%
- **greedy**: Maaş 73%, əlavə iş 19%, hadisələr 2%, reklam 2%, al-sat 1%, Ailə biznesindən pay 1%, Təqaüd 1%, lotereya 0%
- **educated**: Maaş 94%, əlavə iş 2%, Təqaüd 2%, hadisələr 1%, Ailə biznesindən pay 1%, Övladların köməyi 0%, Analıq müavinəti 0%, Uşağa qulluq müavinəti 0%
- **risk**: Biznes gəliri 46%, Maaş 28%, əlavə iş 12%, al-sat 10%, hadisələr 4%, Sosial yardım 0%, lotereya 0%, Təqaüd 0%

## Əlavə işdən illik gəlir 29–30 yaşda (₼/il)

- passive: median 0, p90 0, max 0; median illik maaş 13 440
- hard: median 1 033, p90 1 902, max 2 318; median illik maaş 14 784
- greedy: median 2 718, p90 3 271, max 5 732; median illik maaş 9 276
- educated: median 3 385, p90 4 945, max 8 102; median illik maaş 13 440
- risk: median 2 816, p90 3 333, max 3 617; median illik maaş 10 464

## Əlavə iş növləri: bir blokun nəticəsi (bütün botlar)

| iş | blok | orta xalis ₼/blok | ₼/gün | gəlirsiz blok % | rədd % |
|---|---|---|---|---|---|
| Həftəsonu: toy və tədbir xidməti | 23137 | 148 | 37.0 | 0 | 0 |
| Tikintidə köməkçi (fəhlə) | 16196 | 328 | 32.8 | 1 | 0 |
| Onlayn frilans (proqram, tərcümə) | 14333 | 449 | 44.9 | 5 | 0 |
| Restoranda növbə (ofisiant, mətbəx) | 14292 | 186 | 23.3 | 0 | 0 |
| Repetitorluq | 9095 | 330 | 33.0 | 0 | 0 |
| Mağazada yarımştat satıcı | 4198 | 180 | 18.2 | 1 | 1 |
| Təmir xidməti (elektrik, santexnika) | 1257 | 228 | 22.8 | 0 | 0 |
| Evdə kiçik biznes (tort, tikiş, dolma sifarişi) | 549 | 146 | 12.2 | 25 | 0 |
| Mövsümi iş: meyvə, çay, pambıq yığımı | 401 | 209 | 14.1 | 1 | 1 |
| Kontent yarat (video, blog) | 39 | −8 | -1.4 | 82 | 0 |
| Kuryer (Wolt, Bolt Food) | 8 | 79 | 9.8 | 0 | 0 |

Biznes karyerası: 63 həyat, səviyyələr: lv0 28, lv1 6, lv2 1, lv3 0, lv4 0, bağlanıb 28

## Ekspluatasiya yoxlaması

- ✓ Heç bir strategiya qeyri-real pul dövrəsi tapmadı.

Passiv median (30 yaş): 29 866 ₼; bütün strategiyalar üzrə median: 74 786 ₼.

## Əvvəl (tam hesabat)

300 həyat (60 hər strategiya), 16–70 yaş, 32 san. Kök: /tmp/claude-0/s/516722316490/scratchpad/before

## Xalis sərvət yaşa görə (pul + əmlak − kredit), ₼

| strategiya | 20 median / p90 / max | 25 median / p90 / max | 30 median / p90 / max | 40 median / p90 / max | 50 median / p90 / max | 65 median / p90 / max |
|---|---|---|---|---|---|---|
| passive | 10 / 11 602 / 85 084 | 10 924 / 53 924 / 679 338 | 28 516 / 116 388 / 826 916 | 32 376 / 207 520 / 2 381 123 | 56 776 / 451 186 / 2 650 187 | 100 779 / 980 718 / 2 584 346 |
| hard | 39 541 / 60 275 / 122 456 | 114 848 / 185 244 / 419 289 | 220 893 / 360 474 / 1 340 786 | 434 497 / 776 042 / 2 865 349 | 644 885 / 1 387 469 / 5 202 605 | 1 110 948 / 2 175 858 / 9 990 475 |
| greedy | 245 258 / 316 957 / 358 254 | 738 443 / 839 748 / 1 307 357 | 1 243 645 / 1 545 591 / 2 074 587 | 2 314 711 / 2 873 019 / 3 484 137 | 3 411 866 / 4 161 008 / 4 886 085 | 4 946 407 / 6 028 068 / 6 410 478 |
| educated | 70 918 / 91 018 / 109 877 | 240 011 / 290 574 / 741 067 | 529 781 / 630 909 / 1 351 709 | 1 526 454 / 1 921 386 / 4 780 786 | 3 474 201 / 4 790 242 / 9 853 810 | 10 483 216 / 14 171 477 / 27 219 465 |
| risk | 89 687 / 134 580 / 170 447 | 282 358 / 418 223 / 674 465 | 646 905 / 924 579 / 1 197 548 | 2 173 158 / 3 968 296 / 6 505 912 | 4 490 714 / 10 843 345 / 22 958 648 | 13 516 379 / 26 843 700 / 46 735 317 |

## Gəlir mənbələri (həyat boyu, strategiya üzrə cəmi payı)

- **passive**: Maaş 91%, Təqaüd 5%, Ailə biznesindən pay 2%, hadisələr 1%, Övladların köməyi 1%, Sosial yardım 0%, Analıq müavinəti 0%, Biznes gəliri 0%
- **hard**: Maaş 64%, əlavə iş 30%, Biznes gəliri 4%, Təqaüd 1%, Ailə biznesindən pay 1%, hadisələr 0%, Övladların köməyi 0%, Analıq müavinəti 0%
- **greedy**: əlavə iş 85%, Maaş 14%, hadisələr 0%, al-sat 0%, Ailə biznesindən pay 0%, Təqaüd 0%, Övladların köməyi 0%, Analıq müavinəti 0%
- **educated**: əlavə iş 53%, Maaş 45%, hadisələr 1%, Ailə biznesindən pay 1%, Təqaüd 0%, Övladların köməyi 0%, Analıq müavinəti 0%, Uşağa qulluq müavinəti 0%
- **risk**: Biznes gəliri 69%, əlavə iş 17%, hadisələr 9%, Maaş 2%, al-sat 2%, fəaliyyət 1%, lotereya 0%, Ailə biznesindən pay 0%

## Əlavə işdən illik gəlir 29–30 yaşda (₼/il)

- passive: median 0, p90 0, max 0; median illik maaş 11 724
- hard: median 15 928, p90 18 335, max 20 196; median illik maaş 14 784
- greedy: median 100 198, p90 138 900, max 170 360; median illik maaş 11 508
- educated: median 32 115, p90 35 935, max 40 257; median illik maaş 15 516
- risk: median 44 378, p90 51 305, max 54 449; median illik maaş 28 176

Biznes karyerası: 63 həyat, səviyyələr: lv0 10, lv1 13, lv2 5, lv3 1, lv4 16, bağlanıb 18

## Ekspluatasiya yoxlaması

- ⚠️ hard: əlavə işdən median illik gəlir 15 928 ₼ maaşın (14 784) 60%-dən çoxdur
- ⚠️ hard: diplomsuz/bacarıqsız p90 əlavə gəlir 18 335 ₼/il — peşəkar maaş səviyyəsində
- ⚠️ greedy: əlavə işdən median illik gəlir 100 198 ₼ maaşın (11 508) 60%-dən çoxdur
- ⚠️ greedy: diplomsuz/bacarıqsız p90 əlavə gəlir 138 900 ₼/il — peşəkar maaş səviyyəsində
- ⚠️ greedy: həyat boyu gəlirin 85%-i əlavə işdəndir
- ⚠️ educated: əlavə işdən median illik gəlir 32 115 ₼ maaşın (15 516) 60%-dən çoxdur
- ⚠️ educated: diplomsuz/bacarıqsız p90 əlavə gəlir 37 567 ₼/il — peşəkar maaş səviyyəsində
- ⚠️ educated: həyat boyu gəlirin 53%-i əlavə işdəndir
- ⚠️ risk: əlavə işdən median illik gəlir 44 378 ₼ maaşın (28 176) 60%-dən çoxdur
- ⚠️ risk: diplomsuz/bacarıqsız p90 əlavə gəlir 52 612 ₼/il — peşəkar maaş səviyyəsində

Passiv median (30 yaş): 28 516 ₼; bütün strategiyalar üzrə median: 495 333 ₼.

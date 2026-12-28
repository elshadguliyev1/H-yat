# Fəaliyyət səhnələri — ortaq tapşırıq (hər agent öz qrupu)
Repo: /home/user/h-yat (vanilla JS PWA, offline). Worktree-də əvvəlcə: `git reset -q --hard claude/seher-ses`.
Animasiya sistemi: js/anim/ (rig.js, wardrobe.js, anim.js, director.js, stage.js, world.js, registry.js). API sənədi: /tmp/claude-0/s/516722316490/scratchpad/ANIM_API.md və registry.js başlıq şərhi. Nümunə plugin: js/anim/plugins/core_extras.js.
YENİ hook: ANIM.registerActionScene(actionId, scenarioName | (action, W, ctx) => scenarioName|null). doAction (index.html) nəticə kartında Director.actionStage(a) göstərir.
Sənin işin: öz qrupundakı HƏR fəaliyyət üçün yaşa/cinsə/fəslə/şəraitə görə uyğun animasiyalı səhnə:
- fon (ANIM.registerBackground) — real məkan: futbol meydançası, həyətdə uşaq meydançası, idman zalı, hovuz, klinika, kafe, bank, bazar, tikinti, bağ, teatr səhnəsi və s. Azərbaycan konteksti (həyət, çinar, xalça, çay stəkanı, nərd), detallı, səliqəli flat-vektor üslubu, mövcud fonlarla eyni stil, işıq presetləri ilə uyğun.
- rekvizitlər (registerProp), lazım olsa yeni hərəkət klipləri (registerClip), ssenarilər (registerScenario: kim harada, nə edir, timeline; oyunçu + uyğun NPC-lər real münasibətlərdən: valideyn, uşaq, dost, sevgili, həyat yoldaşı, nəvə; arxa planda izdiham) və registerActionScene.
- Hər fəaliyyətin uşaq/gənc/yaşlı variantı fərqli ola bilər (məs. 7 yaşda həyətdə futbol, 30 yaşda mini-futbol meydançası, 65 yaşda tribunada).
Qaydalar: YALNIZ öz plugin faylın(lar)ın js/anim/plugins/<qrup>.js + manifestə (js/anim/plugins/index.js ANIM_PLUGINS massivi) bir sətir. Öz qrupunun xüsusi seçim pəncərəsi varsa (sportPicker, sidePicker/gig.js, shopPicker, bankSheet, partyPicker...) onun nəticə kartında da `Director.actionStage({id:"<id>"}, ctx)` çağırışını minimal əlavə et (yalnız öz qrupunun picker-i). Başqa faylları dəyişmə. Oyun məntiqi, RNG, yaddaşlar toxunulmaz.
Performans: səhnədə ≤8 personaj, fon SVG yüngül (<8KB hər biri).
Yoxla: python3 -m http.server (öz boş portun), demo/anim.html və ya kiçik test səhifəsində bütün səhnələrinin ekran şəkilləri → /tmp/claude-0/s/516722316490/scratchpad/scenes/<qrup>.png (grid). Tənqidi bax, səliqəli olana qədər düzəlt. `node tests/run.js` keçməlidir (uzun timeout). Öz serverini dayandır.
Commit (Azərbaycanca, sonunda:
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MN3nd3BVFGzYv88b2LR3mr), push etmə. Yekun cavab ≤80 söz: səhnə sayı, commit + budaq.

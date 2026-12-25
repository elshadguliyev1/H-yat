# Müsahibə proqramı — server qurulumu (bir dəfəlik, ~5 dəqiqə)

Məlumatlar sizin öz Google hesabınızda, Google Cədvəldə saxlanılır. Başqa heç bir xidmət lazım deyil.

1. Kompüterdən https://script.google.com açın → **Yeni layihə / New project**.
2. Redaktordakı bütün kodu silin, `Code.gs` faylının məzmununu yapışdırın.
3. Kodun yuxarısında `ADMIN_SIFRE = "BURAYA-SIFRE-YAZIN"` sətrində öz admin şifrənizi yazın (ən azı 6 simvol). Ctrl+S.
4. Yuxarıdakı funksiya siyahısından **qurulum** seçin → **▶ Çalıştır / Run**.
   Google icazə istəyəcək: hesabınızı seçin → *Advanced / Gelişmiş* → *Go to … (unsafe)* → *Allow*.
   (Bu xəbərdarlıq ona görədir ki, skripti Google yox, siz yazmısınız.)
5. **Dağıt / Deploy → Yeni dağıtım / New deployment** → dişli ⚙ → **Veb uygulaması / Web app**
   - Yürüt / Execute as: **Ben / Me**
   - Erişim / Who has access: **Herkes / Anyone**
   → **Dağıt / Deploy** → verilən `https://script.google.com/macros/s/…/exec` linkini kopyalayın.
6. Həmin linki Claude-a göndərin — proqrama qoşulacaq.

Sonra: proqrama `admin` və öz şifrənizlə daxil olun → ☰ → **İstifadəçilər** → hər filial üçün giriş yaradın.

Kodu sonra dəyişsəniz: Dağıt → Dağıtımları yönet → ✏️ → Versiya: **Yeni sürüm** → Dağıt (link dəyişmir).

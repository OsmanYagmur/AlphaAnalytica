# GÖREV
TEKNOFEST 2026 Finansal Teknolojiler Yarışması finalinde büyük ekranda sunulacak, tamamen çevrimdışı çalışan bir DEMO web uygulaması geliştir. Takım adı: AlphaAnalytica. Proje adı: "Dinamik Bilançolar ile Risk Analizi".

Uygulama, KOBİ'ler için ticari kredi tahsis sürecini simüle eder. Geleneksel finansal analizi (mizan + kurumlar vergisi beyannamesi) sektöre özgü alternatif veri analiziyle varsayılan olarak %50–%50 birleştirir; kredi skoru, limit ve teminat önerisi üretir.

Üç arayüz olacak:
1. Tahsis Yöneticisi
2. Portföy Yöneticisi
3. Model Yöneticisi (Master)

Tüm arayüz Türkçe olacak. Para birimi TL, sayı formatı tr-TR (1.250.000 ₺).

# TEKNİK ALTYAPI
- Vite + React + TypeScript + Tailwind CSS + Recharts + lucide-react ikonları.
- Backend yok. Tüm firma verisi /src/data altında JSON/TS mock dosyalarında.
- Tüm hesaplama /src/engine altında saf TypeScript fonksiyonlarında: traditionalScore.ts, alternativeScore.ts, seasonality.ts, limit.ts, collateral.ts. UI yalnızca sonuçları okur.
- Motor hiçbir ağırlığı, eşiği veya katsayıyı sabit kod olarak içermez. Tüm parametreler tek bir tipli model konfigürasyon nesnesinden okunur (/src/engine/modelConfig.ts). Aşağıdaki formül bölümündeki değerler bu konfigürasyonun varsayılanlarıdır (Model v1.0).
- Aktif model konfigürasyonu, model sürümleri ve tahsis kararları localStorage'da tutulur. Bir arayüzde yapılan değişiklik diğerlerine anında yansır.
- Uygulama internet OLMADAN çalışmalı. Fontlar @fontsource ile yerel paketlenir, CDN kullanılmaz.
- Gizli "Demo'yu sıfırla" kısayolu: Ctrl+Shift+R. Tüm kararları ve model konfigürasyonunu başlangıç durumuna (v1.0) döndürür. Ekranda bunun için buton olmaz.
- Responsive tasarım: öncelik 1920x1080 sunum ekranı, ayrıca 1366x768, tablet ve mobilde düzgün görünür.
- `npm run build` ile statik dist klasörü üretilir. README'de kurulum ve çalıştırma adımları yer alır.

# FORMÜLLERİN GÖRÜNÜRLÜĞÜ
- Tahsis Yöneticisi ve Portföy Yöneticisi arayüzlerinde hiçbir formül, ağırlık, katsayı veya eşik değeri görünmez. Bu ekranlar yalnızca skorları, harf notlarını, alt kategori çubuklarını ve niteliksel açıklamaları gösterir (ör. "Skoru en çok yükselten 3 faktör").
- Formüller ve parametreler YALNIZCA Model Yöneticisi panelinde görünür ve düzenlenebilir.
- Tüm formüller ayrıca proje kökündeki METODOLOJI.md dosyasında belgelenir.

# FORMÜLLER (varsayılan değerler = Model v1.0)
Normalizasyon: her gösterge, kırılım noktaları arasında parçalı doğrusal interpolasyonla 0–100 puana çevrilir. Uç değerler kırpılır.

## 1) Geleneksel Skor (G, 0–100)
Kaynak: mizan (hesap kodlarıyla) + Kurumlar Vergisi Beyannamesi (KVB).
- Likidite %20: Cari Oran (0,8→0; 1,0→40; 1,5→80; ≥2,0→100) ve Asit-Test Oranı (0,5→0; 1,0→80; ≥1,3→100), eşit ağırlık.
- Kaldıraç %25: Toplam Borç/Özkaynak (≤0,5→100; 1→80; 2→50; ≥4→0) ve Net Finansal Borç/FAVÖK (≤1→100; 3→50; ≥5→0), eşit ağırlık.
- Kârlılık %20: FAVÖK Marjı (≤0→0; %10→70; ≥%20→100), Net Kâr Marjı (≤0→0; %5→70; ≥%12→100), Aktif Kârlılığı (≤0→0; %5→70; ≥%10→100), eşit ağırlık.
- Faaliyet Etkinliği %15: Nakit Dönüşüm Süresi = Alacak Devir Günü + Stok Devir Günü − Borç Devir Günü. Sektör medyanına göre puanlanır: medyan→70; medyanın yarısı veya altı→100; medyanın 2 katı veya üstü→0.
- Borç Ödeme Gücü %10: Faiz Karşılama = FAVÖK / Finansman Giderleri (≤1→0; 3→70; ≥5→100).
- Beyan Tutarlılığı %10: |Mizan Net Satış − KVB Net Satış| / KVB Net Satış (≤%2→100; %10→40; ≥%20→0). KVB matrahı negatifse bu kategori en fazla 50 alabilir.

G = Σ (kategori puanı × kategori ağırlığı)

## 2) Alternatif Skor (A, 0–100)
A_ham = 0,55 × SP + 0,25 × SU + 0,20 × TR

- SP (Sektörel Performans): sektöre özgü 4–6 alternatif göstergenin ağırlıklı ortalaması. Her sektör için varsayılan ağırlıkları sen belirle; toplamları 1 olsun ve METODOLOJI.md'ye yazılsın.
- Sezonsallık: her sektörün 12 aylık beklenen sezon endeksi S_m vardır (ortalaması 1,00).
  - Beklenen_m = (Yıllık Ciro / 12) × S_m
  - Sapma_m = Gerçekleşen_m / Beklenen_m − 1
  - SU (Sezon Uyumu) = 100 × max(0; 1 − ortalama|Sapma_m| / 0,5)
  - Bu sayede kırtasiyenin eylül piki veya kış turizminin yaz düşüşü risk olarak cezalandırılmaz.
- TR (Arındırılmış Trend): SA_m = Gerçekleşen_m / S_m. Son 12 aylık SA_m serisine doğrusal regresyon uygulanır, eğim yıllık % büyümeye çevrilir (−%20→0; %0→50; +%20→100).
- Veri Kapsama Düzeltmesi: c = mevcut alternatif gösterge sayısı / toplam gösterge sayısı.
  A = c × A_ham + (1 − c) × 50. Veri eksikse skor nötr değere çekilir.

## 3) Nihai Skor ve Not
S = w_G × G + w_A × A (varsayılan w_G = 0,5; w_A = 0,5)

Harf notu: 90+ AAA | 80–89 AA | 70–79 A | 60–69 BBB | 50–59 BB | 40–49 B | <40 C (limit verilmez)

Temerrüt Olasılığı: PD = 1 / (1 + e^((S − 30) / 9))

Erken uyarı override: kritik sinyal varsa (beyan tutarsızlığı >%20, karşılıksız çek kaydı, vergi/SGK borcu) not en fazla BB olabilir. UI'da uyarı rozeti olarak gösterilir.

## 4) Limit
- K1 (İşletme Sermayesi İhtiyacı) = Net Satış × max(Nakit Dönüşüm Süresi; 30) / 365 × 1,2
- K2 (Özkaynak Kapasitesi) = Özkaynak × 1,5
- K3 (Borç Servis Kapasitesi) = max(0; FAVÖK × 0,6 − Mevcut Yıllık Kredi Ödemeleri) × 2
- Kapasite = min(K1; K2; K3)
- Not çarpanı f: AAA 1,00 | AA 0,90 | A 0,80 | BBB 0,65 | BB 0,50 | B 0,30 | C 0
- Sektör Risk Katsayısı (SRK): sektöre göre 0,85–1,05 (sektör tablosunda).
- Önerilen Limit = Kapasite × f × SRK, 50.000 TL'ye aşağı yuvarlanır.

## 5) Teminat, Vade, Fiyatlama, Ürün Kırılımı
- Teminat oranı (limitin yüzdesi): AAA %0 (müşterek kefalet) | AA %25 | A %50 | BBB %75 | BB %100 | B %125
- BBB ve altında ipotek zorunludur.
  - İpotek Tutarı = Limit × Teminat Oranı
  - Gerekli Ekspertiz Değeri = İpotek Tutarı / 0,70
- Vade: AAA–A 24 ay rotatif | BBB 12 ay | BB–B 6 ay
- Fiyatlama: TLREF + not bazlı spread (AAA +150 bp … B +650 bp, aradakiler doğrusal)
- Ürün kırılımı: varsayılan %50 rotatif kredi, %30 spot kredi, %20 gayrinakdi (teminat mektubu). Sektöre göre uyarlanır: turizmde sezon öncesi spot ağırlıklı, oto galeride stok finansmanı ağırlıklı.

# SEKTÖRLER (10 adet)
Her sektörün sezon profili ve alternatif göstergeleri:

1. E-ticaret: ürün yorum puanı ve trendi, yorum duygu skoru (olumsuz yorum oranı), sipariş adedi ve ortalama sepet tutarı, iade oranı, kargo teslim süresi ve zamanında teslim oranı, pazaryeri satıcı puanı. Sezon: Kasım–Aralık pik. SRK 0,95
2. Oto Galeri: aylık yeni ilan sayısı, satılan/kaldırılan ilan sayısı, ortalama ilanda kalma süresi (stok devir), stok değeri, fiyat indirimi sıklığı. Sezon: ilkbahar-yaz yüksek, yıl sonu kampanya. SRK 0,90
3. Kırtasiye: POS ciro ve işlem adedi, okul sezonu performansı (Ağustos sonu–Eylül ana pik, Şubat ikinci pik), stok devir hızı, tedarikçi ödeme düzeni. SRK 1,00
4. Turizm Acentesi (iki alt profil): rezervasyon hacmi, iptal oranı, erken rezervasyon oranı, müşteri yorum puanı, TÜRSAB belge durumu. Yaz profili Haziran–Eylül pik, kış profili Aralık–Mart pik; firmanın alt profiline göre endeks seçilir. SRK 0,85
5. Restoran/Kafe: harita ve yemek platformu puanları, online sipariş adedi, POS işlem sayısı, ortalama adisyon, SGK çalışan sayısı trendi. Sezon: hafif dalgalı, Ramazan ve yaz etkisi. SRK 0,90
6. Yapı Malzemesi: bölgesel yapı ruhsatı verisi, e-irsaliye hacmi, çek ödeme performansı, kamu ihale kazanımları. Sezon: ilkbahar–sonbahar yüksek, kış düşük. SRK 0,90
7. Tekstil/Hazır Giyim İhracatçısı: e-fatura/e-ihracat hacmi, ihracat beyannamesi sayısı, sipariş birikimi, müşteri yoğunlaşması, döviz pozisyonu. Sezon: koleksiyon öncesi sipariş dönemleri. SRK 0,95
8. Tarım/Gıda Toptan: hasat dönemi hacmi, ürün borsası fiyat trendi, depo doluluk oranı, e-irsaliye hacmi. Sezon: hasat ayları. SRK 0,90
9. Lojistik/Nakliye: filo kullanım oranı (telematik), sefer sayısı, yakıt harcaması/km, tahsilat süresi. Sezon: 4. çeyrek pik. SRK 1,00
10. Eczane: SGK reçete hacmi, SGK ödeme gecikmesi, stok devir hızı. Sezon: kış (grip dönemi) yüksek. SRK 1,05

# DEMO VERİSİ
Her sektörden en az 1, toplam 14 hayali firma olsun. Adlar gerçekçi ama hayali olsun ("Defne Kırtasiye Ltd. Şti.", "Kuzey Oto Galeri A.Ş." gibi). Gerçek marka veya pazaryeri adı kullanma, "Pazaryeri A" gibi genel ifadeler kullan.

Her firma için şunlar üretilecek:
- Künye: VKN (hayali), il, kuruluş yılı, çalışan sayısı
- Mizan özeti, gerçek hesap kodlarıyla: 100 Kasa, 102 Bankalar, 120 Alıcılar, 153 Ticari Mallar, 300 Banka Kredileri, 320 Satıcılar, 500 Sermaye, 600 Yurtiçi Satışlar, 621 SMM, 780 Finansman Giderleri vb.
- KVB özeti: net satış, matrah, ödenen vergi
- 24 aylık ciro serisi
- Sektöre özgü alternatif gösterge serileri

Veriyi, v1.0 modeliyle hesaplanan sonuçlar şu hikâyeleri anlatacak şekilde kalibre et:
- Kırtasiye: zayıf bilanço (G≈52) ama güçlü alternatif veri (A≈78). Geleneksel yöntemle reddedilecek firma, sistemde BBB alıyor. Demonun ana mesajı bu.
- Oto galeri: güçlü bilanço (G≈80) ama ilanda kalma süresi artıyor, satışlar düşüyor (A≈45). Erken uyarı çıkıyor, limit düşürülüyor.
- Kış turizmi acentesi: yaz aylarındaki düşük ciro sezonsallık sayesinde cezalandırılmıyor.
- E-ticaret: yorum puanı düşüyor, iade oranı artıyor, not bir kademe düşüyor.
- En az 1 firma C notu alıyor (red senaryosu), en az 1 firma AAA/AA alıyor.
- Başlangıçta 8 firma "Tahsis Bekliyor", diğerleri önceden karara bağlanmış olsun.

# GİRİŞ EKRANI
- Sade bir rol seçimi ekranı, üstte büyük AlphaAnalytica logosu.
- Üç kart: "Tahsis Yöneticisi", "Portföy Yöneticisi" ve "Model Yöneticisi".
- İlk ikisi şifresiz demo girişi.
- Model Yöneticisi kartı görsel olarak ayrışır (koyu zemin, kilit ikonu) ve demo PIN'i (1946) ister.

# A) TAHSİS YÖNETİCİSİ ARAYÜZÜ

## 1. Başvuru Kuyruğu
- Tablo: firma, sektör, talep tutarı, sistem notu, önerilen limit, bekleme süresi, durum.
- Sektör ve not filtresi, arama.

## 2. Firma Değerlendirme Ekranı
- Üst şerit: firma künyesi, nihai skor göstergesi (gauge), harf notu, PD, erken uyarı rozetleri, küçük bir aktif model sürümü etiketi (ör. "Model v1.2").
- Geleneksel Analiz sekmesi: mizan özet tablosu, KVB karşılaştırması, 6 alt kategori puan çubukları (yalnızca puan ve "Güçlü / Orta / Zayıf" etiketi).
- Alternatif Veri sekmesi: sektöre özgü gösterge kartları ve mini grafikler. Sezonsallık grafiği: beklenen ve gerçekleşen aylık ciro, iki çizgi.
- "Skoru etkileyen faktörler": pozitif ve negatif ilk 3, düz cümlelerle.
- Sistem Önerisi kartı: "AlphaAnalytica sistemi tarafından X TL limit uygun görülmüştür". Altında ürün kırılımı, teminat türü ve oranı, ipotek tutarı, gerekli ekspertiz değeri, vade, fiyatlama bandı.

## 3. Karar Paneli
- Onayla: sistem önerisiyle aynen onaylar.
- Reddet: red gerekçesi seçimi (açılır liste) ve açıklama zorunlu.
- Revize Et: limit, teminat oranı/türü, vade, ürün kırılımı ve özel şartlar (kovenant) düzenlenebilir. Sistem önerisinden sapma yüzdesi canlı gösterilir. Sapma %20'yi aşarsa gerekçe zorunlu olur.
- Karar sonrası kısa ve şık bir onay bildirimi.
- Firma bazında karar geçmişi (audit log: kim, ne zaman, ne değişti).

## 4. Analiz animasyonu
Analiz tetiklendiğinde 1–1,5 saniyelik adım adım yükleme animasyonu:
"Mizan okunuyor → Beyanname eşleştiriliyor → Alternatif veriler toplanıyor → Sezonsallık arındırılıyor → Skor hesaplanıyor"
Formül yok, yalnızca adım isimleri.

# B) PORTFÖY YÖNETİCİSİ ARAYÜZÜ

## 1. Portföy Özeti
Toplam limit, kullandırılan risk, not dağılımı grafiği, sektör dağılımı, erken uyarıdaki firmalar.

## 2. Firma Listesi
Durum rozetleri: Onaylandı / Revize Onay / Reddedildi / Beklemede.

## 3. Firma Detay Ekranı
- Mevcut skor ve not, 12 aylık skor trendi, aktif model sürümü etiketi.
- Yan yana iki sütun: "Sistem Görüşü" ve "Tahsis Yöneticisi Kararı". Farklılıklar vurgulanır (ör. limit 2.000.000 → 1.600.000 ₺).
- Onaylanan limit detayı: ürün bazında kırılım, teminat yapısı (ipotek yüzdesi, ipotek tutarı, gerekli ekspertiz değeri, kefalet), vade, fiyatlama, özel şartlar.
- Tahsisçinin gerekçe notu.
- Erken uyarı sinyalleri ve izlenmesi gereken göstergeler.
- Karar eski bir model sürümüyle verildiyse küçük bir bilgi satırı: "Karar v1.0 modeliyle verildi, güncel model önerisi: …"

# C) MODEL YÖNETİCİSİ (MASTER) ARAYÜZÜ
Tüm formüllerin, ağırlıkların ve eşiklerin görülebildiği ve düzenlenebildiği tek ekran. Sol kenar çubuğunda kendi menüsü olur.

## 1. Model Genel Bakış
- Aktif model sürümü, son değişiklik tarihi, değiştiren kişi.
- Portföy geneli: ortalama skor, not dağılımı, toplam önerilen limit, ortalama PD.
- Aktif modelle v1.0 arasındaki farkların özeti.

## 2. Ana Denge
- Geleneksel / Alternatif ağırlığı tek bir kaydırıcıyla (varsayılan %50 / %50). İki değer toplamı %100 olacak şekilde birlikte hareket eder.
- Nihai skor formülü okunabilir biçimde gösterilir: S = w_G × G + w_A × A

## 3. Geleneksel Skor Parametreleri
- 6 kategorinin ağırlıkları ve her kategorinin içindeki alt oranların ağırlıkları.
- Her oranın normalizasyon kırılım noktaları, düzenlenebilir tablo olarak (değer → puan). Yanında kırılımlardan çizilen küçük bir eğri grafiği; tablo değişince eğri anında güncellenir.
- Beyan tutarlılığı eşikleri ve negatif matrah tavanı.

## 4. Alternatif Skor Parametreleri
- SP / SU / TR ağırlıkları.
- SU toleransı (varsayılan 0,5) ve TR büyüme kırılım noktaları.
- Veri kapsama düzeltmesinin açık/kapalı anahtarı ve nötr değer (varsayılan 50).

## 5. Sektör Ayarları (10 sektör, sekmeli veya açılır liste)
Her sektör için:
- Alternatif gösterge ağırlıkları ve her göstergenin normalizasyon kırılımları.
- 12 aylık sezon endeksi: düzenlenebilir çubuk grafik (sürükle veya sayı gir). Ortalama otomatik olarak 1,00'e normalize edilir.
- Turizmde yaz ve kış alt profillerinin ayrı endeksleri.
- SRK ve sektörel nakit dönüşüm süresi medyanı.
- Sektörel ürün kırılımı varsayılanları.

## 6. Not, PD ve Limit Parametreleri
- Harf notu eşikleri (sıralı olmalı, çakışamaz).
- PD parametreleri (merkez 30, ölçek 9) ve yanında skor–PD eğrisi.
- K1 çarpanı (1,2) ve minimum gün (30), K2 çarpanı (1,5), K3 FAVÖK oranı (0,6) ve çarpanı (2).
- Not çarpanları (f) ve yuvarlama birimi (50.000 TL).
- Erken uyarı override kuralları: hangi sinyal aktif, not tavanı ne olacak.

## 7. Teminat ve Fiyatlama
- Nota göre teminat oranları, ipotek zorunluluğunun başladığı not, ekspertiz LTV oranı (0,70).
- Nota göre vade ve spread (bp) tablosu.

## Doğrulama kuralları
- Toplamı %100 olması gereken her ağırlık grubunun yanında canlı toplam göstergesi. %100 değilse gösterge kırmızı olur ve kaydetme kapanır. Yanında "Orantılı olarak normalize et" butonu bulunur.
- Negatif, mantıksız veya sırası bozuk değerler satır içinde hata mesajıyla engellenir.
- Kaydedilmemiş değişiklik varken sayfadan çıkılırsa uyarı verilir.

## Etki Simülasyonu (en önemli özellik)
- Parametreler değiştikçe, kaydetmeden önce sağda canlı bir "Etki Önizleme" paneli gösterilir.
- Tablo: tüm firmalar için mevcut skor → yeni skor, mevcut not → yeni not, mevcut limit → yeni limit, değişim yüzdesi. Not değişen satırlar vurgulanır.
- Özet kartları: not yükselen, düşen ve değişmeyen firma sayısı; toplam limit değişimi; ortalama PD değişimi.
- Tek firma odak modu: seçilen firmanın skor değişimi kategori bazında şelale (waterfall) grafiğiyle gösterilir.
- Duyarlılık analizi: seçilen bir parametre min–max arasında kaydırıldığında seçili firmanın skorunun değişimini gösteren çizgi grafik.

## Sürümleme ve denetim izi
- "Yeni sürüm olarak kaydet": sürüm numarası otomatik artar (v1.1, v1.2 …), değişiklik notu zorunludur.
- Sürüm listesi: tarih, not ve bir önceki sürümle parametre farkları (diff görünümü: eski → yeni).
- Herhangi bir sürümü aktif yapma ve v1.0 varsayılanlarına geri dönme. Her ikisi de onay penceresi ister.
- Konfigürasyonu JSON olarak dışa ve içe aktarma. İçe aktarımda şema doğrulaması yapılır.

## Diğer arayüzlere etkisi
- Karara bağlanmış firmalarda karar, verildiği andaki model sürümüyle birlikte saklanır ve değişmez.
- Beklemedeki başvurular her zaman aktif modelle yeniden hesaplanır.
- Tahsis ve Portföy ekranlarında yalnızca aktif model sürüm numarası görünür, parametreler görünmez.

# TASARIM (ÇOK ÖNEMLİ)
Görünüm bir bankanın iç kurumsal yazılımı gibi olmalı. "Yapay zekâ yapmış" görüntüsünden kesinlikle kaçın:
- Mor/pembe gradyan, neon renk, glassmorphism, parlama efekti, emoji ve "✨" tarzı ikon YOK.
- Renk paleti:
  - Zemin #F6F5F1 (sıcak kırık beyaz), kart zemini #FFFFFF
  - Ana renk lacivert #12233D, kenar çubuğu #0E1B2E
  - Metin #1D2433, ikincil metin #5B6475, çizgiler #E3E1DA
  - Vurgu rengi koyu petrol yeşili #1F6F6B
  - Durum renkleri: olumlu #1E7B4F, uyarı #B7791F, olumsuz #B42318. Doygunlukları düşük tut.
- Tipografi: IBM Plex Sans (metin), IBM Plex Mono (tutarlar, skorlar ve sayısal girişler için tabular rakamlar). Başlıklar ölçülü boyutta; dev hero başlık yok.
- Düzen: solda sabit koyu lacivert kenar çubuğu, sağda içerik. 8px ızgara, ince 1px çizgiler, köşe yuvarlama en fazla 6px, çok hafif gölge.
- Grafikler: tek renk ailesi (lacivert/petrol tonları), soluk gridline'lar, gereksiz animasyon yok.
- Model Yöneticisi paneli: yoğun ama düzenli tablolar ve form alanları, teknik bir kontrol merkezi hissi. Sayısal girişler sağa hizalı, ± adım butonlu. Değiştirilmiş ama kaydedilmemiş alanlar hafif bir vurgu rengiyle işaretlenir.
- Logo: SVG olarak kendin tasarla. Lacivert kare içinde stilize bir "α" harfi ve sağ üste doğru ince yükselen bir çizgi (analitik büyümeyi ima eden). Yanında "AlphaAnalytica" yazısı; "Alpha" kalın, "Analytica" normal ağırlıkta.
- Logo yerleşimi: kenar çubuğunun üstünde tam logo, giriş ekranında büyük logo.
- Tüm sayfaların sağ alt köşesinde küçük ve soluk bir etiket: "AlphaAnalytica · TEKNOFEST 2026 Finansal Teknolojiler". Bir köşede küçük bir "Demo Verisi" etiketi.
- Kenar çubuğunun altında "Sunum Modu" anahtarı: açılınca yazı tipi %15 büyür, yan paneller sadeleşir (projektör için).

# KALİTE KONTROL
- Tüm hesaplamalar motor fonksiyonlarından gelir; hiçbir skor veya limit UI'a elle yazılmaz.
- Her firma için v1.0 motor çıktısını doğrulayan bir test dosyası yaz (engine.test.ts).
- 1920x1080 ve 1366x768'de taşma veya kırık düzen olmadığını kontrol et.
- Konsolda hata olmasın.

# METODOLOJİ.md
Bitirdiğinde proje kökünde METODOLOJI.md oluştur. İçinde şunlar olsun:
- Tüm formüller.
- Model konfigürasyon şeması: her parametrenin anlamı ve varsayılan değeri, tablo halinde.
- Sektör gösterge ağırlıkları ve sezon endeksleri.
- Demo senaryoları.
- 5–6 dakikalık sunum akışı önerisi: hangi firmayı hangi sırayla açmalı. Son adım: Model Yöneticisi panelinde alternatif veri ağırlığını %50'den %30'a düşürüp kırtasiye firmasının notunun ve limitinin nasıl değiştiğini canlı göstermek.

Önce motor ve demo verisini kur, testleri çalıştır, sonra sırasıyla Tahsis, Portföy ve Model Yöneticisi arayüzlerini yap. Her aşamadan sonra dur ve bana özet ver.

# REVİZYONLAR
Bu bölüm, ilk şartnameden sonra onaylanan değişikliklerin kaydıdır. Yukarıdaki bölümlerle çelişen bir madde varsa revizyon geçerlidir; aynı konudaki daha yeni revizyon eskisini geçersiz kılar. Her yeni revizyon bir sonraki numarayla bu listenin sonuna eklenir; ardından testler ve build çalıştırılır ve commit atılır.

## R1 — Holding ölçeğinde demo firmaları (Eylül 2026)
- "DEMO VERİSİ"ndeki 14 KOBİ'ye ek olarak büyük hacimli 2 holding firması eklenir; toplam **16 firma**. Kuzeyhan Tekstil Holding A.Ş. (tekstil, İstanbul, 2.400 çalışan, 7 grup şirketi, onaylanmış) ve Çağlayan Gıda ve Tarım Holding A.Ş. (tarım/gıda, Konya, 1.150 çalışan, 5 grup şirketi, tahsis bekliyor). Başlangıç durumu: 9 bekleyen (8 KOBİ + Çağlayan), 7 karara bağlanmış.
- Her firmanın ölçeği (segment) vardır: çalışan sayısından <10 mikro, <50 küçük, <250 orta, diğerleri büyük işletme; holdinglerde "Holding" ve grup şirketi sayısı. Ölçek künyede ve listelerde rozet olarak gösterilir.
- Tahsis kuyruğunda ve Portföy özetinde ölçek filtresi vardır: Tümü / KOBİ / Holding.
- Formüller ölçekten bağımsızdır; holdingler için ayrı parametre yoktur. Milyar TL tutarları kısa gösterimde "mr ₺" ile yazılır; limit revize adımı tutara göre ölçeklenir.

## R2 — Kuruş hassasiyeti ve mizan PDF'leri (Eylül 2026)
- Demo verisindeki tüm TL tutarları yuvarlak değil, kuruş hassasiyetindedir (ör. 1.500 ₺ yerine 1.457,43 ₺). Mizan, borç/alacak hareket toplamları ve bakiyeleriyle kuruşu kuruşuna denktir; alt hesap bölüşümleri firmaya özgü sapmalar içerir.
- Mizan tablosu Borç, Alacak, Borç Bakiye, Alacak Bakiye sütunlarıyla ve iki ondalıkla gösterilir.
- Her firmanın 2025 mizanı gerçek bir muhasebe programı çıktısı biçiminde `docs/mizanlar/` altında PDF olarak bulunur (firma başına bir dosya + hepsini içeren `00_tum_firmalar_mizan_2025.pdf`). Üretici: `scripts/mizan_pdf.py`.

## R3 — Metodolojinin PDF sürümü (Eylül 2026)
- METODOLOJI.md'nin baskıya hazır PDF sürümü `docs/METODOLOJI.pdf` olarak tutulur (kapak, içindekiler, akış şeması, tablolar). Üretici: `scripts/metodoloji_pdf.py`. METODOLOJI.md değiştiğinde PDF yeniden üretilir.

## R4 — Gösterge açıklamaları (Eylül 2026)
- modelConfig'teki her sektör göstergesinde iki metin alanı vardır: `aciklama` (göstergenin neyi ölçtüğü; tek cümle, sade Türkçe; formül, ağırlık, eşik veya rakam içermez) ve `birimAciklamasi` (aylık verinin neyi hangi birimde ifade ettiği, ör. "Aylık ortalama kazanılan kamu ihalesi sayısı."). 10 sektörün 48 göstergesinin tamamı doldurulur. Bu alanlar yalnızca gösterim içindir: skoru etkilemez, sürüm farkında parametre değişikliği sayılmaz; alanlar eklenmeden önce kaydedilmiş sürümler ve JSON dosyaları yüklenirken eksik metinler v1.0'dan tamamlanır.
- Tahsis Yöneticisi Alternatif Veri sekmesindeki gösterge kartlarında ve Portföy Yöneticisi firma detayındaki "Erken uyarı ve izleme" kartında gösterge adının yanında küçük bir bilgi ikonu (lucide Info) bulunur; üzerine gelince, odaklanınca veya tıklayınca açıklama ve aylık veri birimi ipucu olarak görünür. Sunum Modu açıkken açıklama ipucu yerine gösterge adının altında soluk ikincil metin olarak sürekli görünür.
- Gösterge değerinin altında değerin ne olduğu yazar; metin ölçüm yönteminden türetilir (ör. "Geçen yılın aynı dönemine göre değişim · son 3 ay", "Son 3 ayın ortalaması", "Son durum").

## R5 — Gösterge dönem seçici (Eylül 2026)
- Portföy Yöneticisi firma detayındaki "Erken uyarı ve izleme" kartında ve Tahsis Yöneticisi Alternatif Veri sekmesinde (gösterge kartları "Sektör göstergeleri" kartında toplanır) segment kontrol görünümünde zaman aralığı seçici vardır: 1 ay | 3 ay | 6 ay | 12 ay, varsayılan 3 ay.
- Seçilen aralıkta her gösterge için dönem ortalaması (aylık verinin, `seriesUnit` biriminde), bir önceki eşit uzunluktaki döneme göre değişim yüzdesi ve küçük bir sparkline (önceki + seçili dönem, en az 6 ay, seçili dönem vurgulu) gösterilir. Veri 24 aylık serilerden okunur. Değişimin rengi göstergenin yönüne göredir.
- Kartın alt başlığında seçili dönem tarihleriyle yazar (ör. "Haz 26 – Ağu 26, önceki 3 aya göre").
- Güçlü / Orta / Zayıf etiketi seçili döneme göre yeniden hesaplanır: ölçüm yöntemi döneme uyarlanır (ortalama → dönem ortalaması; değişim → dönem uzunluğunda aynı karşılaştırma aralığı; eğilimli seviye → dönem uzunluğunda, en az 3 ay; son gözlem ve sezon dönemi değişmez), kırılımlar ve `presentation.strengthBands` sınırları modelConfig'ten gelir. Yeterli geçmiş yoksa "Yetersiz veri".
- Bu seçim yalnızca görüntülemeyi etkiler; kredi skoru, not ve limit motorun kendi pencereleriyle hesaplanmaya devam eder. Kartta "Dönem seçimi skoru etkilemez." notu bulunur; Tahsis kartlarında skora giren değer ve puanı ayrıca yazılır.
- Portföy kartında göstergeler seçili döneme göre zayıftan güçlüye sıralanır.
- Her göstergede aylık verinin birimi `seriesUnit` alanıyla tanımlıdır (yalnızca gösterim; eski kayıtlarda v1.0'dan tamamlanır). Hesaplama `src/engine/indicatorPeriod.ts` içinde saf fonksiyondur ve testlidir.

## R6 — Piyasa İstihbaratı modülü (Eylül 2026)
- 10 sektörün her biri için Türkiye'deki son 3–6 ayın gelişmeleri web araştırmasıyla derlenir ve `src/data/marketIntel.ts` dosyasına statik veri olarak yazılır (çalışma zamanında internetten çekilmez). Her sektörde 3–5 madde; her madde kısa başlık, 1–2 cümle özet (kendi cümlelerle), etki yönü (Olumlu / Nötr / Olumsuz), kaynak adı, kaynak bağlantısı ve tarih içerir. Sektör başına "Kredi açısından ne anlama geliyor" başlıklı 1–2 cümlelik yorum ve "Son güncelleme: [tarih]" bulunur. Yalnızca gerçek ve doğrulanabilir bilgi kullanılır; rakamların kaynağı mutlaka verilir.
- Görünüm: Tahsis Yöneticisi firma değerlendirme ekranında ayrı "Piyasa İstihbaratı" sekmesi; Portföy Yöneticisi firma detayında sağ sütunda kompakt kart; Portföy Özeti'nde sektör bazında olumsuz sinyal sayısını gösteren küçük özet.
- İçerik skoru etkilemez, yalnızca bilgi amaçlıdır; ekranlarda bu not yer alır.
- Model Yöneticisi'nde "Piyasa İstihbaratı" ekranı: madde ekleme, düzenleme, silme (onaylı), kredi yorumunu düzenleme ve sektör bazında araştırma verisine dönme. Değişiklikler localStorage'da tutulur, model denetim izine yazılır, model sürümlerine dahil değildir; demo sıfırlaması başlangıç verisini geri yükler.

## R7 — KKB Risk Raporu modülü (Eylül 2026)
- Firmaların diğer bankalardaki riskleri KKB risk raporu olarak gösterilir. Gerçek API bağlantısı yoktur, demo verisiyle simüle edilir; ekranlarda "KKB entegrasyonu – simülasyon verisi" etiketi bulunur.
- Veri (`src/data/kkb.ts`, 16 firmanın tamamı): banka bazında satırlar ("Banka A" …; gerçek banka adı kullanılmaz) — nakdi limit, nakdi risk, gayrinakdi limit, gayrinakdi risk, kredi türü, son 12 ay en yüksek gecikme günü, takip durumu; Findeks kredi notu (1–1900), son 3 ay kredi sorgu sayısı, karşılıksız çek ve protestolu senet sayısı, 24 aylık toplam risk serisi. Mizan ayında işletme sermayesi kredileri 300, taksitli krediler 303 + 400 bakiyesiyle tutarlıdır; hikâyelerle uyumludur (bilinçli tutarsızlık: Anadolu Yapı).
- Yeni erken uyarı sinyalleri: diğer bankada ciddi gecikme (30+ gün), yasal takip kaydı, son 3 ayda yoğun kredi sorgusu, toplam riskte hızlı artış, KKB toplam riski ile mizan banka kredileri arasında belirgin tutarsızlık, düşük Findeks. Her sinyalin not tavanı konfigüre edilir (v1.0: gecikme BB, yasal takip B, diğerleri izleme).
- Limit: K1 = max(0; brüt işletme sermayesi ihtiyacı − diğer bankalardaki işletme sermayesi (rotatif, spot, kart) nakdi riski × düşüm oranı). K3'teki mevcut yıllık kredi ödemeleri KKB'deki taksitli kredilerin önümüzdeki 12 aydaki anapara ödemelerinden türetilir. K2 değişmez. Formül ve gerekçe METODOLOJI.md Bölüm 6 ve 15'tedir.
- Findeks notu doğrudan skora eklenmez; bilgi ve erken uyarı eşiği olarak kullanılır. Model Yöneticisi'nde "skora dahil et" anahtarı (varsayılan kapalı) ve ağırlığı bulunur.
- Arayüz: Tahsis değerlendirme ekranında "KKB / Diğer Bankalar" sekmesi (banka tablosu, toplam limit, toplam risk, doluluk, gecikme geçmişi, risk trendi); üst şeritte Findeks notu ve KKB uyarı rozetleri. Portföy firma detayında kompakt KKB özeti; Portföy Özeti'nde "diğer bankalarda riski artan firmalar" listesi. Model Yöneticisi'nde "KKB Parametreleri" ekranı; etki simülasyonu bu parametreleri kapsar.
- KKB hikâyesi: Denizli Dokuma Tekstil — bilanço ve alternatif veri güçlü (skor notu A), başka bankada 47 güne varan gecikme nedeniyle not BB. Diğer hikâyelerin notları korunur; limit değişiklikleri önce/sonra tablosuyla METODOLOJI.md 10.1'de belgelenir.
- Başlangıç kararlarında Şifa Eczanesi revize limiti yeni sistem önerisine göre 1.250.000 ₺'dir. Demo verisi sürümü değiştiğinde tarayıcıda kayıtlı kararlar başlangıç durumuna döner (model sürümleri korunur).

## R8 — Giriş ekranı alt başlığı (Eylül 2026)
- Giriş ekranında logonun altında yalnızca "Dinamik Bilançolar ile Risk Analizi" yazar; "KOBİ ticari kredi tahsis platformu · rol seçin" satırı kaldırılmıştır (R1'den beri holdingler de değerlendirildiği için "KOBİ" ifadesi kapsamı yansıtmıyordu).

## R9 — Giriş ekranı: alt başlık ve büyük logo (Eylül 2026)
- R8'i günceller: logonun altında iki satır yer alır — "Dinamik Bilançolar ile Risk Analizi" ve daha soluk ikinci satırda "Alternatif veriyle desteklenen risk değerlendirme platformu".
- Giriş ekranındaki logo ve "AlphaAnalytica" yazısı ekrana göre büyütülür (mobilde daha küçük, geniş ekranlarda daha büyük; 1366×768'de kaydırma olmadan tek ekrana sığar).

## R10 — Taşma ve çakışma düzeltmeleri (Eylül 2026)
- Sayılar, etiketler ve seçim kutuları hiçbir ekran genişliğinde ve Sunum Modu'nda kutusundan taşmaz, kırpılmaz veya üst üste binmez (1920×1080, 1366×768, 1024 tablet ve 375 mobil; normal ve Sunum Modu'nda otomatik taramayla doğrulanır).
- Sayı giriş kutuları kendi genişliklerine göre uyarlanır: dar alanda ± düğmeleri gizlenir, değer tam görünür (klavyeyle girilir). Kırılım tablosu ile eğri yer yoksa alt alta; parametre satırlarında etiket yer yoksa girişin üstüne geçer.
- Kart ve sayfa başlıklarında eylemler sığmazsa alt satıra geçer; başlıklar kesilmez. Formül kutuları yatay kaydırma yerine satır kaydırır. Künye ve KPI ızgaraları hücre genişliğini içeriğe göre ayarlar; puan çubuklarında etiket ile puan gerektiğinde iki satıra ayrılır.

## R11 — Girişim tanıtım sayfası (Eylül 2026)
- Sitenin ana adresi (`#/`) girişim tanıtım sayfasıdır; rol seçimi ekranı `#/demo` adresine taşınır. Arayüz sayfalarına rol olmadan girilirse `#/demo`'ya yönlendirilir; "Rol değiştir" `#/demo`'ya döner; kenar çubuğundaki logo ve rol seçimindeki "Tanıtım sayfası" bağlantısı tanıtım sayfasına götürür.
- Sayfa TEKNOFEST final sunum şablonunun başlık sırasına sadıktır ama girişim tanıtımı dilindedir; puanlar, takım ID ve başvuru ID gösterilmez: Giriş (proje adı, açıklama, öne çıkan rakamlar, canlı örnek değerlendirme), Problem, Çözüm (dört temel yetenek, değerlendirme akışı, mevcut yaklaşımla karşılaştırma), Ürün (üç arayüz, altyapı özellikleri), Demo (senaryo kartları), Ticari potansiyel (hedef kitle: finans kuruluşları ve risk analizine ihtiyaç duyan her firma ve kurum; B2B satış süreci), Risk analizi (risk ve önlem tablosu), Ekip, Kapanış (slogan).
- Sayfadaki skor, not, limit ve sayılar motordan ve demo verisinden canlı hesaplanır, elle yazılmaz. Tasarım uygulamanın tasarım diliyle aynıdır; köşe etiketi (TEKNOFEST) bu sayfada gösterilmez.
- Demo senaryo kartları "Bu senaryoyu aç" ile ilgili rolü seçip doğrudan ilgili ekrana (gerekirse sekmeye) götürür. Firma değerlendirmesi adresinde sekme belirtilebilir: `#/tahsis/firma/:id/:sekme` (geleneksel, alternatif, kkb, piyasa).
- Ekip bölümü `src/pages/landing/content.ts` içindeki `TEAM` listesinden beslenir; liste boşken "yakında" notu gösterilir.

## R12 — Tanıtım sayfasında ölçek ifadesi (Eylül 2026)
- Tanıtım sayfasında ölçek aralığı "KOBİ’den holdinge" yerine "küçük işletmeden holdinge" olarak ifade edilir (öne çıkan rakamlar ve Ürün bölümündeki özellik kartı).

## R13 — Ziyaretçi istatistikleri (Eylül 2026)
- Yayındaki sitede (Vercel) Vercel Web Analytics kullanılır. Çevrimdışı çalışma kuralına tek istisnadır ve yalnızca Vercel'in derlemesinde (`VERCEL=1`) etkindir; yerel geliştirme, yerel derleme ve çevrimdışı sunumda analitik kodu pakete girmez, dışarıya istek gitmez, konsolda hata oluşmaz.
- Hash tabanlı sayfa geçişleri ayrı sayfa görüntülemesi olarak sayılır (otomatik takip kapalı, rota ve yol uygulama tarafından verilir); firma kimlikleri raporda `/tahsis/firma/[firma]` gibi kalıplarda toplanır.
- Derleme, uygulama kodu ve kütüphaneler olmak üzere iki pakete ayrılır (paket boyutu uyarısı olmadan).

## R14 — Dönem görünümünde mini grafik (Eylül 2026)
- R5'teki mini grafik tanımının yerine geçer: gösterge kartlarındaki mini grafiğin ekseni yalnızca seçili dönemin aylarından oluşur (3 ay seçilince 3 ay, 12 ay seçilince 12 ay). Önceki dönem grafikte gösterilmez; seçili dönem vurgusu (arka plandaki renkli bölge) kaldırılır.
- 1 ay seçildiğinde çizgi çizilebilmesi için grafik bir önceki ayı da içerir (2 nokta); bu, karttaki "önceki 1 aya göre" değişimle tutarlıdır.
- Tahsis (Alternatif Veri sekmesi) ve Portföy (firma detayı) ekranlarında aynı şekilde uygulanır. Skor, not ve limit etkilenmez.

## R15 — Tanıtım sayfası: tıklanabilir değerlendirme akışı ve tasarım rötuşu (Eylül 2026)
- Çözüm bölümündeki "Değerlendirme akışı" etkileşimli hale gelir. Beş adım (mizan ve beyanname, alternatif veri, KKB risk raporu, nihai skor/not/temerrüt olasılığı, limit ve kredi şartları) tıklanabilir sekmelerdir; lacivert renk yalnızca seçili adımı gösterir. Yanındaki panelde örnek firmanın (Defne Kırtasiye) o adımdaki sonucu motordan canlı hesaplanarak gösterilir: alt kategori çubukları, gösterge güç etiketleri, KKB özeti, skor/not/temerrüt olasılığı ve faktörler, limit ve kredi şartları. Formül, ağırlık veya eşik gösterilmez. "Bu adımı demoda aç" ilgili firma sekmesini açar; klavyeyle ok tuşları adımlar arasında gezer. Dar ekranda adım seçilince panele kaydırılır.
- "Mevcut yaklaşımdan farkı" tablosu akışın altında tam genişlikte yer alır; AlphaAnalytica sütunu açık vurgu rengiyle ayrılır.
- Farklı renkteki ya da kart görünümündeki bütün öğeler tıklanabilir: Ürün bölümündeki üç arayüz kartı ilgili arayüzü açar (Model Yöneticisi PIN gerektirdiği için rol seçimine gider); demo senaryo kartlarının tamamı tıklanabilir.
- Tasarım rötuşu (tasarım dili korunur): bölüm başlıkları numaralı (01 Problem … 07 Ekip); üst menüde bulunulan bölüm işaretlenir; bölümler görünür alana girerken hafifçe belirir (hareket azaltma tercihinde animasyon yok); giriş bölümünde soluk teknik ızgara zemini; Problem bölümü liste + örnek grafik yan yana; Çözüm'ün dört temel yeteneği tek çerçevede bölmeli şerit; B2B satış süreci bağlantılı adım çizgisi.

## R16 — Tanıtım sayfasında ekip bilgileri (Eylül 2026)
- R11'deki ekip tanımının yerine geçer: `TEAM` kaydında ad ve unvan zorunlu; etiket (ör. "Takım Kaptanı"), sorumluluk, eğitim ve bağlantılar (LinkedIn, kişisel web sitesi) isteğe bağlıdır. Unvanlar sunumda kullanılan İngilizce hâliyle yazılır.
- Ekip: Osman Yağmur (Takım Kaptanı · Team Lead & System Architect), Alp Hatipoğlu (Data Engineering & Integration Lead), Muhammed Mustafa Kaymaz (AI & Algorithm Lead), Aziz Mert Kayalar (Data Analyst). Kartlarda baş harfler, unvan, sorumluluk ve bağlantılar gösterilir; bağlantılar yeni sekmede açılır.

## R17 — Ekip bölümü alt alta ve fotoğraflı (Eylül 2026)
- Ekip üyeleri yan yana kartlar yerine tek çerçeve içinde alt alta satırlar olarak listelenir: solda kare fotoğraf (yoksa baş harfler), ortada ad, etiket, unvan ve sorumluluk, sağda bağlantılar. Dar ekranda satır içeriği dikey dizilir.
- Fotoğraflar `src/assets/team` altında kare (400×400) JPEG olarak tutulur, meta verisi (konum vb.) temizlenmiştir; `TEAM` kaydındaki isteğe bağlı `photo` alanıyla bağlanır. Osman Yağmur ve Alp Hatipoğlu'nun fotoğrafları eklendi.
- Fotoğrafı olmayan üyelerde ad ve soyadın baş harfleri gösterilir (ör. Muhammed Mustafa Kaymaz → MK).

## R18 — Resmî logo (Alpha Loop) (Eylül 2026)
- TASARIM bölümündeki "Logo: SVG olarak kendin tasarla…" maddesinin yerine geçer: sitede takımın resmî logo paketindeki **Alpha Loop** logosu (ana renk #12233D; "Alpha" kalın + "Analytica" ince, vektör kontur) kullanılır. Kılavuz gereği renk değiştirilmez; koyu zeminde (kenar çubuğu, tanıtım sayfası üst menüsü) beyaz, açık zeminde (rol seçimi) lacivert yatay logo kullanılır. Yatay logo en az 200 px genişliktedir.
- Logo dosyaları `src/assets/brand/` altındadır (paketteki SVG'lerin güvenli alan boşluğu kırpılmış kopyaları). Favicon paketteki lacivert kare ikon, iOS ana ekran ikonu 180 px uygulama ikonudur.

## R19 — Ekip kartlarında CV indirme (Eylül 2026)
- Tanıtım sayfasının Ekip bölümünde, CV'si eklenen üyenin kartında "CV indir" butonu yer alır; buton PDF'i "Ad Soyad - CV.pdf" adıyla indirir. CV'si olmayan üyede buton görünmez.
- CV dosyaları `public/cv/` altında PDF olarak tutulur; `TEAM` kaydındaki isteğe bağlı `cv` alanı dosya adını verir. Test, tanımlı her CV dosyasının var olduğunu doğrular.
- Osman Yağmur'un CV'si eklendi (`public/cv/osman-yagmur.pdf`). Sitede yayımlanan sürümde referansların ad, unvan ve telefon bilgileri PDF'ten kalıcı olarak silinmiş, yerine "Talep üzerine paylaşılır." yazılmıştır; kişisel telefon numarası da (simgesiyle birlikte) çıkarılmıştır; belge meta verisi sadeleştirilmiştir.

## R20 — Ekip görselleri (Eylül 2026)
- Muhammed Mustafa Kaymaz'ın fotoğrafı eklendi (kare, 400×400, meta verisi temizlenmiş). Fotoğrafı olmayan üyelerde baş harfler yerine nötr bir insan silueti gösterilir (şu an Aziz Mert Kayalar). R16'daki baş harf kuralının yerine geçer.

## R21 — Tema yenilemesi ve arayüz düzeltmeleri (Ekim 2026)
Amaç: sitenin "hazır şablon / yapay zekâ üretimi" izlenimini gidermek. TASARIM bölümündeki renk, köşe, gölge ve rakam yazı tipi maddelerinin ve R11/R15'teki tanıtım sayfası görsel tanımlarının yerine geçer. İçerik (metinler, bölümler, canlı hesaplanan değerler) ve davranış korunur.

**Tema (tüm ekranlar)**
- Renkler marka paketine bağlanır: zemin #F5F6F2 (logo paketindeki kâğıt beyazı), kart #FFFFFF, lacivert #12233D, kenar çubuğu #0E1B2E, metin #18202C, ikincil #56606E, çizgi #DFE2DC. Vurgu rengi turkuaz (#1F6F6B) yerine lacivertle aynı tonda mavidir (#27559B); bağlantı, seçili durum ve ikinci veri serisinde kullanılır. Olumlu / uyarı / olumsuz renkleri değişmez.
- Köşe yuvarlama en fazla 4px. Kartlarda gölge yoktur, yalnızca ince çizgi; gölge yalnızca üstte açılan pencerelerde kalır.
- Sayılar IBM Plex Mono yerine IBM Plex Sans ile, tabular (sabit genişlikli) rakamlarla yazılır; sütun hizası korunur. IBM Plex Mono yalnızca Model Yöneticisi'ndeki formüllerde kalır.
- Küçük etiketler (tablo başlığı, gösterge adı, kenar çubuğundaki rol) büyük harfe çevrilmez.

**Tanıtım sayfası**
- Açık zemin; üst menü açık renk ve lacivert logo. Giriş başlığı sloganın kendisidir: "Bilançonun ötesini görün." (ince + kalın ağırlık, logodaki "Alpha kalın / Analytica ince" yazısıyla aynı karşıtlık); proje adı başlığın üstünde küçük satır olarak kalır. Kapanış bölümü "Demoyu kendiniz deneyin." çağrısıdır; slogan alt bilgide logonun altındadır. Alt bilgide bölüm bağlantıları bulunur.
- Kaldırılanlar: renkli kutu içinde ikonlar ve ikonlu kart ızgaraları, numaralı bölüm etiketleri ("01 — PROBLEM"), girişteki hap biçimli rozet ve ızgara desenli zemin, onay işaretli madde listeleri, kaydırınca beliren animasyon.
- Yerine: bölüm başlığı solda, açıklaması sağda; içerik çizgilerle ayrılmış liste ve tablolar (problem listesi, dört yetenek, üç arayüz sütunu, altyapı, hedef kitle, satış adımları, risk–önlem, ekip). Demo senaryoları kart yerine tıklanabilir satırlardır (senaryo, firma ve limit, not). Karşılaştırma tablosu dar ekranda konu başına alt alta iki satıra dönüşür (yatay kaydırma yok). Değerlendirme akışı aynı şekilde çalışır; adımlar çizgili liste, seçili adım lacivert.
- Rol seçimi ekranı (`#/demo`): üç kart yerine sola hizalı üç satır; Model Yöneticisi satırı PIN girişine açılır.

**Arayüz düzeltmeleri**
- Kenara oturması gereken tabloların bulunduğu 16 kartta iç boşluğu sıfırlayan ayar hiç uygulanmıyordu (kart varsayılan boşluğunu koruyordu); düzeltildi. Tablolar kart kenarına oturur, başlık bandı tam genişliktedir; telefonda firma künyesi tek sütun yerine iki sütundur.
- Sağ alttaki "AlphaAnalytica · TEKNOFEST 2026 Finansal Teknolojiler" etiketi sabit konumda içeriğin üstüne biniyordu; artık sayfanın en altında, sağda, akış içinde durur.
- Sezonsallık grafiğinde açıklama (legend) yazısı okunur renge alındı. Tarayıcı sekmesi için sayfa açıklaması ve paylaşım başlığı (meta description, Open Graph) eklendi; mobil tarayıcı çubuğu rengi açık zemine uyarlandı.
- Doğrulama: 1440, 1024, 768 ve 390 px genişliklerde tüm ekranlarda yatay taşma ve konsol hatası yoktur.

## R22 — Demo günü ve veri tutarlılığı düzeltmeleri (Ekim 2026)
Amaç: jürinin veya ziyaretçinin fark edebileceği tutarsızlıkları gidermek. Skor, not, temerrüt olasılığı ve limitlerin hiçbiri değişmez (METODOLOJI.md 10.1 tablosu aynen geçerlidir).

- **Sabit demo günü.** Uygulama "bugün" olarak 29.09.2026'yı kullanır (`DEMO_DATE`, `src/data/generators.ts`; yardımcı `src/lib/demoClock.ts`). Bekleme süresi bu güne göre sayılır; yeni karar, model sürümü, JSON dışa aktarma, model denetim izi ve piyasa istihbaratı kayıtları bu tarihle ve gerçek saatle yazılır. Böylece bekleme süreleri gerçek takvimle büyümez ve demo hangi gün açılırsa açılsın aynı görünür. "Demo Verisi" etiketinin ipucunda demo günü yazar.
- **Başvuru tarihleri.** Bekleyen 9 başvuru 16–28 Eylül 2026 arasında, iş günlerinde alınmıştır; kuyruktaki sıra aynıdır, bekleme 1–13 gündür. Demo verisi sürümü `r22` olur: tarayıcıda kayıtlı kararlar ve karar geçmişi başlangıç durumuna döner (model sürümleri korunur).
- **Beyanname farkı rastlantısı.** Defne Kırtasiye ve Anadolu Yapı'da mizan–KVB net satış farkı net dönem kârına kuruşu kuruşuna eşitti, Çağlayan Holding'de tam yarısıydı (üreteçte net kâr marjı ile beyanname farkı oranı aynı seçilmişti). KVB farkı oranları sırasıyla 0,0297, 0,0302 ve 0,0116 yapıldı; ekranda ve METODOLOJI.md'de gösterilen skorlar aynı kalır (Defne'de yalnızca Beyan Tutarlılığı alt puanı 91,8 → 92,0). Test, hiçbir firmada farkın net kâra veya onun yarısına/iki katına denk gelmediğini doğrular.
- **Sezon dönemi göstergeleri.** R5 ve R14'teki dönem kartı tanımı sezon dönemi ölçümlü göstergelerde (okul sezonu performansı, hasat dönemi hacmi) şöyle değişir: kart dönem seçiminden bağımsızdır; değer son 12 aydaki sezon aylarının aylık ortalaması ("Sezon aylarının ortalaması"), değişim önceki yılın aynı sezon aylarına göre ("önceki sezona göre"), mini grafik son 12 aydır. Okul sezonu kartı artık aynı seriden beslenen POS ciro kartını tekrar etmez. Portföy izleme listesinde bu satırlar "sezon" ibaresiyle ayrılır; kart alt başlığındaki dönem tarihleri sezon göstergelerinden alınmaz.
- **Portföy sektör dağılımı.** Paylar bir ondalıkla yazılır (%0,3); sıfırdan büyük paylar çubukta en az ince bir çizgi olarak görünür. Kartın altında en büyük tek firma ve onaylı limitteki payı yazar (tek firma yoğunlaşması); Tümü görünümünde en büyük firma holding ise "KOBİ dağılımını göster" bağlantısı ölçek filtresini KOBİ'ye çeker.
- **Sekme adresi.** Firma değerlendirmesi açıkken adresteki sekme değişirse (ör. `…/alternatif` → `…/kkb`) görünen sekme de değişir.

## R23 — Tanıtım sayfası: ürün ekran görüntüleri, paylaşım görseli, alt bilgi (Ekim 2026)
- **Ürün ekran görüntüleri.** Ürün bölümünün başında üç arayüzün gerçek ekran görüntüleri sekmeli bir vitrinde gösterilir (Tahsis Yöneticisi / Portföy Yöneticisi / Model Yöneticisi; dar ekranda Tahsis / Portföy / Model). Ekranlar: Defne Kırtasiye firma değerlendirmesi, Mavi Sepet E-Ticaret portföy firma detayı, alternatif ağırlığı %30'a çekilmiş (kaydedilmemiş) etki simülasyonu. Her görüntünün altında ne gösterdiğini anlatan bir cümle ve "Ekran görüntüsü · Model v1.0, demo verisi" notu bulunur. Sekmeler ok tuşlarıyla gezilir. Görüntü ince çizgili çerçevededir; gölge veya efekt yoktur. Mevcut üç sütunlu arayüz listesi altında aynen kalır.
- Görüntüler `src/assets/screens/` altında 1440×900 görünümden 1x ve 2x WebP olarak tutulur (`srcset` ile ekrana uygun olanı yüklenir, tembel yükleme). Sayfadaki diğer rakamlar canlı hesaplanmaya devam eder; ekran görüntüleri görseldir ve `scripts/screenshots.mjs` ile yeniden üretilir (makinedeki Chrome, `puppeteer-core` kalıcı bağımlılık değildir). Test, her ekranın iki çözünürlüğünün de var olduğunu doğrular.
- **Paylaşım görseli.** `public/og-image.png` (1200×630): kâğıt zemin, lacivert logo, "Bilançonun ötesini görün." sloganı, kısa açıklama ve tanıtım sayfasındaki canlı örnek kart (Defne Kırtasiye: skor, not, alt skorlar, önerilen limit). Aynı betikle üretilir. `index.html`'e `og:image` (boyut ve açıklamasıyla), `og:site_name`, `og:locale`, `og:url` ve `twitter:card` eklenir. og:image ve og:url mutlak adres ister: Vercel derlemesinde sitenin ana adresi (`VERCEL_PROJECT_PRODUCTION_URL`) yazılır; adres yoksa görsel kök yoldan verilir ve og:url çıkarılır.
- **Alt bilgi.** En altta "© 2026 AlphaAnalytica" satırı yer alır. İletişim e-postası `content.ts` içindeki `CONTACT_EMAIL` sabitindedir; şimdilik boştur ve boşken iletişim satırı gösterilmez. Doldurulduğunda © satırının yanında `mailto:` bağlantısı olarak görünür.

## R24 — Kredi Teklif Özeti (Ekim 2026)
- Tahsis Yöneticisi firma değerlendirme ekranının üst çubuğunda "Kredi teklif özeti" düğmesi bulunur; `#/tahsis/firma/:id/ozet` adresinde A4'e yazdırılabilir bir belge açılır. Belge bekleyen ve karara bağlanmış her başvuru için üretilir; karara bağlanmış firmada karar anındaki veri ve model sürümüyle gösterilir. "Yazdır / PDF" düğmesi tarayıcının yazdırma penceresini açar; PDF dosya adı "Kredi Teklif Özeti - [firma adı]" olur. Değerlendirme ekranına dönüşte analiz animasyonu tekrar oynatılmaz.
- Başlık: lacivert logo, "Kredi Teklif Özeti", belge numarası (`KT-[başvuru tarihi]-[VKN son 4 hane]`), belge tarihi (demo günü), firma adı, durum rozeti, model sürümü ve veri dönemi.
- Bölümler: 1) Müşteri bilgileri (künye, başvuru tarihi, talep tutarı). 2) Değerlendirme özeti: nihai skor, harf notu, temerrüt olasılığı, Findeks notu; geleneksel analiz ve 6 alt kategorisi, alternatif veri ve 3 alt bileşeni (puan, küçük çubuk, Güçlü / Orta / Zayıf); erken uyarı not tavanı varsa açıklaması. 3) Skoru en çok yükselten ve düşüren faktörler. 4) Erken uyarı sinyalleri ve diğer bankalar (KKB özeti, simülasyon etiketiyle). 5) Finansal özet (mizan ve KVB). 6) Kredi şartları: sistem önerisi ve karar varsa tahsis kararı yan yana; ürün kırılımı, teminat, vade ve fiyatlama; farklı şartlar mavi, limit sapması yüzdeyle; özel şartlar (kovenant); öneri yoksa nedeni. 7) Karar ve gerekçe: karar, karar veren, tarih, model sürümü, red gerekçesi, tahsisçi notu ve süreç kaydı; bekleyen başvuruda el ile doldurulacak "Tahsis görüşü" satırları. 8) Onay: Hazırlayan (Tahsis Yöneticisi), Kontrol eden (Kredi Risk Yönetimi) ve Onaylayan (Kredi Komitesi) imza kutuları; altında "nihai kredi kararı yetkili birimlere aittir" notu.
- Görünürlük kuralı geçerlidir: belgede formül, ağırlık, katsayı veya eşik yoktur; yalnızca skorlar, notlar, alt kategori puanları, niteliksel açıklamalar ve şartlar yer alır.
- Baskı: A4 dikey, uygulama kabuğu (kenar çubuğu, üst çubuk, köşe etiketi) gizlenir, renkler korunur, tüm ölçüler baskıda %12,5 küçülür. Her sayfanın altında "AlphaAnalytica · Kredi Teklif Özeti · Demo verisi" notu ve sayfa numarası (1 / 2) bulunur. Bölümler sayfa arasında bölünmez; çoğu başvuru 2 sayfaya sığar, uzun süreç kaydı veya çok sinyali olanlarda imza bölümü 3. sayfaya geçer.
- Belge numarası ve sistem önerisi ↔ tahsis kararı karşılaştırması `src/pages/tahsis/memoTerms.ts` içinde saf fonksiyonlardır ve testlidir.

## R25 — Model Doğrulama ekranı (simülasyon verisi) (Ekim 2026)
- Model Yöneticisi kenar çubuğunda "Etki Simülasyonu"nun altında **Model Doğrulama** (`#/model/dogrulama`) ekranı bulunur. Ekran bir kredi modelinin ayrıştırma gücünü, kalibrasyonunu ve istikrarını gösterir. Sayfanın üstünde sürekli "Simülasyon verisi" notu yer alır: örneklem sentetiktir, rakamlar gerçek bir portföyün performansı değildir.
- **Örneklem** (`src/data/validationSample.ts`, tohumlu üreteç): 2023–2025 kohortlarında 1.500'er, toplam 4.500 geçmiş değerlendirme (12 aylık temerrüt sonucuyla) ve 2026'da 1.000 güncel başvuru (sonuçsuz). Her gözlemde 6 geleneksel kategori puanı, SP / SU / TR ve veri kapsama oranı saklanır; üretim yöntemi METODOLOJI.md Bölüm 16'dadır.
- **Hesaplama** (`src/engine/modelValidation.ts`, saf ve testli): G, A, S, not ve PD her gözlem için seçili konfigürasyonla motorun kendi fonksiyonlarından yeniden hesaplanır. Bunun için kategori puanlarından G'yi ve SP/SU/TR'den A'yı birleştiren `combineCategoryScores` ve `combineAlternativeComponents` motordan dışa açılır; firma değerlendirmesi de aynı fonksiyonları kullanır. Örneklemde erken uyarı not tavanı ve Findeks yoktur.
- **İçerik:** özet kartları (nihai skorun Gini'si ve AUC'si, KS, gözlenen / beklenen temerrüt oranı, not dağılımı PSI'ı); ayrıştırma gücü (S, G ve A için ROC eğrileri, AUC / Gini / KS tablosu); not bazında kalibrasyon (gözlem, temerrüt, ortalama PD, gözlenen oran, binom testi üst kuyruk olasılığı ve Uygun / İzlenmeli / Uyumsuz / İhtiyatlı durumu, grafik); kohortlara göre tablo (gözlenen oran, ortalama PD, S / G / A Gini'si); istikrar (geliştirme örneklemi ile güncel başvuruların not dağılımı, PSI katkıları ve durumu); "Yöntem ve sınırlar" notu. Formüller Model Yöneticisi kuralı gereği ekranda yazılıdır.
- **Taslakla karşılaştırma:** aktif modele göre kaydedilmemiş veya taslak değişiklik varsa özet ölçüler ve ayrıştırma tablosu "aktif → taslak" olarak gösterilir (iyileşme yeşil, kötüleşme kırmızı); ayrıntı bölümleri için "Aktif model / Taslak" seçimi vardır.
- **Doğrulama kuralları** (`VALIDATION_CONVENTIONS`): binom testi uyarı 0,95, ret 0,99; PSI bantları 0,10 ve 0,25; boş not pay alt sınırı 0,0001; ROC eğrisinde 60 nokta. Bunlar istatistik kurallarıdır, model parametresi değildir; motor fonksiyonlarına parametre olarak verilir.
- v1.0 sonuçları (simülasyon): Gini S 0,554, G 0,473, A 0,470; gözlenen temerrüt %3,91, ortalama PD %3,40; BBB "İzlenmeli", diğer notlar "Uygun"; PSI 0,011. Alternatif ağırlık %30'da Gini 0,540. Test bu değerleri METODOLOJI.md ile eşitler.

## R26 — Mizan ve beyanname tutarlarındaki rastlantılar (Ekim 2026)
- Üç firmada üreteçte iki oran aynı seçildiği için farklı kalemler kuruşu kuruşuna eşit çıkıyordu: Defne Kırtasiye'de KVB matrahı = 400 Uzun Vadeli Banka Kredileri bakiyesi; Anadolu Yapı'da KVB matrahı = 780 Finansman Giderleri; Bodrum Mavi Tur'da KVB matrahı = 780 ve beyanname satış farkı = 400 bakiyesi.
- **KKEG:** mizan üretecine isteğe bağlı kanunen kabul edilmeyen giderler oranı (`kkegRatio`) eklenir. KVB matrahı = ticari kâr + KKEG; dönem kârı vergisi (691) ve KVB'deki ödenen vergi bu matrah üzerinden hesaplanır, net kâr buna göre azalır. Mizan denkliği geçmiş yıllar kârı (570/580) kalemiyle korunur; banka kredileri ve diğer bilanço kalemleri, dolayısıyla KKB ile mizan uyumu değişmez. KKEG oranları: Defne 0,0004, Anadolu 0,0003, Bodrum 0,0002; diğer firmalarda KKEG yoktur. Bodrum'un KVB satış farkı oranı 0,02 → 0,0198.
- Skor, not ve limitler değişmez; ekranda ve METODOLOJI.md 10.1'de yalnızca Anadolu Yapı'nın temerrüt olasılığı %5,80 → %5,81 olur. `docs/mizanlar/` altında Defne, Anadolu, Bodrum ve birleşik mizan PDF'leri yeniden üretilmiştir. Demo verisi sürümü `r26` olur (tarayıcıda kayıtlı kararlar başlangıç durumuna döner, model sürümleri korunur).
- Test: hiçbir firmada pozitif KVB matrahı ve beyanname satış farkı herhangi bir mizan hesabının bakiyesine denk gelmez (zarar eden firmada matrahın net zarara, 691 karşılığının ödenen vergiye eşitliği doğaldır ve kapsam dışıdır).

## R27 — Arayüz yenilemesi: erişilebilirlik, tutarlılık ve veri görselleştirme (Kasım 2026)
ui-ux-pro-max tasarım sistemi aramasıyla ("banking credit risk B2B dashboard", yoğunluk 8, hareket 2) yapılan denetimin sonucudur; `design-system/alphaanalytica/MASTER.md` dosyasında belgelenir. Yön değişmez: sade İsviçre stili, marka laciverti, IBM Plex Sans, 4 px köşe, kartta gölge yok. Veri setinin önerdiği altın vurgu (amber "uyarı" anlamıyla çakışır), Google Fonts CDN (çevrimdışı kuralı), büyük köşe/gölge ve GSAP kaydırma animasyonu reddedilmiştir. İşlevsellik, hesaplama ve veri akışı değişmez; yeni bağımlılık yoktur. R21'in renk ve yazı maddelerini günceller.

**Belirteçler (`src/index.css`)**
- Soluk metin #8A929D → **#636B78** (her açık zeminde ≥4,6:1). Yeni **form kenarlığı #7C8591** (≥3,4:1). Uyarı metni #B7791F → **#8A5A0B** (≥5,2:1); #B7791F yalnızca ikon ve grafik işareti (`warning-mark`). Rozet kenarları, kenar çubuğu ve lacivert zemin metinleri için adlandırılmış belirteçler; bileşenlerde doğrudan renk kodu kalmaz (Recharts değerleri `components/charts.tsx` CHART_COLORS'ta, belirteçlerle aynı).
- Yazı ölçeği 12 / 13 / 14 / 16 / 18 / 20 / 24 / 32 / 48 / 68 px; 10–11 px metin ve keyfi rem değerleri kaldırılır (grafik yazıları dahil en az 11 px).
- Hareket: varsayılan geçiş 150 ms, belirteçler 120 / 180 ms; `prefers-reduced-motion` açıkken animasyon ve geçiş yoktur, analiz animasyonu atlanır, tanıtım sayfası bölüm kaydırması anlıktır.

**Erişilebilirlik ve etkileşim**
- Her sayfada klavyeyle görünen "İçeriğe atla" bağlantısı; ana içerik `#icerik`. Sayfa değişince odak ana içeriğe taşınır (ilk yüklemede taşınmaz); kenar çubuğunda geçerli sayfa `aria-current`.
- Pencereler: açılınca odak ilk alana taşınır, Tab içeride döner, Escape kapatır, kapanınca odak açan düğmeye döner; başlık `aria-labelledby`.
- Form alanlarında odak çerçevesi kaldırılmaz (2 px halka), kenarlık 3:1. Dokunmatik cihazda düğme, form alanı ve gezinme öğeleri en az 44 px; segment kontrolleri ve bilgi ipucu düğmesi en az 24 px.
- Mobilde yalnızca ikon kalan düğmelerin erişilebilir adı vardır; uyarı ikonlarının metin karşılığı ekran okuyucuya okunur.

**Tablolar**
- Başvuru kuyruğu, Portföy firma listesi ve Etki Simülasyonu tablosu sütun başlığına tıklanarak sıralanır (artan / azalan / varsayılan, `aria-sort`); firma adı klavyeyle açılan bir düğmedir.
- Kuyruk ve firma listesinde filtre, arama, sıralama ve kaydırma konumu firmaya girip dönünce korunur (oturum içi).
- Yatay kaydırma alanları konumlandırılmıştır; ekran okuyucu metinleri sayfayı genişletmez.

**Grafikler**
- `ChartFigure`: grafikler tek görsel olarak duyurulur, ana bulgu metin özeti olarak okunur (Portföy skor trendi ve not dağılımında görünür de yazılır), veri ekran okuyucu tablosuyla verilir (sezonsallık, skor trendi, not dağılımları, KKB risk ve gecikme, şelale, duyarlılık, doğrulama).
- Üçüncü seri rengi #7FA3D6 → #4F78B8; çok serili çizgilerde seriler çizgi stiliyle de ayrılır (ROC: düz / kesikli / noktalı, sezonsallık ve KKB gayrinakdi risk kesikli).
- Mini grafik 4 noktadan az veride (1–3 aylık dönem) çizilmez; Tahsis gösterge kartında ay ay değerler yazılır, Portföy listesinde gösterilmez.
- Doğrulama kalibrasyon grafiği gözlenen / beklenen oranını gösterir (1 = tam uyum çizgisi; izlenmeli amber, uyumsuz kırmızı); oranlar nottan nota 100 kat değiştiği için eski grafikte düşük notlar okunmuyordu.

**Yerleşim ve performans**
- Firma değerlendirmesinde bekleyen başvurunun karar paneli ve karar geçmişi geniş ekranda sayfa kayarken görünür kalır.
- Tahsis, Portföy ve Model Yöneticisi ekranları rol başına ayrı pakette tembel yüklenir (`src/routes`); tanıtım sayfası ve rol seçimi ilk pakettedir.
- Tanıtım sayfası: karşılaştırma tablosunun altında ve alt bilgide "Metodolojiyi indir (PDF)"; belge `docs/METODOLOJI.pdf`'ten paketlenir (tek kaynak). Ürün ekran görüntüleri ve paylaşım görseli yeni görünümle yeniden üretilmiştir.
- Doğrulama: 13 ekran × 1920 / 1366 / 1024 / 390 px × normal ve Sunum Modu'nda yatay taşma ve konsol hatası yok; klavye, pencere odağı ve "hareketi azalt" davranışı tarayıcıda denenmiştir.

## R28 — Mizan ve kurumlar vergisi beyannamesi yükleme (Kasım 2026)
- Tahsis Yöneticisi Başvuru Kuyruğu'nda **Yeni başvuru yükle** düğmesi `#/tahsis/yeni` ekranını açar. Kullanıcı mizanı (PDF, Excel .xlsx veya CSV) ve isteğe bağlı olarak kurumlar vergisi beyannamesini (PDF) sürükleyip bırakır veya seçer. Dosyalar yalnızca tarayıcıda okunur, sunucuya gönderilmez; PDF (pdf.js) ve Excel (read-excel-file) okuyucuları yalnızca bu ekranda tembel yüklenir ve ortak pakete girmez. Çevrimdışı çalışma kuralı korunur (CDN yok).
- Okuma kuralları METODOLOJI.md Bölüm 17'dedir: başlık satırından sütun eşleme (PDF'te sütun konumuyla), alt hesapların ana hesaba toplanması, denklik ve kapanış kontrolleri, başlıktan firma adı/VKN/dönem; beyannamede matrah, hesaplanan vergi, ticari kâr ve net satışlar (önceki/cari dönem mizanla eşleştirilerek). Kod: `src/import/` (saf fonksiyonlar, testli).
- Ekranda: okunan hesap ve alt hesap sayısı, denklik rozeti, mizandan türetilen temel büyüklükler, açılır hesap tablosu; beyanname alanları (düzeltilebilir, mizan farkı rozetiyle); künye (ad, VKN, il, sektör, kuruluş yılı, çalışan sayısı ve ölçeği, mali yıl, talep tutarı); amortisman (796'dan öneri), 12 aylık anapara (303'ten öneri), karşılıksız çek ve vergi/SGK borcu işaretleri. Eksik veya hatalı alanlar gönderimde satır içinde gösterilir. Örnek mizan ve beyanname indirilebilir (`public/ornekler/`, hayali firma, `scripts/ornek_dosyalar.py`).
- Gönderilen başvuru `importedFirms` olarak localStorage'da tutulur (`alphaanalytica:importedFirms`), kuyruğa "Tahsis Bekliyor" olarak ve "Dosyadan" rozetiyle eklenir; analiz animasyonuyla değerlendirme ekranı açılır. Karar, revize, red, kredi teklif özeti ve portföy izleme demo firmalarıyla aynı çalışır. Demo verisi sürümü değişse de yüklenen başvurular ve kararları korunur; Ctrl+Shift+R hepsini siler. Değerlendirme ekranında kaynak dosyalar ve "Başvuruyu sil" (onaylı) bulunur. Model Yöneticisi'nin etki simülasyonu ve doğrulama ekranı yalnızca demo firmalarını kapsar.
- Alternatif veri ve KKB yoktur: veri kapsama düzeltmesiyle alternatif skor nötr değerdir, KKB adımları atlanır. Alternatif Veri sekmesinde bu durum açıklanır; Portföy firma detayında skor trendi yerine not gösterilir; kredi teklif özetinde alternatif alt bileşenler yerine açıklama satırı ve dosya adı yer alır.
- Motor: aylık ciro yoksa SU ve TR nötr değer alır (önceden ciro yokken SU 100 çıkıyordu); "alternatif veri bilançoyu teyit etmiyor" izleme sinyali alternatif verisi hiç olmayan başvuruda üretilmez; finansman gideri 781 Yansıtma hesabını düşer (7/A mizanında 660 ile 780 iki kez sayılmaz). Demo firmalarının skor, not ve limitleri değişmez.
- Tanıtım sayfasının Demo bölümünde "Kendi mizanınızı yükleyin" satırı ekranı açar.

## R29 — Gerçek mizan ve beyanname biçimleri (Kasım 2026)
- Gerçek muhasebe programı (FastReport) mizanları ve GİB e-beyanname PDF'leriyle denenip okuyucu genişletildi; ayrıntı METODOLOJI.md Bölüm 17.
- Mizan PDF: "Bak. Borç / Bak. Alacak" başlıkları; tutarın sütuna sağ kenar veya orta hizasıyla atanması; tutara yapışık uzun hesap adlarının ayrılması; harfli alt hesap kodları; dosyadaki genel toplamla karşılaştırma; dönem başı/sonu ve ay sayısı; "… Tarihleri Arası Mizan" satırının firma adı sanılmaması.
- Beyanname: kurumlar vergisine ek olarak geçici vergi beyannamesi (dönem ve kümülatif ay sayısı); etiketler satır başında ve öncelik sırasıyla (nihai hesaplanan vergi, asgari vergi matrahının karıştırılmaması, sıfır kâr satırı ile dolu zarar satırı); ekteki gelir tablosunun ana kalemleri.
- Gelir tablosu kapatılmış yıl sonu mizanında gelir tablosu beyanname ekinden, beyanname yoksa hareket toplamlarından (yaklaşık, uyarılı) kurulur; hesaplar listede yoksa beyanname zorunludur. Önceki sürümde bu mizanlar reddediliyordu.
- Ara dönem mizanı (3, 6, 9 ay): `FinancialSupplement.periodMonths` ile gelir tablosu akışları oranlar ve limit için yıllıklandırılır, bilanço değişmez; beyanname tutarlılığı dönem net satışıyla (`FinancialStatement.periodNetSales`) ölçülür. Demo firmalarında `periodMonths` yoktur (12); sonuçları değişmez.
- Gelir tablosu açık mizanda 590/591'deki önceki yıl sonucu 570/580'e alınır, bakiyesi sıfır 590/591 satırı yok sayılır; böylece cari dönem kârı özkaynağa eklenir.
- Ekranda: mizan dönemi (ay) seçimi, beyanname türü ve dönemi, gelir tablosu kaynağı, ara dönemde "(yıllık)" etiketleri; değerlendirme ekranında ve kredi teklif özetinde beyanname türü, mizan dönemi ve dönem satışlarıyla karşılaştırma.
- Gerçek dosyalar depoya eklenmedi; testler sentetik verilerle aynı biçimleri doğrular.

## R30 — Ekip bölümü (Kasım 2026)
- Tanıtım sayfasının ekip bölümünde yalnızca Osman Yağmur (Takım Kaptanı · Team Lead & System Architect) ve Alp Hatipoğlu (Data Engineering & Integration Lead) yer alır. Muhammed Mustafa Kaymaz ve Aziz Mert Kayalar listeden çıkarıldı; R16, R20 ve R29 öncesindeki ekip maddelerinin yerine geçer. Fotoğraf dosyası depoda kalır, sayfada kullanılmaz.


## R31 — Slogan ve tasarım sistemi dosyası (Kasım 2026)
- Slogan "Her sektör kendi ölçüsüyle." olur; "Bilançonun ötesini görün." kullanılmaz. Tanıtım sayfası giriş başlığı "Her sektör **kendi ölçüsüyle**." (ince + kalın karşıtlığı korunur), alt bilgideki slogan (`SLOGAN`), `og:title` ve `og:image:alt` buna göre güncellenir; `public/og-image.png` aynı betikle (`scripts/screenshots.mjs`) yeni sloganla yeniden üretilir. Bölüm 376 ve 400'deki slogan geçişlerinin yerine geçer.
- `design-system/alphaanalytica/MASTER.md`, `src/index.css` belirteçleri ve Alpha Loop logo kılavuzuyla uyumlu olacak şekilde yeniden yazılır. Eski dosyadaki #0F172A / #1E3A8A / altın #A16207 paleti, 8px köşe, kart gölgesi ve kayarak beliren animasyon geçersizdir; geçerli değerlerin tek kaynağı `src/index.css`'tir.

## R32 — Tanıtım sayfası açıklama metinleri: sektörel derecelendirme (Aralık 2026)
- Yatırımcı sunumu hazırlık notlarındaki site mesaj eşlemesinin (28 Kasım 2026) "Hero" ve "Sayfa başlığı ve paylaşım metni" satırları uygulanır. Giriş bölümünün üst etiketi "Sektörel derecelendirme motoru", açıklama paragrafı "AlphaAnalytica, kredi kuruluşunun zaten topladığı mizan, beyanname ve KKB verisini her sektörün kendi kriterleri, sezonu ve kıyas değerleriyle derecelendirir; skor, not ve limiti gerekçesiyle üretir." olur.
- `index.html`: sayfa başlığı "AlphaAnalytica · Sektörel derecelendirme"; `meta description` ve `og:description` mizan, beyanname ve KKB verisinin sektörün kendi ölçütleriyle nota çevrildiğini anlatır, "sektöre özgü alternatif veri" ifadesi kalkar. `og:title` R31'deki sloganla kalır; paylaşım görseli değişmez.
- Giriş bölümündeki canlı değerlendirme kartı, istatistik bandı, çözüm, değerlendirme akışı, demo senaryoları ve riskler bölümü değişmez: bunlar demoya Faz 1 modu eklenince güncellenir, aksi halde site ile demo çelişir. Demo ekranlarındaki (giriş ekranı, kenar çubuğu) alt başlık da o zamana kadar kalır.

## R33 — Ekip unvanları: kurucu ortaklar (Aralık 2026)
- AlphaAnalytica yarışma takımından girişime dönüştüğü için ekip bölümündeki yarışma unvanları kalkar: Osman Yağmur "Kurucu Ortak & CEO", Alp Hatipoğlu "Kurucu Ortak & CTO" olarak yazılır. "Takım Kaptanı" etiketi kullanılmaz. Osman Yağmur'un sorumluluk satırı "Şirket ve ürün yönetimi, sistemin iskeleti ve iki teknik alanın birleştirilmesi" olur; Alp Hatipoğlu'nunki değişmez. R16'daki "Unvanlar sunumda kullanılan İngilizce hâliyle yazılır" kuralının ve R30'daki unvanların yerine geçer.

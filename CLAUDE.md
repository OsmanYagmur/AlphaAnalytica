# AlphaAnalytica — Proje Kuralları

Bu proje TEKNOFEST 2026 Finansal Teknolojiler finali için çevrimdışı bir demo uygulamasıdır.
Tam şartname **SPEC.md** dosyasındadır. Aşama aşama ilerlenir; aşama listesi **ASAMALAR.md** dosyasındadır.

## Çalışma şekli
- Her görevde önce SPEC.md'nin ilgili bölümlerini oku. Şartnamede yazan hiçbir detayı atlama, kendi yorumunla sadeleştirme.
- Sadece istenen aşamayı yap. Bitince dur, kısa bir özet ver (ne yapıldı, hangi dosyalar, varsa eksik/sorun). Sonraki aşamaya kendiliğinden geçme.
- Uzun planlama yapma; aşamayı küçük adımlara bölüp doğrudan uygulamaya başla.
- Her aşama sonunda `npm run build` ve `npm test` hatasız geçmeli.
- Her aşama sonunda anlamlı bir mesajla git commit at.
- Revizyonlar: her revizyon SPEC.md sonundaki "# REVİZYONLAR" bölümüne bir sonraki numarayla (R4, R5 …) madde olarak eklenir. Revizyon, yukarıdaki şartname maddeleriyle çelişirse revizyon geçerlidir. Her revizyondan sonra `npm test` ve `npm run build` çalıştırılır, commit atılır, durulur ve özet verilir. METODOLOJI.md etkileniyorsa o da (ve `docs/METODOLOJI.pdf`) güncellenir.

## Teknik kurallar
- Stack: Vite + React + TypeScript + Tailwind CSS + Recharts + lucide-react. Test: Vitest.
- Backend yok. Tamamen çevrimdışı çalışır; CDN yok, fontlar @fontsource ile yerel (IBM Plex Sans, IBM Plex Mono).
- Veri: /src/data. Hesaplama: /src/engine altında saf TypeScript fonksiyonları.
- Motor hiçbir ağırlık, eşik veya katsayıyı sabit kod olarak içermez. Her parametre /src/engine/modelConfig.ts'teki tipli konfigürasyondan okunur (varsayılan = Model v1.0).
- UI hiçbir skoru veya limiti elle yazmaz; her şey motordan gelir.
- Aktif config, model sürümleri ve kararlar localStorage'da tutulur.

## Görünürlük
- Tahsis Yöneticisi ve Portföy Yöneticisi ekranlarında formül, ağırlık, katsayı veya eşik GÖRÜNMEZ. Yalnızca skor, not, alt kategori çubukları ve niteliksel açıklamalar.
- Formüller ve parametreler yalnızca Model Yöneticisi panelinde görünür.

## Dil ve format
- Tüm arayüz Türkçe. Para birimi TL, sayı formatı tr-TR (1.250.000 ₺).

## Tasarım (özet — ayrıntı SPEC.md "TASARIM" bölümünde)
- Banka iç kurumsal yazılımı görünümü. Mor/pembe gradyan, neon, glassmorphism, parlama, emoji YOK.
- Renkler (R21, R27): zemin #F5F6F2 (logo paketindeki kâğıt beyazı), kart #FFFFFF, lacivert #12233D (marka), kenar çubuğu #0E1B2E, metin #18202C, ikincil #56606E, soluk metin #636B78, çizgi #DFE2DC, form kenarlığı #7C8591, vurgu #27559B (lacivertle aynı tonda mavi; turkuaz ve altın kullanılmaz), olumlu #1E7B4F, uyarı metni #8A5A0B (ikon/çubuk #B7791F), olumsuz #B42318. Belirteçler `src/index.css` içindedir; bileşenlerde doğrudan renk kodu yazılmaz (Recharts için `components/charts.tsx` CHART_COLORS). Tasarım sistemi: `design-system/alphaanalytica/MASTER.md`.
- 8px ızgara, 1px çizgiler, köşe yuvarlama en fazla 4px, kartlarda gölge yok (gölge yalnızca açılan pencerede). Sayılar IBM Plex Sans, tabular rakamlar; IBM Plex Mono yalnızca formüllerde. Küçük etiketler büyük harfe çevrilmez. Yazı ölçeği 12/13/14/16/18/20/24/32/48/68 px; 12 px altı yok.
- Erişilebilirlik (R27): metin kontrastı en az 4,5:1, kontrol kenarlığı ve grafik serileri 3:1; görünür odak halkası; pencerelerde odak yönetimi; "İçeriğe atla"; `prefers-reduced-motion`; tıklama alanı en az 24 px (dokunmatikte 44 px); grafiklerde metin özeti (`ChartFigure`), seriler renk + çizgi stiliyle ayrılır; 4 noktadan az veride mini grafik yerine değer.
- Tanıtım sayfası (R21): açık zemin, çizgilerle ayrılmış liste ve tablolar. Renkli kutu içinde ikon, ikonlu kart ızgarası, numaralı bölüm etiketi, hap biçimli rozet, ızgara desenli zemin ve kaydırınca beliren animasyon KULLANILMAZ.

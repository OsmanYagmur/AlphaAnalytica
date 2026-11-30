# AlphaAnalytica — Tasarım Sistemi (Master)

> **Kural:** Bir sayfa için `design-system/pages/[sayfa-adı].md` varsa o dosya bu dosyanın önüne geçer; yoksa aşağıdaki kurallar geçerlidir.
>
> **Tek kaynak:** Renk, yazı, boşluk ve köşe değerlerinin geçerli hâli `src/index.css` içindeki `@theme` belirteçleridir. Bu dosya onları özetler; çelişki olursa `src/index.css` geçerlidir. Bileşenlerde doğrudan renk kodu yazılmaz, belirteç sınıfı kullanılır (`bg-navy`, `text-muted`, `border-line` …). Recharts renkleri `src/components/charts.tsx` içindeki `CHART_COLORS`'tan gelir.
>
> **Marka kılavuzu:** Logo ve kurumsal kimlik kuralları "AlphaAnalytica Kurumsal Kimlik" tasarım sisteminde (https://claude.ai/artifact/6jB76Afaj645ogMN2MmPH9) ve Alpha Loop logo paketindeki `Alpha_Loop_Kullanim_Kilavuzu.pdf` dosyasındadır.

---

**Proje:** AlphaAnalytica · **Slogan:** "Her sektör kendi ölçüsüyle."
**Güncelleme:** 30 Kasım 2026 (R31) · **Kategori:** Bankacılık iç kurumsal yazılımı
**Ayarlar:** Hareket 2/10 (yalnızca kısa durum geçişleri) · Yoğunluk 8/10 (arayüz) — tanıtım sayfası daha ferah

---

## Renkler

Tek marka rengi lacivert `#12233D` (Alpha Navy). Turkuaz, altın, mor/pembe gradyan, neon, parlama ve cam efekti kullanılmaz.

| Rol | Hex | Belirteç | Kullanım |
|---|---|---|---|
| Zemin | `#F5F6F2` | `--color-canvas` | Sayfa zemini (logo paketindeki kâğıt beyazı) |
| Yüzey | `#FFFFFF` | `--color-surface` | Kart, tablo, form |
| Sakin yüzey | `#ECEEE8` | `--color-subtle` | Nötr rozet, tablo başlığı, hover |
| Çizgi | `#DFE2DC` | `--color-line` | 1px ayırıcı ve kart kenarı |
| Form kenarlığı | `#7C8591` | `--color-line-strong` | Kontrol kenarı (zemine en az 3:1) |
| Marka laciverti | `#12233D` | `--color-navy` | Logo, başlıklar, birincil düğme, koyu bölümler |
| Lacivert ikinci katman | `#23395A` | `--color-navy-soft` | Lacivert düğme hover, koyu zeminde kart |
| Kenar çubuğu | `#0E1B2E` | `--color-sidebar` | Uygulama kenar çubuğu |
| Kenar çubuğu çizgi / seçili / kontrol | `#1D2D45` / `#1B2C46` / `#34465F` | `--color-sidebar-line` / `-active` / `-control` | |
| Kenar çubuğu metin / soluk / vurgu | `#B7C2D3` / `#8B97AB` / `#8FB0E3` | `--color-sidebar-text` / `-muted` / `-accent` | Koyu zeminde metin ve vurgu |
| Lacivert üstü metin | `#B9C3D3` / `#9AA7BA` | `--color-on-navy` / `-muted` | Koyu bölüm ikincil metni |
| Metin | `#18202C` | `--color-ink` | Gövde metni |
| İkincil metin | `#56606E` | `--color-muted` | Açıklama, küçük etiket |
| Soluk metin | `#636B78` | `--color-faint` | Kaynak, tarih (her açık zeminde ≥ 4,5:1) |
| Vurgu | `#27559B` | `--color-accent` | Bağlantı, odak halkası, grafik ana serisi, BBB notu. Logoda kullanılmaz |
| Vurgu hover / soft / çizgi | `#1F4680` / `#EDF2F9` / `#CBD8EC` | `--color-accent-hover` / `-soft` / `-line` | |
| Olumlu | `#1E7B4F` (+ `#E7F2EC`, `#C9E1D4`) | `--color-positive` (`-soft`, `-line`) | A ve üstü not, onay |
| Uyarı | `#8A5A0B` metin, `#B7791F` ikon/çubuk (+ `#F7EFE1`, `#ECDCBC`) | `--color-warning`, `--color-warning-mark` (`-soft`, `-line`) | BB/B notu, uyarı |
| Olumsuz | `#B42318` (+ `#F8E8E6`, `#ECCAC6`, koyu zeminde `#F3B1AA`) | `--color-negative` (`-soft`, `-line`, `-on-dark`) | CCC ve altı, erken uyarı, red |
| Değiştirilmiş hücre | `#FDF6E3` | `--color-edited` | Kaydedilmemiş parametre |
| Grafik azalış | `#8FA1B8` | `--color-chart-down` | İkincil seri; 3:1 altında olduğu için her zaman çizgi stili veya etiketle |

Not → ton: AAA/AA/A olumlu · BBB vurgu · BB/B uyarı · CCC ve altı olumsuz. Durum hiçbir zaman yalnızca renkle verilmez; yanında kelime veya ikon bulunur.

## Tipografi

- **IBM Plex Sans** (300/400/500/600/700, `@fontsource` ile yerel). **IBM Plex Mono** yalnızca formül ve hesap kodunda.
- Sayılar Plex Sans + tabular rakam (`.num`). Küçük etiketler (`.label-caps`, 12px 500 `muted`) büyük harfe çevrilmez.
- Büyük başlıklar ince ve sıkıdır: 300 ağırlık, `tracking-[-0.02em]`, `text-navy`. Logodaki "Alpha kalın / Analytica ince" karşıtlığı başlıkta 1–3 kelimelik 600 vurguyla tekrarlanır (ör. "Her sektör **kendi ölçüsüyle**."); başlık başına bir kez.
- Ölçek: 12 / 13 / 14 / 16 / 18 / 20 / 24 / 32 / 48 / 68 px (`--text-display` 4.25rem, satır 1.04). 12px altı yok.

## Boşluk, köşe, gölge

- 8px ızgara; ayrım 1px çizgiyle.
- Köşeler: `--radius-sm` 2px, `--radius-md` 3px (düğme, form), `--radius-lg` 4px (kart, pencere). 4px üstü yok; hap biçimi yok.
- Gölge: kartlarda yok (`--shadow-card` boş). Yalnızca açılan pencere ve menüde `--shadow-pop: 0 10px 30px rgb(18 35 61 / 0.14)`.

## Bileşenler (gerçek uygulama: `src/components/ui.tsx`)

- **Düğme** (`Button`): `rounded-md`, `font-medium`, md 36px yükseklik (dokunmatikte min 44px). Varyantlar: `primary` lacivert zemin + beyaz yazı (hover `navy-soft`); `accent` vurgu zemini + beyaz; `secondary` beyaz yüzey + `line` kenar (hover `subtle`); `danger` beyaz yüzey + `negative` yazı; `ghost` saydam. Tanıtım sayfasındaki ana çağrı `ButtonPrimary`: 44px, lacivert.
- **Kart** (`Card`): `rounded-lg border border-line bg-surface`, gölgesiz; başlık şeridi alt çizgiyle ayrılır, iç boşluk `px-5 py-4`.
- **Harf notu rozeti** (`GradeBadge`): 600, tabular, 1px kenar, ton nottan türetilir (yukarıdaki eşleme).
- **Pencere** (`Modal`): `shadow-pop`, odak içeride döner, Esc ile kapanır, kapanınca odak açan öğeye döner.
- **Odak:** `:focus-visible` → 2px `accent` dış çizgi, 1px boşluk.

## Logo

- Dosyalar `src/assets/brand/` (Alpha Loop paketinin güvenli alanı kırpılmış yatay SVG'leri) ve `public/favicon.svg`; bileşen `src/components/Logo.tsx`.
- Açık zeminde lacivert, koyu zeminde beyaz sürüm. Renk değiştirilmez, CSS filtresi/gölge eklenmez, esnetilmez; yatay logo en az 200px genişlikte. Dar alanda yalnızca sembol.
- Logo IBM Plex ile yeniden dizilmez; SVG olduğu gibi kullanılır. Erişilebilir ad: "AlphaAnalytica".

## Stil kuralları

- **Görünüm:** sade, kurumsal, bol boşluk; banka iç yazılımı ciddiyeti.
- **Tanıtım sayfası (R21):** açık zemin; çizgilerle ayrılmış liste ve tablolar. Renkli kutu içinde ikon, ikonlu kart ızgarası, numaralı bölüm etiketi, hap biçimli rozet, ızgara desenli zemin ve kaydırınca beliren animasyon kullanılmaz.
- **Görseller:** gerçek demo ekranları; stok fotoğraf, robot/beyin/devre görseli, süs ikonu ve emoji yok. İkonlar lucide-react, metnin yanında, renkli kutusuz.
- **Grafikler:** ana seri `accent`, ikincil `chart-down` + kesik çizgi; her grafikte metin özeti (`ChartFigure`); 4 noktadan az veride mini grafik yerine değer.
- **Erişilebilirlik (R27):** metin ≥ 4,5:1, kontrol kenarı ve grafik serisi ≥ 3:1, "İçeriğe atla", `prefers-reduced-motion`, tıklama alanı ≥ 24px (dokunmatikte 44px).

## Hareket

- Yalnızca kısa durum geçişleri: `--duration-fast` 120ms, `--duration-base` 180ms (varsayılan geçiş 150ms). Kaydırmaya bağlı giriş animasyonu ve sürekli hareket yok; `prefers-reduced-motion` açıksa geçişler kapanır.

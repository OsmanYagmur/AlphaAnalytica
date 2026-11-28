"""
Örnek yükleme dosyaları (R28): hayali bir firmanın 2025 kapanış öncesi mizanı
(Excel, alt hesaplı) ve kurumlar vergisi beyannamesi özeti (PDF).

Dosyalar tanıtım sayfasında ve "Yeni başvuru" ekranında indirilebilir; ziyaretçi
kendi dosyası olmadan yükleme akışını deneyebilir. Belgeler resmî GİB çıktısı
değildir; her sayfada "Örnek belge · hayali firma" yazar.

Çalıştırma:  python3 scripts/ornek_dosyalar.py
Çıktı:       public/ornekler/ornek-mizan-2025.xlsx
             public/ornekler/ornek-kurumlar-vergisi-beyannamesi-2025.pdf
"""

from __future__ import annotations

import os
import random
from decimal import ROUND_HALF_UP, Decimal

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "ornekler")

FIRM = "YEŞİLVADİ YAPI MARKET LTD. ŞTİ."
VKN = "4810275536"
TAX_OFFICE = "Ostim V.D."
YEAR = 2025
KKEG = Decimal("18230.00")
TAX_RATE = Decimal("0.25")
PREPAID_TAX = Decimal("365000.00")

D = lambda v: Decimal(str(v)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)  # noqa: E731

# (kod, ad, bakiye; + borç / − alacak, alt hesaplar)
BALANCES: list[tuple[str, str, Decimal, list[tuple[str, str, Decimal]]]] = [
    ("100", "Kasa", D(84215.40), []),
    ("102", "Bankalar", D(0), [("102.01", "Banka A - TL Vadesiz Hesap", D(812440.20)), ("102.02", "Banka B - TL Vadesiz Hesap", D(434390.55))]),
    ("103", "Verilen Çekler ve Ödeme Emirleri (−)", D(-156000.00), []),
    ("120", "Alıcılar", D(0), [("120.01", "Müteahhit Müşteriler", D(2410880.10)), ("120.02", "Perakende Müşteriler", D(1501724.08))]),
    ("121", "Alacak Senetleri", D(645300.00), []),
    ("153", "Ticari Mallar", D(0), [("153.01", "Çimento ve Agrega", D(1284512.40)), ("153.02", "İnşaat Demiri", D(1918650.22)), ("153.03", "Seramik ve Vitrifiye", D(1182750.00))]),
    ("191", "İndirilecek KDV", D(212447.31), []),
    ("254", "Taşıtlar", D(1180000.00), []),
    ("255", "Demirbaşlar", D(426850.00), []),
    ("257", "Birikmiş Amortismanlar (−)", D(-498320.00), []),
    ("300", "Banka Kredileri", D(0), [("300.01", "Banka A - Rotatif Kredi", D(-1450000.00)), ("300.02", "Banka B - Spot Kredi", D(-900000.00))]),
    ("303", "Uzun Vadeli Kredilerin Anapara Taksitleri ve Faizleri", D(-412500.00), []),
    ("320", "Satıcılar", D(0), [("320.01", "Çimento ve Demir Tedarikçileri", D(-2214600.40)), ("320.02", "Diğer Satıcılar", D(-1469615.53))]),
    ("321", "Borç Senetleri", D(-520000.00), []),
    ("335", "Personele Borçlar", D(-96412.50), []),
    ("360", "Ödenecek Vergi ve Fonlar", D(-142380.25), []),
    ("361", "Ödenecek Sosyal Güvenlik Kesintileri", D(-58940.12), []),
    ("370", "Dönem Kârı Vergi ve Diğer Yasal Yükümlülük Karşılıkları", D(0), []),  # aşağıda hesaplanır
    ("371", "Dönem Kârının Peşin Ödenen Vergi ve Diğer Yükümlülükleri (−)", PREPAID_TAX, []),
    ("400", "Banka Kredileri", D(-825000.00), []),
    ("500", "Sermaye", D(-1500000.00), []),
    ("540", "Yasal Yedekler", D(-120400.00), []),
    ("570", "Geçmiş Yıllar Kârları", D(0), []),  # denkleştirme
    ("600", "Yurtiçi Satışlar", D(-28912450.60), []),
    ("610", "Satıştan İadeler (−)", D(561810.35), []),
    ("621", "Satılan Ticari Mallar Maliyeti (−)", D(23108412.80), []),
    ("631", "Pazarlama, Satış ve Dağıtım Giderleri (−)", D(1642330.40), []),
    ("632", "Genel Yönetim Giderleri (−)", D(1214905.60), []),
    ("642", "Faiz Gelirleri", D(-38240.10), []),
    ("691", "Dönem Kârı Vergi ve Diğer Yasal Yükümlülük Karşılıkları (−)", D(0), []),  # aşağıda hesaplanır
    ("780", "Finansman Giderleri", D(512671.20), []),
]


def main_balance(entry) -> Decimal:
    code, _, bal, subs = entry
    return sum((s[2] for s in subs), Decimal(0)) if subs else bal


def compute():
    by = {e[0]: e for e in BALANCES}
    net_sales = -(main_balance(by["600"]) + main_balance(by["610"]))
    expenses = sum(main_balance(by[c]) for c in ("621", "631", "632", "780"))
    income = -main_balance(by["642"])
    commercial_profit = net_sales - expenses + income
    tax_base = commercial_profit + KKEG
    tax = D(tax_base * TAX_RATE)
    rows = []
    for code, name, bal, subs in BALANCES:
        if code == "370":
            bal = -tax
        if code == "691":
            bal = tax
        rows.append([code, name, bal, subs])
    total = sum((main_balance(r) for r in rows if r[0] != "570"), Decimal(0))
    for r in rows:
        if r[0] == "570":
            r[2] = -total
    assert rows[[r[0] for r in rows].index("570")][2] < 0, "Geçmiş yıllar kârı negatif çıktı"
    return rows, dict(net_sales=net_sales, gross_sales=-main_balance(by["600"]), returns=main_balance(by["610"]),
                      cogs=main_balance(by["621"]), opex=main_balance(by["631"]) + main_balance(by["632"]),
                      finance=main_balance(by["780"]), other_income=income,
                      commercial_profit=commercial_profit, kkeg=KKEG, tax_base=tax_base, tax=tax)


def turnover(balance: Decimal, rnd: random.Random) -> tuple[Decimal, Decimal]:
    """Bakiye ile tutarlı borç/alacak hareket toplamları."""
    if balance == 0:
        return Decimal(0), Decimal(0)
    move = D(abs(balance) * Decimal(str(rnd.uniform(0.6, 3.2))))
    return (abs(balance) + move, move) if balance > 0 else (move, abs(balance) + move)


GROUPS = {"1": "DÖNEN VARLIKLAR", "2": "DURAN VARLIKLAR", "3": "KISA VADELİ YABANCI KAYNAKLAR", "4": "UZUN VADELİ YABANCI KAYNAKLAR",
          "5": "ÖZKAYNAKLAR", "6": "GELİR TABLOSU HESAPLARI", "7": "MALİYET HESAPLARI"}


def write_xlsx(rows):
    rnd = random.Random(2025)
    wb = Workbook()
    ws = wb.active
    ws.title = "Mizan"
    bold = Font(bold=True)
    ws.append([FIRM])
    ws.append(["GENEL GEÇİCİ MİZAN (Kapanış Öncesi)"])
    ws.append([f"Vergi No: {VKN}", "", f"Vergi Dairesi: {TAX_OFFICE}"])
    ws.append([f"Dönem: 01.01.{YEAR} - 31.12.{YEAR}", "", "Tutarlar TL"])
    ws.append(["Örnek belge · hayali firma · AlphaAnalytica demosu için hazırlanmıştır"])
    ws.append([])
    ws.append(["Hesap Kodu", "Hesap Adı", "Borç", "Alacak", "Borç Bakiye", "Alacak Bakiye"])
    header_row = ws.max_row
    for c in ws[header_row]:
        c.font = bold
        c.fill = PatternFill("solid", fgColor="E8EBEF")
        c.border = Border(bottom=Side(style="thin"))
    for r in (1, 2):
        ws.cell(r, 1).font = Font(bold=True, size=12 if r == 1 else 11)

    group = None
    gsum = [Decimal(0)] * 4
    grand = [Decimal(0)] * 4

    def flush():
        if group is None:
            return
        ws.append([f"{group} Grup Toplamı", "", *[float(v) for v in gsum]])
        for c in ws[ws.max_row]:
            c.font = bold

    for code, name, bal, subs in rows:
        if code[0] != group:
            flush()
            group = code[0]
            gsum = [Decimal(0)] * 4
            ws.append([group, GROUPS[group]])
            ws.cell(ws.max_row, 2).font = bold
        sub_rows = []
        if subs:
            b_tot = a_tot = Decimal(0)
            for scode, sname, sbal in subs:
                b, a = turnover(sbal, rnd)
                b_tot += b
                a_tot += a
                sub_rows.append([scode, sname, b, a, max(sbal, 0), max(-sbal, 0)])
            total_bal = sum(s[2] for s in subs)
            main = [code, name, b_tot, a_tot, max(total_bal, 0), max(-total_bal, 0)]
        else:
            b, a = turnover(bal, rnd)
            main = [code, name, b, a, max(bal, 0), max(-bal, 0)]
        for line in [main, *sub_rows]:
            ws.append([line[0], line[1], *[float(v) if v else None for v in line[2:]]])
            if line is main:
                ws.cell(ws.max_row, 1).font = bold
        for i in range(4):
            gsum[i] += main[2 + i]
            grand[i] += main[2 + i]
    flush()
    ws.append([])
    ws.append(["GENEL TOPLAM", "", *[float(v) for v in grand]])
    for c in ws[ws.max_row]:
        c.font = bold
    assert grand[2] == grand[3], f"Mizan denk değil: {grand[2]} ≠ {grand[3]}"

    for row in ws.iter_rows(min_row=header_row + 1):
        for c in row[2:6]:
            c.number_format = "#,##0.00"
            c.alignment = Alignment(horizontal="right")
        row[0].number_format = "@"
    ws.column_dimensions["A"].width = 14
    ws.column_dimensions["B"].width = 52
    for col in "CDEF":
        ws.column_dimensions[col].width = 17
    os.makedirs(OUT, exist_ok=True)
    wb.properties.creator = "AlphaAnalytica"
    wb.properties.title = "Örnek mizan (hayali firma)"
    wb.save(os.path.join(OUT, f"ornek-mizan-{YEAR}.xlsx"))


def tr(v: Decimal) -> str:
    s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"-{s}" if v < 0 else s


def font_paths():
    candidates = [
        ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ]
    for regular, bold in candidates:
        if os.path.exists(regular) and os.path.exists(bold):
            return regular, bold
    raise SystemExit("Türkçe karakterli bir TTF yazı tipi bulunamadı (Arial veya DejaVu Sans).")


def write_kvb(f):
    regular, bold = font_paths()
    pdfmetrics.registerFont(TTFont("Body", regular))
    pdfmetrics.registerFont(TTFont("Body-Bold", bold))
    path = os.path.join(OUT, f"ornek-kurumlar-vergisi-beyannamesi-{YEAR}.pdf")
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("Örnek kurumlar vergisi beyannamesi özeti (hayali firma)")
    c.setAuthor("AlphaAnalytica")
    w, h = A4
    ink = colors.HexColor("#18202C")
    muted = colors.HexColor("#56606E")
    line = colors.HexColor("#C9CDD3")
    left, right = 42, w - 42
    y = h - 48

    c.setFillColor(colors.HexColor("#B42318"))
    c.setFont("Body-Bold", 8.5)
    c.drawString(left, y + 16, "ÖRNEK BELGE · HAYALİ FİRMA · RESMİ GİB ÇIKTISI DEĞİLDİR")
    c.setFillColor(ink)
    c.setFont("Body-Bold", 14)
    c.drawString(left, y, "KURUMLAR VERGİSİ BEYANNAMESİ")
    c.setFont("Body", 9)
    c.setFillColor(muted)
    c.drawRightString(right, y, "Özet · AlphaAnalytica demosu")
    y -= 26

    def row(label, value, y, b=False):
        c.setFont("Body-Bold" if b else "Body", 9)
        c.setFillColor(ink)
        c.drawString(left + 6, y, label)
        c.drawRightString(right - 6, y, value)
        c.setStrokeColor(line)
        c.setLineWidth(0.5)
        c.line(left, y - 5, right, y - 5)
        return y - 17

    def section(title, y):
        c.setFillColor(colors.HexColor("#EEF0F3"))
        c.rect(left, y - 5, right - left, 16, stroke=0, fill=1)
        c.setFillColor(ink)
        c.setFont("Body-Bold", 9.5)
        c.drawString(left + 6, y, title)
        return y - 20

    y = section("GENEL BİLGİLER", y)
    y = row("Hesap Dönemi Yılı", str(YEAR), y)
    y = row("Dönem Türü", "Yıllık", y)
    y = row("Vergi Dairesi", TAX_OFFICE, y)
    y = row("Vergi Kimlik Numarası", VKN, y)
    y = row("Ticaret Unvanı", FIRM, y)
    y -= 8
    y = section("MATRAH VE VERGİNİN HESAPLANMASI", y)
    y = row("Ticari Bilanço Kârı", tr(f["commercial_profit"]), y)
    y = row("Kanunen Kabul Edilmeyen Giderler", tr(f["kkeg"]), y)
    y = row("Toplam", tr(f["commercial_profit"] + f["kkeg"]), y)
    y = row("Zarar Olsa Dahi İndirilecek İstisna ve İndirimler", tr(Decimal(0)), y)
    y = row("Mali Kâr", tr(f["tax_base"]), y)
    y = row("Kurumlar Vergisi Matrahı", tr(f["tax_base"]), y, b=True)
    y = row("Hesaplanan Kurumlar Vergisi", tr(f["tax"]), y, b=True)
    y = row("Yıl İçinde Ödenen Geçici Vergiler", tr(PREPAID_TAX), y)
    y = row("Ödenmesi Gereken Kurumlar Vergisi", tr(f["tax"] - PREPAID_TAX), y, b=True)
    y -= 8
    y = section("EKLER · GELİR TABLOSU", y)
    c.setFont("Body-Bold", 8.5)
    c.setFillColor(muted)
    c.drawRightString(right - 130, y, "Önceki Dönem")
    c.drawRightString(right - 6, y, "Cari Dönem")
    y -= 15
    prev = lambda v: D(v * Decimal("0.78"))  # noqa: E731

    def row2(label, cur, y, b=False):
        c.setFont("Body-Bold" if b else "Body", 9)
        c.setFillColor(ink)
        c.drawString(left + 6, y, label)
        c.drawRightString(right - 130, y, tr(prev(cur)))
        c.drawRightString(right - 6, y, tr(cur))
        c.setStrokeColor(line)
        c.line(left, y - 5, right, y - 5)
        return y - 17

    gross = f["net_sales"] - f["cogs"]
    op = gross - f["opex"]
    y = row2("A. BRÜT SATIŞLAR", f["gross_sales"], y)
    y = row2("B. SATIŞ İNDİRİMLERİ (-)", f["returns"], y)
    y = row2("C. NET SATIŞLAR", f["net_sales"], y, b=True)
    y = row2("D. SATIŞLARIN MALİYETİ (-)", f["cogs"], y)
    y = row2("BRÜT SATIŞ KÂRI VEYA ZARARI", gross, y, b=True)
    y = row2("E. FAALİYET GİDERLERİ (-)", f["opex"], y)
    y = row2("FAALİYET KÂRI VEYA ZARARI", op, y, b=True)
    y = row2("F. DİĞER FAALİYETLERDEN OLAĞAN GELİR VE KÂRLAR", f["other_income"], y)
    y = row2("H. FİNANSMAN GİDERLERİ (-)", f["finance"], y)
    y = row2("DÖNEM KÂRI VEYA ZARARI", f["commercial_profit"], y, b=True)
    y = row2("K. DÖNEM KÂRI VERGİ VE DİĞER YASAL YÜKÜMLÜLÜK KARŞILIKLARI (-)", f["tax"], y)
    y = row2("DÖNEM NET KÂRI VEYA ZARARI", f["commercial_profit"] - f["tax"], y, b=True)

    c.setFont("Body", 7.5)
    c.setFillColor(muted)
    c.drawString(left, 36, "Bu belge AlphaAnalytica demosunda dosya yükleme özelliğini denemek için hazırlanmış hayali bir örnektir. Firma, vergi kimlik numarası ve tutarlar gerçek değildir.")
    c.showPage()
    c.save()


if __name__ == "__main__":
    rows, figures = compute()
    write_xlsx(rows)
    write_kvb(figures)
    print("Net satış", tr(figures["net_sales"]), "· Matrah", tr(figures["tax_base"]), "· KV", tr(figures["tax"]))

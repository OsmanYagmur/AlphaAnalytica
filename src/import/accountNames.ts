/**
 * Tekdüzen Hesap Planı ana hesap adları. Yüklenen mizanda hesap adı
 * okunamadığında (ör. PDF'te satıra sığmayıp kaydığında) gösterim için kullanılır.
 */
export const TEKDUZEN_NAMES: Record<string, string> = {
  '100': 'Kasa', '101': 'Alınan Çekler', '102': 'Bankalar', '103': 'Verilen Çekler ve Ödeme Emirleri (−)', '108': 'Diğer Hazır Değerler',
  '110': 'Hisse Senetleri', '111': 'Özel Kesim Tahvil, Senet ve Bonoları', '112': 'Kamu Kesimi Tahvil, Senet ve Bonoları', '118': 'Diğer Menkul Kıymetler', '119': 'Menkul Kıymetler Değer Düşüklüğü Karşılığı (−)',
  '120': 'Alıcılar', '121': 'Alacak Senetleri', '122': 'Alacak Senetleri Reeskontu (−)', '126': 'Verilen Depozito ve Teminatlar', '127': 'Diğer Ticari Alacaklar', '128': 'Şüpheli Ticari Alacaklar', '129': 'Şüpheli Ticari Alacaklar Karşılığı (−)',
  '131': 'Ortaklardan Alacaklar', '132': 'İştiraklerden Alacaklar', '133': 'Bağlı Ortaklıklardan Alacaklar', '135': 'Personelden Alacaklar', '136': 'Diğer Çeşitli Alacaklar', '137': 'Diğer Alacak Senetleri Reeskontu (−)', '138': 'Şüpheli Diğer Alacaklar', '139': 'Şüpheli Diğer Alacaklar Karşılığı (−)',
  '150': 'İlk Madde ve Malzeme', '151': 'Yarı Mamuller', '152': 'Mamuller', '153': 'Ticari Mallar', '157': 'Diğer Stoklar', '158': 'Stok Değer Düşüklüğü Karşılığı (−)', '159': 'Verilen Sipariş Avansları',
  '170': 'Yıllara Yaygın İnşaat ve Onarım Maliyetleri', '178': 'Yıllara Yaygın İnşaat Enflasyon Düzeltme Hesabı', '179': 'Taşeronlara Verilen Avanslar',
  '180': 'Gelecek Aylara Ait Giderler', '181': 'Gelir Tahakkukları',
  '190': 'Devreden KDV', '191': 'İndirilecek KDV', '192': 'Diğer KDV', '193': 'Peşin Ödenen Vergiler ve Fonlar', '195': 'İş Avansları', '196': 'Personel Avansları', '197': 'Sayım ve Tesellüm Noksanları', '198': 'Diğer Çeşitli Dönen Varlıklar', '199': 'Diğer Dönen Varlıklar Karşılığı (−)',
  '220': 'Alıcılar (UV)', '221': 'Alacak Senetleri (UV)', '226': 'Verilen Depozito ve Teminatlar (UV)', '231': 'Ortaklardan Alacaklar (UV)', '236': 'Diğer Çeşitli Alacaklar (UV)',
  '240': 'Bağlı Menkul Kıymetler', '242': 'İştirakler', '245': 'Bağlı Ortaklıklar', '248': 'Diğer Mali Duran Varlıklar',
  '250': 'Arazi ve Arsalar', '251': 'Yeraltı ve Yerüstü Düzenleri', '252': 'Binalar', '253': 'Tesis, Makine ve Cihazlar', '254': 'Taşıtlar', '255': 'Demirbaşlar', '256': 'Diğer Maddi Duran Varlıklar', '257': 'Birikmiş Amortismanlar (−)', '258': 'Yapılmakta Olan Yatırımlar', '259': 'Verilen Avanslar',
  '260': 'Haklar', '261': 'Şerefiye', '262': 'Kuruluş ve Örgütlenme Giderleri', '263': 'Araştırma ve Geliştirme Giderleri', '264': 'Özel Maliyetler', '267': 'Diğer Maddi Olmayan Duran Varlıklar', '268': 'Birikmiş Amortismanlar (−)', '269': 'Verilen Avanslar',
  '271': 'Arama Giderleri', '277': 'Diğer Özel Tükenmeye Tabi Varlıklar', '278': 'Birikmiş Tükenme Payları (−)',
  '280': 'Gelecek Yıllara Ait Giderler', '281': 'Gelir Tahakkukları (UV)', '291': 'Gelecek Yıllarda İndirilecek KDV', '293': 'Gelecek Yıllar İhtiyacı Stoklar', '294': 'Elden Çıkarılacak Stoklar ve Maddi Duran Varlıklar', '295': 'Peşin Ödenen Vergi ve Fonlar (UV)', '297': 'Diğer Çeşitli Duran Varlıklar',
  '300': 'Banka Kredileri', '301': 'Finansal Kiralama İşlemlerinden Borçlar', '302': 'Ertelenmiş Finansal Kiralama Borçlanma Maliyetleri (−)', '303': 'Uzun Vadeli Kredilerin Anapara Taksitleri ve Faizleri', '304': 'Tahvil Anapara Borç, Taksit ve Faizleri', '305': 'Çıkarılmış Bonolar ve Senetler', '306': 'Çıkarılmış Diğer Menkul Kıymetler', '308': 'Menkul Kıymetler İhraç Farkı (−)', '309': 'Diğer Mali Borçlar',
  '320': 'Satıcılar', '321': 'Borç Senetleri', '322': 'Borç Senetleri Reeskontu (−)', '326': 'Alınan Depozito ve Teminatlar', '329': 'Diğer Ticari Borçlar',
  '331': 'Ortaklara Borçlar', '332': 'İştiraklere Borçlar', '333': 'Bağlı Ortaklıklara Borçlar', '335': 'Personele Borçlar', '336': 'Diğer Çeşitli Borçlar', '337': 'Diğer Borç Senetleri Reeskontu (−)',
  '340': 'Alınan Sipariş Avansları', '349': 'Alınan Diğer Avanslar', '350': 'Yıllara Yaygın İnşaat ve Onarım Hakedişleri',
  '360': 'Ödenecek Vergi ve Fonlar', '361': 'Ödenecek Sosyal Güvenlik Kesintileri', '368': 'Vadesi Geçmiş, Ertelenmiş veya Taksitlendirilmiş Vergi ve Diğer Yükümlülükler', '369': 'Ödenecek Diğer Yükümlülükler',
  '370': 'Dönem Kârı Vergi ve Diğer Yasal Yükümlülük Karşılıkları', '371': 'Dönem Kârının Peşin Ödenen Vergi ve Diğer Yükümlülükleri (−)', '372': 'Kıdem Tazminatı Karşılığı', '373': 'Maliyet Giderleri Karşılığı', '379': 'Diğer Borç ve Gider Karşılıkları',
  '380': 'Gelecek Aylara Ait Gelirler', '381': 'Gider Tahakkukları', '391': 'Hesaplanan KDV', '392': 'Diğer KDV', '393': 'Merkez ve Şubeler Cari Hesabı', '397': 'Sayım ve Tesellüm Fazlaları', '399': 'Diğer Çeşitli Yabancı Kaynaklar',
  '400': 'Banka Kredileri (UV)', '401': 'Finansal Kiralama İşlemlerinden Borçlar (UV)', '402': 'Ertelenmiş Finansal Kiralama Borçlanma Maliyetleri (−)', '405': 'Çıkarılmış Tahviller', '407': 'Çıkarılmış Diğer Menkul Kıymetler', '409': 'Diğer Mali Borçlar (UV)',
  '420': 'Satıcılar (UV)', '421': 'Borç Senetleri (UV)', '426': 'Alınan Depozito ve Teminatlar (UV)', '429': 'Diğer Ticari Borçlar (UV)',
  '431': 'Ortaklara Borçlar (UV)', '436': 'Diğer Çeşitli Borçlar (UV)', '440': 'Alınan Sipariş Avansları (UV)', '449': 'Alınan Diğer Avanslar (UV)',
  '472': 'Kıdem Tazminatı Karşılığı (UV)', '479': 'Diğer Borç ve Gider Karşılıkları (UV)', '480': 'Gelecek Yıllara Ait Gelirler', '481': 'Gider Tahakkukları (UV)', '492': 'Gelecek Yıllara Ertelenmiş veya Terkin Edilecek KDV', '499': 'Diğer Çeşitli Uzun Vadeli Yabancı Kaynaklar',
  '500': 'Sermaye', '501': 'Ödenmemiş Sermaye (−)', '502': 'Sermaye Düzeltmesi Olumlu Farkları', '503': 'Sermaye Düzeltmesi Olumsuz Farkları (−)',
  '520': 'Hisse Senedi İhraç Primleri', '521': 'Hisse Senedi İptal Kârları', '522': 'MDV Yeniden Değerleme Artışları', '523': 'İştirakler Yeniden Değerleme Artışları', '529': 'Diğer Sermaye Yedekleri',
  '540': 'Yasal Yedekler', '541': 'Statü Yedekleri', '542': 'Olağanüstü Yedekler', '548': 'Diğer Kâr Yedekleri', '549': 'Özel Fonlar',
  '570': 'Geçmiş Yıllar Kârları', '580': 'Geçmiş Yıllar Zararları (−)', '590': 'Dönem Net Kârı', '591': 'Dönem Net Zararı (−)',
  '600': 'Yurtiçi Satışlar', '601': 'Yurtdışı Satışlar', '602': 'Diğer Gelirler', '610': 'Satıştan İadeler (−)', '611': 'Satış İskontoları (−)', '612': 'Diğer İndirimler (−)',
  '620': 'Satılan Mamuller Maliyeti (−)', '621': 'Satılan Ticari Mallar Maliyeti (−)', '622': 'Satılan Hizmet Maliyeti (−)', '623': 'Diğer Satışların Maliyeti (−)',
  '630': 'Araştırma ve Geliştirme Giderleri (−)', '631': 'Pazarlama, Satış ve Dağıtım Giderleri (−)', '632': 'Genel Yönetim Giderleri (−)',
  '640': 'İştiraklerden Temettü Gelirleri', '641': 'Bağlı Ortaklıklardan Temettü Gelirleri', '642': 'Faiz Gelirleri', '643': 'Komisyon Gelirleri', '644': 'Konusu Kalmayan Karşılıklar', '645': 'Menkul Kıymet Satış Kârları', '646': 'Kambiyo Kârları', '647': 'Reeskont Faiz Gelirleri', '648': 'Enflasyon Düzeltmesi Kârları', '649': 'Diğer Olağan Gelir ve Kârlar',
  '653': 'Komisyon Giderleri (−)', '654': 'Karşılık Giderleri (−)', '655': 'Menkul Kıymet Satış Zararları (−)', '656': 'Kambiyo Zararları (−)', '657': 'Reeskont Faiz Giderleri (−)', '658': 'Enflasyon Düzeltmesi Zararları (−)', '659': 'Diğer Olağan Gider ve Zararlar (−)',
  '660': 'Kısa Vadeli Borçlanma Giderleri (−)', '661': 'Uzun Vadeli Borçlanma Giderleri (−)',
  '671': 'Önceki Dönem Gelir ve Kârları', '679': 'Diğer Olağandışı Gelir ve Kârlar', '680': 'Çalışmayan Kısım Gider ve Zararları (−)', '681': 'Önceki Dönem Gider ve Zararları (−)', '689': 'Diğer Olağandışı Gider ve Zararlar (−)',
  '690': 'Dönem Kârı veya Zararı', '691': 'Dönem Kârı Vergi ve Diğer Yasal Yükümlülük Karşılıkları (−)', '692': 'Dönem Net Kârı veya Zararı', '697': 'Yıllara Yaygın İnşaat Enflasyon Düzeltme Hesabı', '698': 'Enflasyon Düzeltme Hesabı',
  '710': 'Direkt İlk Madde ve Malzeme Giderleri', '720': 'Direkt İşçilik Giderleri', '730': 'Genel Üretim Giderleri', '740': 'Hizmet Üretim Maliyeti', '750': 'Araştırma ve Geliştirme Giderleri', '760': 'Pazarlama Satış ve Dağıtım Giderleri', '770': 'Genel Yönetim Giderleri', '780': 'Finansman Giderleri',
  '790': 'İlk Madde ve Malzeme', '791': 'İşçi Ücret ve Giderleri', '792': 'Memur Ücret ve Giderleri', '793': 'Dışarıdan Sağlanan Fayda ve Hizmetler', '794': 'Çeşitli Giderler', '795': 'Vergi, Resim ve Harçlar', '796': 'Amortisman ve Tükenme Payları', '797': 'Finansman Giderleri', '798': 'Gider Çeşitleri Yansıtma Hesabı',
}

export function standardAccountName(code: string): string | undefined {
  return TEKDUZEN_NAMES[code.slice(0, 3)]
}

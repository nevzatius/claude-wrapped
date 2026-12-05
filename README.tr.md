# Unofficial Claude Wrapped

**Claude ile geçen yılın, hikâye formatında.** Sohbetler, Claude Code oturumları, modeller, tokenlar, seriler, **Claude Kahramanın**, prompt günahlarının roast'u ve arkadaşlarınla karşılaştırma için **Wrapped Party**.

**▶ Dene: https://nevzatius.github.io/claude-wrapped/** · [English README](README.md)

> Gayriresmî topluluk projesi. Anthropic ile bağlantılı değildir, onların onayı ya da desteği yoktur.

## Önce gizlilik
- Her şey **%100 yerel olarak tarayıcında** çalışır. Sunucu yok, analitik yok, yükleme yok. Sayfanın güvenlik politikası `connect-src 'none'`; yani verini hiçbir yere gönderemez.
- Paylaşım kartında ve arkadaş kodunda mesaj metni, dosya yolu ya da sohbet başlığı bulunmaz; yalnızca sayılar yer alır.
- Sıfır dış bağımlılık; saf HTML, CSS ve ES modülleri.

## Nasıl kullanılır
Siteyi açıp bir veya daha fazla veri kaynağı ekle (istersen **Örnek veriyle hemen gör** ile anında deneyebilirsin):

| Kaynak | Nasıl |
|---|---|
| **Claude Code** | *Yolu kopyala & klasörü seç* → `%USERPROFILE%\.claude` (macOS/Linux: `~/.claude`) klasörünü seç ya da sürükleyip bırak. `projects/` ile birlikte eski silinmiş oturumları kurtarmak için `history.jsonl` ve `stats-cache.json` dosyalarını çifte sayım yapmadan okur. |
| **claude.ai** | Ayarlar → Gizlilik → **Verileri dışa aktar**. E-postayla gelen zip dosyasını bırak. |
| **Terminal** | `node scan/scan.mjs` → oluşan `wrapped-code.json` dosyasını bırak. Proje adlarını gizlemek için `--anon` ekle. |

> Tam yıllık özet için hem Claude Code klasörünü hem claude.ai zip dosyasını birlikte yükleyebilirsin. Gelecek yıl tüm yerel oturumları saklamak için `~/.claude/settings.json` içine `"cleanupPeriodDays": 365` ekleyebilirsin.

## Neler var
- Toplamlar, claude.ai / Claude Code payı, model testi ve yarışı
- Kullanılan tokene göre canlı dökülerek oluşan **Token Dağı** animasyonu
- Projeler, saat haritası, seri, ay ay grafik, araçlar ve alt ajanlar
- **Prompt günah defteri:** "hata yapma" duaları, BÜYÜK HARF, "hâlâ çalışmıyor" döngüsü, rüşvet, "ultrathink", kibarlık ve "Kesinlikle haklısın!" sayacı
- **Claude Kahramanın:** Özel SVG rozetli 10 karakter
- Akışkan hikâye geçişleri, sayfalar arası gezen etkileşimli maskot, müzik ve ses efektleri (🔇 ile kapatılır)
- 1080×1920 PNG paylaşım kartı ve tek tıkla özet kopyalama
- **Wrapped Party:** Sunucusuz arkadaş karşılaştırması, ödüller ve sıralama

## Geliştirme
```bash
python -m http.server 5188
npm test
node scan/scan.mjs --year 2026
```
- Yeni dil: `src/i18n.js` içindeki `en` bloğunu kopyala, çevir, `index.html`'e düğme ekle.

MIT lisansı.

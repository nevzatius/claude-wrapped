# Gayriresmî Claude Wrapped

**Claude ile geçen yılın, hikâye formatında.** Sohbetler, Claude Code oturumları, modeller, tokenlar, seriler, **Claude Kahramanın**, prompt günahlarının roast'u ve arkadaşlarınla karşılaştırma için **Wrapped Party**.

**▶ Dene: https://nevzatius.github.io/claude-wrapped/** · [English README](README.md)

> Gayriresmî topluluk projesi. Anthropic ile bağlantılı değildir, onların onayı ya da desteği yoktur.

## Önce gizlilik
- Her şey **tarayıcında** çalışır. Sunucu yok, analitik yok, yükleme yok. Sayfanın güvenlik politikası `connect-src 'none'`; yani verini bir yere gönderemez.
- Paylaşım kartında ve arkadaş kodunda mesaj metni, dosya yolu ya da sohbet başlığı olmaz; yalnızca sayılar.
- Sıfır bağımlılık, sade JavaScript. Kodu okuyabilirsin.

## Nasıl kullanılır
| Kaynak | Nasıl |
|---|---|
| **Claude Code** | *Klasörü seç* → `%USERPROFILE%\.claude\projects` (macOS/Linux: `~/.claude/projects`). Tarayıcı "yükle" der ama dosyalar cihazından çıkmaz. |
| **claude.ai** | Ayarlar → Gizlilik → **Verileri dışa aktar**. E-postayla gelen zip'i bırak. |
| **Terminal** | `node scan/scan.mjs` → oluşan `wrapped-code.json`'u bırak. Proje adlarını gizlemek için `--anon`. |

> ⚠️ Claude Code yerel oturumları varsayılan olarak ~30 gün sonra siler. Gelecek yıl tam yılı görmek için `~/.claude/settings.json` içine `"cleanupPeriodDays": 365` ekle.

## Neler var
- Toplamlar, claude.ai / Claude Code payı, model testi ve yarışı, token dağı, projeler, saat haritası, seri, ay ay grafik, araçlar
- **Prompt günah defteri:** "hata yapma" duaları, BÜYÜK HARF, "hâlâ çalışmıyor" döngüsü, rüşvet, "ultrathink", kibarlık, "Kesinlikle haklısın!" sayacı
- **Claude Kahramanın:** Gece Mimarı, Terminal Büyücüsü, Sonsuz Sohbetçi, Kıvılcım Avcısı, Maraton Koşucusu, Orkestra Şefi, Model Koleksiyoncusu, Tutumlu Bilge, Kâşif, Hafta Sonu Savaşçısı
- 1080×1920 paylaşım kartı (PNG)
- **Wrapped Party:** davet linkini paylaş, 9 arkadaşına kadar kod ekle; ödüller ve sıralama
- Arka plan müziği ve ses efektleri (🔊 ile kapatılır)

## Ses
Müzik ve efektler yapay zekâ ile (ElevenLabs) üretildi; prompt ve modeller [assets/audio/CREDITS.md](assets/audio/CREDITS.md) içinde.

## Geliştirme
```bash
python -m http.server 5188
node --test test/*.test.js
node scan/scan.mjs --year 2026
```
Yeni dil: `src/i18n.js` içindeki `en` bloğunu kopyala, çevir, `index.html`'e düğme ekle.

MIT lisansı.

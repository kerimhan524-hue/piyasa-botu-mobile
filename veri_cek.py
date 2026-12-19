#!/usr/bin/env python3
"""Piyasa Ajanım: veri toplayıcı. GitHub Actions üzerinde 15 dakikada bir çalışır.
Yahoo Finance fiyatlarını ve Google News başlıklarını çekip tek bir veri.json dosyasına yazar.
Telefondaki uygulama bu dosyayı okur (aracı servise gerek kalmaz). Yalnızca standart kütüphane kullanır."""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

# Uygulamadaki (app.js GROUPS) sembollerle aynı olmalı
SYMBOLS = [
    "XU100.IS", "THYAO.IS", "GARAN.IS", "AKBNK.IS", "ASELS.IS", "EREGL.IS",
    "USDTRY=X", "EURTRY=X", "GC=F", "BZ=F", "DX-Y.NYB",
    "BTC-USD", "ETH-USD", "SOL-USD",
    "^GSPC", "^IXIC", "^VIX", "^TNX", "NVDA", "AAPL",
]
# [arama sorgusu, dil]
NEWS = [
    ("borsa istanbul OR dolar TL OR TCMB faiz kararı", "tr"),
    ("Türkiye ekonomi enflasyon", "tr"),
    ("Fed interest rate OR inflation OR stock market", "en"),
    ("bitcoin OR crypto market", "en"),
    ("oil prices OR gold prices OR geopolitics markets", "en"),
]
MIN_QUOTES = 5  # bundan azı alınırsa eski veriyi bozmamak için hata ver


def http_get(url, tries=3, timeout=20):
    last = ""
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = f"{type(e).__name__}: {e}"
            time.sleep(1.5 * (i + 1))
    print(f"   alınamadı ({last})", flush=True)
    return None


BARS = 260  # yaklaşık 1 yıllık günlük mum


def _r(arr, nd):
    return [None if v is None else round(v, nd) for v in arr]


def trim(raw):
    """Uygulamanın ve FININTCORE'un ihtiyaç duyduğu alanları (zaman, açılış, yüksek, düşük, kapanış, hacim) bırakıp dosyayı küçültür.
    Eski uygulama sürümleriyle uyum için kapanışlar yine indicators.quote[0].close altında durur."""
    res = raw["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    closes = q["close"][-BARS:]
    n = len(closes)

    def tail(key, nd):
        a = (q.get(key) or [])[-n:]
        if len(a) != n:  # alan yok ya da uzunluk tutmuyor → hizayı bozmamak için boş geç
            return [None] * n
        return _r(a, nd)

    ts = (res.get("timestamp") or [])[-n:]
    if len(ts) != n:
        ts = []
    meta = res.get("meta") or {}
    return {"chart": {"result": [{
        "meta": {"regularMarketPrice": meta.get("regularMarketPrice"), "chartPreviousClose": meta.get("chartPreviousClose")},
        "timestamp": ts,
        "indicators": {"quote": [{
            "open": tail("open", 4), "high": tail("high", 4), "low": tail("low", 4),
            "close": _r(closes, 4), "volume": [None if v is None else int(v) for v in tail("volume", 0)],
        }]},
    }]}}


def quote(sym):
    for host in ("query1", "query2"):
        url = f"https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?interval=1d&range=1y"
        t = http_get(url)
        if not t:
            continue
        try:
            return trim(json.loads(t))
        except Exception as e:  # noqa: BLE001
            print(f"   {host}: bozuk yanıt ({type(e).__name__})", flush=True)
    return None


def feed(q, lang):
    loc = {"hl": "tr", "gl": "TR", "ceid": "TR:tr"} if lang == "tr" else {"hl": "en-US", "gl": "US", "ceid": "US:en"}
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:2d", **loc})
    t = http_get(url)
    return t if t and "<item>" in t else ""


def main(out_path):
    quotes, ok = {}, 0
    for s in SYMBOLS:
        q = quote(s)
        quotes[s] = q
        ok += 1 if q else 0
        print(("OK   " if q else "HATA ") + s, flush=True)
        time.sleep(0.4)
    feeds = []
    for q, lang in NEWS:
        t = feed(q, lang)
        feeds.append(t)
        print(("OK   " if t else "HATA ") + "haber: " + q[:40], flush=True)
        time.sleep(0.4)
    print(f"Fiyat: {ok}/{len(SYMBOLS)}, haber akışı: {sum(1 for f in feeds if f)}/{len(NEWS)}", flush=True)
    if ok < MIN_QUOTES:
        print("Çok az fiyat alınabildi; eski veri korunuyor (dosya yazılmadı).", flush=True)
        return 1
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"at": int(time.time() * 1000), "quotes": quotes, "feeds": feeds}, f, ensure_ascii=False, separators=(",", ":"))
    print("Yazıldı:", out_path, os.path.getsize(out_path), "bayt", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "veri_cikti/veri.json"))

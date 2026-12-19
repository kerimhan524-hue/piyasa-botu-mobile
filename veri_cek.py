#!/usr/bin/env python3
"""Piyasa Ajanım: veri toplayıcı. GitHub Actions üzerinde 15 dakikada bir çalışır.
Yahoo Finance fiyatlarını ve Google News başlıklarını çekip tek bir veri.json dosyasına yazar.
Telefondaki uygulama bu dosyayı okur (aracı servise gerek kalmaz). Yalnızca standart kütüphane kullanır."""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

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


def feed(q, lang, when="2d"):
    loc = {"hl": "tr", "gl": "TR", "ceid": "TR:tr"} if lang == "tr" else {"hl": "en-US", "gl": "US", "ceid": "US:en"}
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:" + when, **loc})
    t = http_get(url)
    return t if t and "<item>" in t else ""


def relevant(title, words):
    """Başlık, varlığın adını/kodunu içeriyor mu? (genel piyasa haberlerinin yanlış varlığa düşmesini engeller)"""
    if not words:
        return True
    for w in words:
        pat = r"(?<!\w)" + re.escape(w) + (r"" if len(w) >= 5 else r"(?!\w)")
        if re.search(pat, title, re.I | re.U):
            return True
    return False


def asset_news(q, lang, words=None):
    """Bir varlık için son haber başlıkları (en fazla 6). Alınamazsa None, haber yoksa []."""
    t = feed(q, lang, "14d")
    if not t:
        return None
    items, seen = [], set()
    try:
        root = ET.fromstring(t)
        for it in root.iter("item"):
            title = (it.findtext("title") or "").strip()
            src = (it.findtext("source") or "").strip()
            if src and title.endswith(" - " + src):
                title = title[: -len(src) - 3].strip()
            link = (it.findtext("link") or "").strip()
            key = title.lower()[:80]
            if not title or not link.startswith("http") or key in seen or not relevant(title, words):
                continue
            seen.add(key)
            try:
                ts = int(parsedate_to_datetime(it.findtext("pubDate")).timestamp() * 1000)
            except Exception:  # noqa: BLE001
                ts = 0
            items.append({"title": title[:170], "link": link, "source": src[:40], "t": ts})
            if len(items) >= 6:
                break
    except Exception as e:  # noqa: BLE001
        print(f"   haber ayrıştırılamadı ({type(e).__name__})", flush=True)
        return None
    return items


def load_evren():
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, "evren.json"), encoding="utf-8") as f:
        return json.load(f)


def discover(out_dir, prev_path=None):
    """Keşfet sekmesi: orta ölçekli şirketler ve FOREX fiyatları + tüm varlıklar için haber başlıkları -> kesfet.json.
    Bir sembol/haber alınamazsa önceki dosyadaki değeri korur (dal her seferinde sıfırlandığı için)."""
    try:
        evren = load_evren()
    except Exception as e:  # noqa: BLE001
        print("evren.json okunamadı:", e, flush=True)
        return
    prev = {}
    if prev_path and os.path.exists(prev_path):
        try:
            with open(prev_path, encoding="utf-8") as f:
                prev = json.load(f)
        except Exception:  # noqa: BLE001
            prev = {}
    pq, pn = prev.get("quotes") or {}, prev.get("news") or {}
    quotes, news, okq, okn = {}, {}, 0, 0
    qlist = [(it["symbol"], it.get("q"), it.get("lang", "tr"), it.get("m")) for g in evren["groups"] for it in g["items"]]
    qlist += [(sym, v.get("q"), v.get("lang", "tr"), v.get("m")) for sym, v in evren.get("main", {}).items()]
    for g in evren["groups"]:
        for it in g["items"]:
            q = quote(it["symbol"])
            if q and len(q["chart"]["result"][0]["indicators"]["quote"][0]["close"]) < 20:
                print("   çok az mum, atlandı:", it["symbol"], flush=True)
                q = None
            okq += 1 if q else 0
            quotes[it["symbol"]] = q or pq.get(it["symbol"])
            print(("OK   " if q else "HATA ") + it["symbol"], flush=True)
            time.sleep(0.4)
    for sym, qy, lang, words in qlist:
        if not qy:
            continue
        items = asset_news(qy, lang, words)
        okn += 1 if items is not None else 0
        news[sym] = items if items is not None else pn.get(sym, [])
        time.sleep(0.4)
    print(f"Keşfet fiyat: {okq}/{len(quotes)}, haber: {okn}/{len(news)}", flush=True)
    if not any(quotes.values()):
        print("Keşfet: hiç veri yok, kesfet.json yazılmadı.", flush=True)
        return
    path = os.path.join(out_dir, "kesfet.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"at": int(time.time() * 1000), "quotes": quotes, "news": news}, f, ensure_ascii=False, separators=(",", ":"))
    print("Yazıldı:", path, os.path.getsize(path), "bayt", flush=True)


def main(out_path, prev_path=None):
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
    try:
        discover(os.path.dirname(os.path.abspath(out_path)), prev_path)
    except Exception as e:  # noqa: BLE001  (keşfet verisi ana veriyi asla bozmasın)
        print("Keşfet adımı atlandı:", type(e).__name__, e, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "veri_cikti/veri.json", sys.argv[2] if len(sys.argv) > 2 else None))

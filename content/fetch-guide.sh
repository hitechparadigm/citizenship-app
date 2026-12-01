#!/bin/sh
# Downloads the official study guide (2021 edition, EN and FR) from publications.gc.ca into content/reference/ and
# extracts one text file per page. The files are git-ignored (Crown copyright: for checking our content, not for
# redistribution). Needs: curl, python3. Verifies the PDFs against content/guide.sha256.
# Usage: sh content/fetch-guide.sh
set -e
cd "$(dirname "$0")"
mkdir -p reference/text-en reference/text-fr; cd reference
ua='Mozilla/5.0 (Macintosh) Safari/605.1.15'
get() { # lang-code file
  url=https://publications.gc.ca/collections/collection_2021/ircc/Ci1-11-2021-$1.pdf
  [ -s "$2" ] && return 0
  # The site shows an "archived on the web" notice first; a cookie jar lets the second request through.
  curl -sL -m 60 -A "$ua" -c jar.txt -b jar.txt -o /dev/null "$url"
  curl -sL -m 180 -A "$ua" -c jar.txt -b jar.txt -e "$url" -o "$2" "$url"
}
get eng discover-canada-2021-en.pdf; get fra decouvrir-le-canada-2021-fr.pdf; rm -f jar.txt
(cd ../ && cd reference && shasum -a 256 -c ../guide.sha256)
python3 - <<'PY'
import subprocess, sys, os
try:
    from pypdf import PdfReader
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "--user", "pypdf"]); from pypdf import PdfReader
for src, out in (("discover-canada-2021-en.pdf", "text-en"), ("decouvrir-le-canada-2021-fr.pdf", "text-fr")):
    for i, page in enumerate(PdfReader(src).pages):
        t = (page.extract_text() or "").strip()
        k = t.find(t[:150], 100) if len(t) > 400 else -1   # each page's text is repeated twice in these PDFs
        open(f"{out}/p{i+1:02d}.txt", "w").write(t[:k] if k > 0 else t)
print("guide ready: content/reference/text-en, text-fr")
PY

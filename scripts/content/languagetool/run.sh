#!/bin/sh
# Kiểm tra ngữ pháp tiếng Anh của bài học bằng LanguageTool. Cần Java 17+ và Maven.
#   sh scripts/content/languagetool/run.sh 11-50
#   sh scripts/content/languagetool/run.sh vocab-5000 1-10
set -e
here=$(dirname "$0")
cache=node_modules/.cache/languagetool
if [ ! -d "$cache/lib" ]; then
  mvn -q -f "$here/pom.xml" dependency:copy-dependencies -DoutputDirectory="$PWD/$cache/lib"
fi
javac -encoding UTF-8 -cp "$cache/lib/*" -d "$cache" "$here/Check.java"
npx tsx scripts/content/qc.ts --english "$@" | java -cp "$cache/lib/*:$cache" Check

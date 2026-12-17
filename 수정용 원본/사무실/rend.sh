cd "$(dirname "$0")"; D="$(cygpath -m "$PWD")"
python -I server.py "$D" & SRV=$!; sleep 1
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; [ -f "$E" ] || E="/c/Program Files/Microsoft/Edge/Application/msedge.exe"
for job in "$@"; do pg=${job%=*}; out=${job#*=}; rm -f "out/$out.png" out/err.png
 pr="prof$RANDOM"; "$E" --headless=new --no-first-run --user-data-dir="$D/$pr" "http://127.0.0.1:3211/$pg" >edge.log 2>&1 &
 for i in $(seq 400); do [ -f "out/$out.png" ] || [ -f out/err.png ] && break; sleep 1; done; sleep 1; echo "$job $i"; [ -f out/err.png ] && head -c 900 out/err.png
 powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | ? { \$_.CommandLine -like '*char/$pr*' } | % { Stop-Process -Id \$_.ProcessId -Force -EA SilentlyContinue }"
done; kill $SRV

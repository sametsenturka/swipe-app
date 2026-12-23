#!/bin/bash
# Build swipe-services.html: shell.html + JS modules in order.
cd "$(dirname "$0")"
cat ../web/js/orders.js core.js orders.js food.js express.js market.js water.js flowers.js ride.js account.js boot.js > /tmp/svc-all.js 2>/dev/null
node --check /tmp/svc-all.js || exit 1
python3 - <<'PY'
s=open('shell.html').read().replace('</style>', open('services.css').read() + '</style>', 1); j=open('/tmp/svc-all.js').read()
open('../../swipe-services.html','w').write(s.replace('/*__JS__*/', '{\n'+j+'\n}'))
PY
echo built $(wc -c < ../../swipe-services.html)

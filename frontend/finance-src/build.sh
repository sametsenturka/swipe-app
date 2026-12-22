#!/bin/bash
# Build swipe-finance-flow.html: services shell + kit (helpers, UI, router from services core.js) + bank.js
cd "$(dirname "$0")"
C=../services-src/core.js
{ sed -n 1,39p $C; sed -n 1,35p bank.js | sed 's/ const addrBtn = () => .*kit compatibility//'
  sed -n 137,199p $C | sed "s/^const TABS = .*/const TABS = [['home', 'Home', I.home], ['payments', 'Payments', I.send], ['cards', 'Cards', I.card], ['insights', 'Spending', I.pie]];/"
  echo "const SHEETS = {}, RADIO = {}; on('sheet', k => SHEETS[k] && SHEETS[k]()); on('r', (g, t) => { if (!t.disabled && RADIO[g]) RADIO[g](t.dataset.v, t); });"
  sed -n '36,$p' bank.js; } > /tmp/fin-all.js
node --check /tmp/fin-all.js || exit 1
python3 - <<'PY'
s=open('../services-src/shell.html').read(); j=open('/tmp/fin-all.js').read()
import re
s=re.sub(r'<title>[^<]*</title>','<title>SwipeFinance</title>',s)
open('../../swipe-finance.html','w').write(s.replace('/*__JS__*/', '{\n'+j+'\n}'))
PY
echo built $(wc -c < ../../swipe-finance.html)

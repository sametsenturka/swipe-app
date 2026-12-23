#!/bin/bash
# Build the web client into the Spring Boot static folder.
#   frontend/<app>-src  ->  backend/src/main/resources/static/<app>/{index.html,app.js}
# Each page loads /js/api.js, API.init(app), then the app; the app ends with API.attach(getState, rerender).
set -e
cd "$(dirname "$0")"
OUT=../backend/src/main/resources/static
ATTACH='API.attach(() => S, () => rerender());'
mkdir -p $OUT/js $OUT/services $OUT/finance $OUT/invest $OUT/crypto $OUT/account
cp web/js/api.js web/js/orders.js $OUT/js/
mkdir -p $OUT/img && cp -r web/img/. $OUT/img/

page() { # page <shell.html> <title> <state key> <out dir> [icon name, folder of the script when not its own]
  python3 -I - "$1" "$2" "$3" "${4//\//}" "${5:-}" "${6:-${4//\//}}" <<'PY'
import sys, re
shell, title, app, out, icon, js = sys.argv[1:]
read = lambda p: open(p, encoding='utf-8').read()
s = read(shell)
s = re.sub(r'<title>[^<]*</title>', '<title>' + title + '</title>', s)
s = s.replace('<script>\n/*__JS__*/</script>', '<script src="/js/api.js"></script>\n<script>API.init(' + repr(app) + ')</script>\n<script src="/' + js + '/app.js"></script>')
assert 'API.init' in s, shell
if app == 'svc': s = s.replace('<script src="/js/api.js"></script>', '<script src="/js/api.js"></script>\n<script src="/js/orders.js"></script>')
if app in ('svc', 'account'): s = s.replace('</style>', read('services-src/services.css') + '</style>', 1) # not in shell.html, which SwipeFinance uses too
if icon: # the app's look, its icon and the launch screen
    s = s.replace('<html lang="en">', '<html lang="en" data-app="' + icon + '">')
    s = s.replace('</title>', '</title>\n<link rel="icon" href="/img/apps/' + icon + '.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/img/apps/' + icon + '.png">\n<meta name="apple-mobile-web-app-title" content="' + title + '">')
    s = s.replace('</style>', read('app-look.css') + '</style>', 1)
    splash = read('splash.html').replace('__ICON__', read('web/img/apps/' + icon + '.svg').strip()).replace('__NAME__', title)
    s = s.replace('<body>\n', '<body>\n' + splash, 1)
    assert 'id="splash"' in s, shell
open('../backend/src/main/resources/static/' + out + '/index.html', 'w', encoding='utf-8', newline='\n').write(s)
PY
}

# services: modules in order, one block scope
( echo '{'; cat services-src/{core,orders,food,express,market,water,flowers,ride,account,boot}.js; echo "$ATTACH"; echo '}' ) > $OUT/services/app.js
page services-src/shell.html 'swipe services' svc /services/ services

# finance: kit (helpers, UI, router from services core.js) + bank.js, as in finance-src/build.sh
C=services-src/core.js
{ echo '{'; sed -n 1,39p $C; sed -n 1,35p finance-src/bank.js | sed 's/ const addrBtn = () => .*kit compatibility//'
  sed -n 96,158p $C | sed "s/^const TABS = .*/const TABS = [['home', 'Home', I.home], ['payments', 'Payments', I.send], ['cards', 'Cards', I.card], ['insights', 'Spending', I.pie]];/"
  echo "const SHEETS = {}, RADIO = {}; on('sheet', k => SHEETS[k] && SHEETS[k]()); on('r', (g, t) => { if (!t.disabled && RADIO[g]) RADIO[g](t.dataset.v, t); });"
  sed -n '36,$p' finance-src/bank.js; echo "$ATTACH"; echo '}'; } > $OUT/finance/app.js
page services-src/shell.html 'SwipeFinance' fin /finance/ finance

# invest: inv.js is already one block
python3 -I -c "import sys; s=open(sys.argv[1], encoding='utf-8').read().rstrip(); assert s.endswith('}'); open(sys.argv[2],'w',encoding='utf-8',newline='\n').write(s[:-1] + sys.argv[3] + '\\n}\\n')" invest-src/inv.js $OUT/invest/app.js "$ATTACH"
page invest-src/inv-shell.html 'SwipeInvest' inv /invest/ invest
# crypto: an app of its own at /crypto/ on the same script and saved state
page invest-src/inv-shell.html 'SwipeCrypto' inv /crypto/ crypto invest

# account: sign in / create account, on the services shell
( echo '{'; cat account-src/account.js; echo '}' ) > $OUT/account/app.js
page services-src/shell.html 'swipe account' account /account/

# seller, courier and admin panels: the services shell without api.js, so they stay out of the customer's session
mkdir -p $OUT/seller $OUT/courier $OUT/admin
for p in seller courier admin; do
  ( echo '{'; cat panel-src/panel.js panel-src/$p.js; echo '}' ) > $OUT/$p/app.js
  python3 -I - $p "$OUT/$p/index.html" <<'PY'
import sys, re
name, out = sys.argv[1:]
read = lambda p: open(p, encoding='utf-8').read()
s = re.sub(r'<title>[^<]*</title>', '<title>swipe ' + name + '</title>', read('services-src/shell.html'))
s = s.replace('</style>', read('panel-src/panel.css') + '</style>', 1)
s = s.replace('<script>\n/*__JS__*/</script>', '<script src="/js/orders.js"></script>\n<script src="/' + name + '/app.js"></script>')
assert '/app.js' in s and 'panels ─' in s
open(out, 'w', encoding='utf-8', newline='\n').write(s)
PY
done

# super app home
cp swipe-home.html $OUT/index.html

for f in services finance invest account seller courier admin; do node --check $OUT/$f/app.js; done
node --check $OUT/js/api.js && node --check $OUT/js/orders.js
echo "built into $OUT"

"""Percorre o app num emulador já ligado e em modo avião: importar, print, sessão com aviso, backup, voltar e reabrir."""
import os, re, subprocess, sys, time, xml.etree.ElementTree as X
os.chdir(os.path.dirname(os.path.abspath(__file__)))
falhas, PK = [], 'io.github.hiagomoreno28.estudos'
def adb(*a, bin=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=60)
    return r.stdout if bin else (r.stdout + r.stderr).decode(errors='replace')
def tela():
    adb('shell', 'rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml'); t = adb('shell', 'cat', '/sdcard/u.xml')
    try: return [(n.get('text') or n.get('content-desc') or '', n.get('bounds')) for n in X.fromstring(t[t.index('<?xml'):]).iter('node')]
    except (ValueError, X.ParseError): return []
def foto(n): open(f'saida/{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p', bin=True))
def acha(txt, espera=20):
    """Texto na tela; com ^ na frente, tem de começar por ele; com =, tem de ser ele."""
    fim = time.time() + espera
    while True:
        t = tela()
        for s, b in t:
            if (s.startswith(txt[1:]) if txt[0] == '^' else s == txt[1:] if txt[0] == '=' else txt in s): return b
        if time.time() > fim:
            foto('falha-' + re.sub(r'\W', '', txt)); falhas.append(txt); print(f'NÃO ACHEI "{txt}" em {[s for s, _ in t if s]}', flush=True); return None
        time.sleep(.5)
def precisa(txt, espera=20):
    if not acha(txt, espera): print('\n'.join(l for l in adb('logcat', '-d').splitlines() if re.search(r' estudos|UriGrants|chromium|SecurityException|FATAL|mlkit|at io.github', l))[-5000:]); sys.exit(f'falhas: {falhas}')
def toca(txt):
    b = acha(txt)
    if b:
        x0, y0, x1, y1 = map(int, re.findall(r'-?\d+', b)); adb('shell', 'input', 'tap', str((x0 + x1) // 2), str((y0 + y1) // 2)); time.sleep(1)
def confere(nome, ok): print(nome, 'ok' if ok else 'FALHOU', flush=True); falhas.extend([] if ok else [nome])
def volta(): adb('shell', 'input', 'keyevent', '4'); time.sleep(1)
def abre(*a): return adb('shell', 'am', 'start', '-W', '-n', f'{PK}/.Principal', *a)
def midia(arquivo, tipo, colecao):
    """Põe o arquivo no aparelho e devolve o endereço dele, como outro app compartilharia."""
    adb('push', arquivo, '/sdcard/Download/'); n = os.path.basename(arquivo)
    adb('shell', f'content call --uri content://media --method scan_file --arg /sdcard/Download/{n}'); time.sleep(2)
    q = adb('shell', f"content query --uri content://media/external/{colecao} --projection _id --where \"_display_name='{n}'\""); print(q.strip())
    return f"content://media/external/{colecao}/{re.search(r'_id=(\d+)', q)[1]}"
def manda(uri, tipo): print(abre('-a', 'android.intent.action.SEND', '-d', uri, '-t', tipo, '--eu', 'android.intent.extra.STREAM', uri, '--grant-read-uri-permission').strip())

adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable'); adb('shell', 'settings put global auto_time 0; settings put system screen_off_timeout 1800000')
print(adb('install', '-r', 'saida/teste.apk')); assert PK in adb('shell', 'pm', 'list', 'packages')
perm = adb('shell', 'dumpsys', 'package', PK); confere('sem permissão de internet', 'android.permission.INTERNET' not in perm)

abre(); acha('Começar vazio'); foto('01-boas-vindas')
manda(midia('saida/exemplo.json', 'application/json', 'file'), 'application/json'); precisa('Atos, aula 2 de 3'); foto('02-inicio')

manda(midia('print.png', 'image/png', 'images/media'), 'image/png'); precisa('Confira o que o hub leu', 40); time.sleep(1); foto('03-print')
vistos = [s for s, _ in tela()]; confere('print lido: 20 questões, 14 acertos, 32 minutos', all(n in vistos for n in ('20', '14', '32')))
if '20' not in vistos: print(vistos)
toca('Salvar no registro'); acha('Esta semana')

toca('^Começar'); acha('Nesta sessão'); foto('04-sessao')
toca('^Começar'); time.sleep(1.5); foto('05-permissao'); toca('=Allow'); time.sleep(1)
w, h = map(int, re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size'))[-1]); w, h = max(w, h), min(w, h)
for y in (.4, .5, .6): adb('shell', f'input stylus swipe {int(w * .6)} {int(h * y)} {int(w * .8)} {int(h * y)} 500'); time.sleep(.6)
foto('06-caneta'); folha = [s for s, _ in tela() if s.startswith('Folha para')]; print(folha, w, h); confere('caneta escreve', '3 traços' in str(folha))
confere('avisos marcados', adb('shell', 'dumpsys', 'alarm').count(f'{PK}/.Aviso') > 0)
adb('shell', 'input', 'keyevent', '3'); time.sleep(2); adb('root'); time.sleep(3); adb('wait-for-device')  # só para fechar o app à força e mudar o relógio: como root, o Android não deixa um app passar arquivo a outro
adb('shell', f'kill $(pidof {PK})'); time.sleep(1); confere('app fechado', not adb('shell', 'pidof', PK).strip())
agora = int(re.search(r'\d+', adb('shell', 'date', '+%s'))[0]); adb('shell', f'date @{agora + 25 * 60}'); 
for _ in range(20):
    time.sleep(1.5); avisos = adb('shell', 'dumpsys', 'notification', '--noredact')
    if 'Hora da pausa' in avisos: break
else: print(adb('shell', f'dumpsys package {PK} | grep POST_NOTIF; date; dumpsys alarm | grep -B2 -A6 "Alarm{{.*{PK}"; logcat -d | grep -iE "NotificationService|BroadcastQueue|{PK}" | tail -25')[-5000:])
confere('aviso do fim do foco com o app fechado', 'Hora da pausa' in avisos); foto('07-aviso')
abre(); time.sleep(2); foto('08-pausa'); toca('Sessão aberta'); acha('Pausa'); foto('09-sessao-na-pausa')
toca('^Terminar'); acha('Números da sessão'); foto('10-registrar'); toca('^Salvar'); acha('Esta semana')
confere('avisos cancelados', len(re.findall(r'(?:RTC_WAKEUP|RTC) #\d+: Alarm\{[^}]*' + re.escape(PK), adb('shell', 'dumpsys', 'alarm'))) == 0)

toca('^Hoje,'); acha('O que você fez'); time.sleep(1); foto('10b-dia'); toca('=Semana'); acha('por dia de estudo'); time.sleep(1); foto('10c-semana'); toca('=Mês'); acha('Semana a semana'); time.sleep(1); foto('10d-mes')
toca('^Revisões'); acha('Atos, aula 1'); acha('Atos, aula 2'); time.sleep(1); foto('10e-revisoes')
toca('^Ciclo'); acha('Sessões por volta'); foto('11-ciclo'); toca('^Números'); acha('Pontos a ganhar'); foto('12-numeros')
# a mesma tela na largura de um celular
adb('shell', 'wm size 1080x2340; wm density 456'); time.sleep(4); foto('12b-celular-numeros'); toca('=Semana'); acha('por dia de estudo'); time.sleep(1); foto('12c-celular-semana'); toca('=Mês'); time.sleep(2); foto('12d-celular-mes'); toca('^Revisões'); toca('^Atos, aula 2'); acha('Revisar agora'); time.sleep(1); foto('12f-celular-revisao'); toca('=Fechar'); toca('^Início'); acha('Faltam hoje'); time.sleep(1); foto('12e-celular-inicio')
adb('shell', 'wm size reset; wm density reset'); time.sleep(4); precisa('^Ajustes')
toca('^Ajustes'); toca('Salvar arquivo no tablet'); time.sleep(2); foto('13-salvar'); toca('SAVE'); time.sleep(2)
arq = adb('shell', 'cat /sdcard/Download/estudos-*.json /sdcard/Documents/estudos-*.json 2>/dev/null'); confere('backup salvo com 3 registros e a folha', arq.count('"min"') >= 3 and '"folhas":{"' in arq); print(arq[-200:])
toca('Enviar para o Drive'); time.sleep(3); foto('14-compartilhar'); volta()
adb('shell', 'am', 'force-stop', PK); abre(); acha('Volta 1 do ciclo 1 / 14'); acha('Hoje, 57 min'); foto('15-reaberto')
adb('shell', 'cmd', 'uimode', 'night', 'yes'); time.sleep(3); foto('16-escuro')
toca('^Legislação Complementar Lei'); toca('Abrir PDF'); time.sleep(2); foto('17-escolher-pdf'); confere('seletor de PDF', 'documentsui' in adb('shell', 'dumpsys activity activities | grep -i topResumedActivity')); volta()
toca('^Ciclo'); volta(); acha('Esta semana'); volta(); time.sleep(1); confere('voltar sai do app', PK not in adb('shell', 'dumpsys activity activities | grep -i topResumedActivity'))
# só do app: o uiautomator às vezes cai sozinho ao fechar
log = adb('logcat', '-d'); erros = [l for l in log.splitlines() if 'CONSOLE' in l and 'Uncaught' in l or PK in l and re.search(r'AndroidRuntime|DEBUG +:|ANR in', l)]
print('\n'.join(erros[:10])); confere('sem erros no registro do Android', not erros)
if falhas: sys.exit(f'falhas: {falhas}')
print('app Android ok')

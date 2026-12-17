"""Validate main routes in a fresh emulator, using accessibility labels."""
from pathlib import Path
from subprocess import check_output
from time import sleep
from xml.etree import ElementTree
import re

app = 'com.vellumpdf.app'
Path('screens').mkdir(exist_ok=True)

def adb(*args):
    return check_output(['adb', *args], timeout=60)

def verify(screen, label):
    for _ in range(12):
        sleep(3)
        adb('shell','uiautomator','dump','/sdcard/current.xml')
        root = ElementTree.fromstring(adb('exec-out','cat','/sdcard/current.xml'))
        labels = {}
        for node in root.iter('node'):
            for key in ('text','content-desc'):
                if value := node.get(key):
                    labels[value.lower()] = node.get('bounds')
        if "pixel launcher isn't responding" in labels and "wait" in labels:
            x,y,r,b = map(int,re.findall(r'\d+',labels['wait']))
            adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
            continue
        Path(f'screens/{screen}.png').write_bytes(adb('exec-out','screencap','-p'))
        if 'khatm pdf' in labels and 'gmail' in labels and screen == 'home' and _ == 0:
            start()
            continue
        if 'skip' in labels:
            if _ % 2:
                adb('shell','input','keyevent','4')
                continue
            x,y,r,b = map(int,re.findall(r'\d+',labels['skip']))
            adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
            continue
        if any(label in text for text in labels):
            print('Verified', screen)
            return labels
    raise RuntimeError(f'{screen}: {list(labels)[:12]}')

def start():
    output=adb('shell','am','start','-W','-a','android.intent.action.MAIN','-c','android.intent.category.LAUNCHER','-n',app+'/.MainActivity')
    print('::notice::'+output.decode().replace('\n',' '))
start()
sleep(12)
labels = verify('home','quick edit')
def tap(title):
    matches=[bounds for name,bounds in labels.items() if name == title or name.startswith(title+',')]
    if not matches:
        raise RuntimeError(f'Missing {title}: {list(labels)[-16:]}')
    x,y,r,b = map(int,re.findall(r'\d+',matches[-1]))
    adb('shell','input','tap',str((x+r)//2),str((y+b)//2))

tap('scan document')
labels=verify('scan','start scanner')
tap('navigate up')
labels=verify('home','quick edit')
for route, text in [('insert','draw'),('folder','your folder is empty'),('vault','view pro plans'),('settings','edit history')]:
    tap('edit' if route=='insert' else route)
    labels=verify(route,text)

intent=adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','khatmpdf:///scan','-n',app+'/.MainActivity')
print('::notice::'+intent.decode().replace('\n',' '))
verify('shortcut','start scanner')
adb('shell','am','force-stop',app)
adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','khatmpdf:///scan','-n',app+'/.MainActivity')
verify('cold-scan','start scanner')

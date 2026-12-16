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
    for _ in range(8):
        sleep(3)
        adb('shell','uiautomator','dump','/sdcard/current.xml')
        root = ElementTree.fromstring(adb('exec-out','cat','/sdcard/current.xml'))
        labels = {}
        for node in root.iter('node'):
            for key in ('text','content-desc'):
                if value := node.get(key):
                    labels[value.lower()] = node.get('bounds')
        Path(f'screens/{screen}.png').write_bytes(adb('exec-out','screencap','-p'))
        if 'khatm pdf' in labels and 'gmail' in labels and screen == 'home' and _ == 0:
            start()
            continue
        if 'skip' in labels:
            x,y,r,b = map(int,re.findall(r'\d+',labels['skip']))
            adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
            continue
        if any(label in text for text in labels):
            print('Verified', screen)
            return
    raise RuntimeError(f'{screen}: {list(labels)[:12]}')

def start():
    output=adb('shell','am','start','-W','-a','android.intent.action.MAIN','-c','android.intent.category.LAUNCHER','-n',app+'/.MainActivity')
    print('::notice::'+output.decode().replace('\n',' '))
start()
sleep(12)
verify('home','scan document')
for route, text in [('scan','start scanner'),('insert','signature'),('folder','folder'),('vault','locked'),('settings','ai mode')]:
    adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','khatmpdf:///'+route,app)
    verify(route,text)

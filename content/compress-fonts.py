import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent / '.qa/font-tools'))
from fontTools.ttLib import TTFont
for src in (Path(__file__).resolve().parent.parent / 'dist/fonts').glob('*.ttf'):
    font=TTFont(src)
    font.flavor='woff2'
    font.save(src.with_suffix('.woff2'))
    print(src.name,src.stat().st_size,'->',src.with_suffix('.woff2').stat().st_size)

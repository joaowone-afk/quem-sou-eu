"""Grava a captura em WebP/PNG. Sai com código 3 se algum trecho não foi pintado (ficou transparente)."""
import sys
from PIL import Image
src, dst = sys.argv[1:3]
im = Image.open(src).convert('RGBA')
if im.getchannel('A').getextrema()[0] == 0: sys.exit(3)
# Bordas suavizadas pelo pincel ganham um fundo escuro.
Image.alpha_composite(Image.new('RGBA', im.size, '#241a3a'), im).convert('RGB').save(dst, quality=int(sys.argv[3]), method=6)

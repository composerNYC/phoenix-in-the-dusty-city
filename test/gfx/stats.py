# Brightness / saturation of the centre of each baseline shot (no PIL needed).
# usage: for f in tools/shots-gfxplan/*.png; do sips -s format bmp -z 180 288 "$f" --out /tmp/x/$(basename "${f%.png}").bmp; done; python3 tools/gfxplan/stats.py /tmp/x
import glob,struct,colorsys,os,sys
S=sys.argv[1]
def load(f):
    d=open(f,'rb').read(); off=struct.unpack_from('<I',d,10)[0]; w,h=struct.unpack_from('<ii',d,18); B=struct.unpack_from('<H',d,28)[0]//8
    bh=abs(h); row=(w*B+3)//4*4; rows=[]
    for y in range(bh):
        base=off+y*row; rows.append((y if h<0 else bh-1-y,[(d[base+x*B+2],d[base+x*B+1],d[base+x*B]) for x in range(w)]))
    rows.sort(); return w,bh,[r for _,r in rows]
print("view                      median  p10   p90   %dark(<.04)  sat")
for f in sorted(glob.glob(S+'/*.bmp')):
    w,h,P=load(f); px=[P[y][x] for y in range(int(h*.30),int(h*.86)) for x in range(int(w*.26),int(w*.80))]; n=len(px)
    lum=sorted((0.2126*r+0.7152*g+0.0722*b)/255 for r,g,b in px)
    sat=sum(colorsys.rgb_to_hsv(r/255,g/255,b/255)[1] for r,g,b in px)/n
    print(f"{os.path.basename(f)[:-4]:24s}  {lum[n//2]:.2f}   {lum[n//10]:.2f}  {lum[n*9//10]:.2f}   {sum(1 for l in lum if l<0.04)/n*100:5.1f}       {sat:.2f}")

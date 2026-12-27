from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
import json,numpy as np,subprocess,math
data=json.load(open('replay.json')); frames=data['frames'];path=np.array(data['path']); geo=data['geo']
W,H=1280,720
navy='#102337'; ink='#16314a'; grey='#516d80'; red='#b62435'; teal='#007569'; gold='#ed8c28'
@lru_cache(None)
def font(sz,b):
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',sz)
def txt(d,x,y,t,size=19,color=ink,b=False,anchor='lm'):
 d.text((x,y),t,font=font(size,b),anchor=anchor,fill=color)
def line(d,p,c,w=1):d.line(p,c,w,joint='curve')
def circ(d,xy,r,c,o,w=1):
 x,y=xy;d.ellipse((x-r,y-r,x+r,y+r),fill=c,outline=o,width=w)
def project(pt,top=False):
 x,y,z=pt
 return (955+x*1.34,288+z*1.028) if top else (205+z*1.96,557-y*1.20)
# use isometric scale within each view
def project(pt,top=False):
 x,y,z=pt
 return (960+x*1.07,288+z*1.07) if top else (240+z*1.35,566-y*1.35)
base=Image.new('RGB',(W,H),'#e8eff3');d=ImageDraw.Draw(base)
d.rectangle((0,0,W,88),fill=navy)
txt(d,30,29,'THINGBOT V22    /    ĐƯỜNG ĐI CỦA 8 BÓNG Ø40',26,'white',True)
txt(d,31,64,'Dữ liệu từ mô phỏng gốc  •  a608631  •  Bước 20 ms  •  S1 cố định −19°',17,'#c3dce8')
for left,right,title in [(22,788,'01    Nhìn ngang   /   Y–Z'),(802,1258,'02    Nhìn từ trên   /   X–Z')]:
 d.rounded_rectangle((left,104,right,579),15,fill='#ffffff')
 txt(d,left+22,132,title,20,ink,True)
for top in [False,True]:
 scale=1.07 if top else 1.35
 if not top:
  line(d,[(55,566),(754,566)],grey,2)
  for y in (50,100,150,200,250):
   v=566-1.35*y;line(d,[(54,v),(750,v)],'#e8eef1');txt(d,50,v,str(y),12,grey,False,'rm')
 else:
  for x in range(-100,151,50):
   a,b=project([x,0,-100],True);line(d,[(a,167),(a,555)],'#eff3f6')
  txt(d,1232,551,'+Z  ↓',14,grey,True,'rm')
 for k,v in geo.items():
  if k in ['thu.0.4','thu.34','thu.35','thu.0.6','thu.1','thu.3','thu.0.2','thu.2','thu.4','kho.0','xả.0.0','xả.0.1','xả.0.2','kho.22','thu.36','thu.38','khung.2']:
   if top and k in ['khung.2','thu.2','thu.0.6','thu.0.4']:continue
   if not top and k in ['thu.36','thu.38']:continue
   col='#d8e8e8' if k=='kho.0' else '#c2d0dc' if k.startswith('xả') else '#b3c4d0'
   if k in ['thu.4','kho.22','xả.0.1','khung.2','thu.2']:col='#efb5ad'
   for i in range(0,len(v),3):d.polygon([project(p,top) for p in v[i:i+3]],fill=col)
 if not top:
  circ(d,project([0,72.2,94.905]),30*scale,'#f6dbac','#c59647',2)
  txt(d,424,475,'Rulo',15,grey,True)
  txt(d,478,216,'Máng chữ U',16,teal,True)
  txt(d,606,329,'Cửa xả S3',16,grey,True)
  txt(d,477,539,'←  Miệng thu',15,grey,True)
  txt(d,362,390,'Thang nâng',15,grey,True)
  txt(d,64,158,'Đỉnh thang',15,red,True)
 else:txt(d,824,320,'Kho 8 bóng',15,teal,True)
 line(d,[project(v,top) for v in path],teal,3)
 for j in [40,260,390,560,700,820,936]:
  x,y=project(path[j],top);u,v=project(path[j+5],top);a=math.atan2(v-y,u-x)
  for b in [-.55,.55]:line(d,[(x,y),(x-10*math.cos(a+b),y-10*math.sin(a+b))],teal,3)
 txt(d,695,131,'Trước xe  →',14,grey,True,'mm')
txt(d,1179,132,'mm',14,grey)
def pts(i):
 return next(b[1:4] for b in frames[i]['balls'] if b[0]=='B1')
holds={12:('01   Mép sàn chắn bóng','Tâm cách sàn 17,06 mm. Bóng bán kính 20 mm lấn vào sàn 2,94 mm.'),
76:('02   Miệng kho chữ U chắn đường lên','Tâm bóng chỉ cách mặt máng 0,20 mm. Vách cắt gần qua tâm.'),
81:('03   Nắp cong cắt qua bóng','Tâm bóng cách nắp 0,13 mm. Cần dựng lại cung chuyển tiếp ở đỉnh thang.'),
94:('04   Cánh nâng quét lại vào bóng','Khi bóng đã sang kho, tâm chỉ cách lưới cánh 2,96 mm.'),
126:('05   Bóng xuyên vách bên S1','Tại góc −19°, tâm bóng cách thành máng 10,76 mm. Còn thiếu 9,24 mm.'),
354:('06   Đủ 8 bóng theo bộ đếm','Bộ đếm nhận đủ dù bóng đã xuyên qua chi tiết cứng.'),
358:('07   Bóng nhảy qua chốt S3','Từ vòng nét đỏ tới bóng B1 là 66,61 mm trong 20 ms. Cả hai chốt đang đóng.'),
633:('08   Đã đếm 8 quả ra máng','Chưa đạt kiểm tra hình học. Cần sửa cửa vào, đỉnh thang và đường sang chốt S3.')}
proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','25','-i','-','-an','-vcodec','libx264','-threads','3','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','/mnt/data/V22_Kiem_tra_dong_bong.mp4'],stdin=subprocess.PIPE)
for i in sorted(set(range(0,634,2))|set(holds)):
 im=base.copy();d=ImageDraw.Draw(im);f=frames[i];pause=i in holds
 txt(d,1250,29,'Đã ra máng   '+str(f['count'])+' / 8',21,'white',True,'rm')
 txt(d,1250,63,('Dừng kiểm tra    ' if pause else '')+'t = %.2f s'%f['t'],17,'#f9d184',True,'rm')
 for top in [False,True]:
  scale=1.07 if top else 1.35
  if i==358:
   a=project(pts(357),top);c=project(pts(358),top);circ(d,a,scale*20,None,red,3);line(d,[a,c],red,4)
  def gatepoint(x,y,z):
   a=math.radians(19)
   return project([x,190+y*math.cos(a)-z*math.sin(a),90+y*math.sin(a)+z*math.cos(a)],top)
  for z0,closed in zip([36,87],f["gate"]):
   y0=15.5 if closed else 58
   shape=[gatepoint(x,y0+dy,z0+dz) for x in [-25,25] for dy in [-14,14] for dz in [-3,3]]
   # Convex hull of the projected gate
   ps=sorted(set(shape))
   def half(points):
    h=[]
    for q in points:
     while len(h)>=2:
      r,s=h[-2:]
      if (s[0]-r[0])*(q[1]-r[1])-(s[1]-r[1])*(q[0]-r[0])>0:break
      h.pop()
     h.append(q)
    return h
   d.polygon(half(ps)[:-1]+half(ps[::-1])[:-1],fill=navy if closed else '#38a191')
  for b in reversed(f['balls']):
   if b[-1]:continue
   xy=project(b[1:4],top);mark=pause and b[0]=='B1' and i!=354
   if mark:circ(d,xy,scale*20+6,None,red,3)
   circ(d,xy,scale*20,('#ffab39' if b[0]=='B1' else '#00796e'),'#ffffff',2)
   if top or b[0]=='B1':txt(d,*xy,b[0],15,navy if b[0]=='B1' else 'white',True,'mm')
 title,note=holds.get(i,('Thu bóng và chuyển vào kho' if i<355 else 'Nhả từng bóng','Đường xanh là quỹ đạo tâm do mã quy định. Hai hình chiếu chỉ hiển thị các chi tiết liên quan.'))
 d.rounded_rectangle((22,594,1258,704),15,fill=('#ffefed' if pause and i!=354 else '#fff'))
 txt(d,45,627,title,24,red if pause and i!=354 else teal,True)
 txt(d,45,671,note,19,ink)
 if i in (76,358,354):im.save('/tmp/vshot%d.png'%i)
 buf=im.tobytes()
 for _ in range(65 if pause else 1):proc.stdin.write(buf)
proc.stdin.close();assert proc.wait()==0

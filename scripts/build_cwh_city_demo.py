# Rebuild the original isometric mini-city SVG and CSS routes. Run from repo root.
from pathlib import Path

def point(x,y,z=0): return (700+.7*(x-y),90+.35*(x+y)-.8*z)
def polygon(v,c):return '<polygon points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in v)+'" fill="'+c+'"/>'
def box(x,y,z,w,d,h,top='#fafbf8',front='#e2e8e1',side='#c6d4c9'):
 f=[point(x,y,z),point(x+w,y,z),point(x+w,y+d,z),point(x,y+d,z)]
 r=[point(x,y,z+h),point(x+w,y,z+h),point(x+w,y+d,z+h),point(x,y+d,z+h)]
 return polygon([f[1],f[2],r[2],r[1]],side)+polygon([f[3],f[2],r[2],r[3]],front)+polygon(r,top)
def line(a,b,c,w=1):return f'<path d="M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}" fill="none" stroke="{c}" stroke-width="{w}"/>'
def road(nodes):
 d='M '+' L '.join(f'{x:.1f} {y:.1f}' for x,y in [point(*n) for n in nodes])
 return ''.join(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>' for c,w,extra in [('#e4e9df',52,''),('#82918e',37,''),('#f3f7ef',2,'stroke-dasharray="12 13"')])
def tree(x,y):
 x,y=point(x,y)
 return f'<g transform="translate({x:.1f} {y:.1f})"><ellipse rx="22" ry="10" fill="#255e3f17"/><path d="M0 0v-32" stroke="#a08864" stroke-width="8"/><ellipse cy="-42" rx="23" ry="29" fill="#24754f"/><ellipse cx="-6" cy="-51" rx="17" ry="22" fill="#52a36e"/></g>'
def house(x,y,light,dark):
 s=box(x-8,y-8,0,126,116,5,'#f4f2e7','#dbdfd1','#d4dbcf')+box(x,y,5,110,100,70)
 a,b,c,d=[point(*q) for q in [(x-12,y-10,78),(x+122,y-10,78),(x+122,y+110,78),(x-12,y+110,78)]]
 r1,r2=point(x-12,y+50,116),point(x+122,y+50,116)
 s+=polygon([a,b,r2,r1],light)+polygon([r1,r2,c,d],dark)
 s+=polygon([point(x+110,y+15,20),point(x+110,y+45,20),point(x+110,y+45,56),point(x+110,y+15,56)],'#9cbfc4')
 s+=polygon([point(x+18,y+100,5),point(x+48,y+100,5),point(x+48,y+100,52),point(x+18,y+100,52)],dark)
 for xx in [65,87]:s+=polygon([point(x+xx,y+101,29),point(x+xx+15,y+101,29),point(x+xx+15,y+101,52),point(x+xx,y+101,52)],'#b4d4d5')
 return s
s=['<svg class="cwh-city-art" viewBox="0 0 1500 850" role="img" aria-label="Illustrated mini city with central Pantry warehouse, five branches and delivery trucks"><defs><filter id="city-shadow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="13"/></filter></defs>','<ellipse cx="755" cy="615" rx="520" ry="140" fill="#3a5e5624" filter="url(#city-shadow)"/>',box(0,0,-23,960,820,23,'#f4f8f1','#d4dfd6','#bccfc3')]
for x in range(80,960,100):s.append(line(point(x,0),point(x,820),'#dce6dc',.8))
for y in range(80,820,100):s.append(line(point(0,y),point(960,y),'#dce6dc',.8))
s += [road([(200,200),(800,200),(800,680),(200,680),(200,200)]),road([(620,200),(620,680)]),road([(200,480),(800,480)])]
for a,b in [[(350,200),(350,150)],[(800,260),(850,260)],[(800,620),(840,620)],[(400,680),(400,730)],[(200,430),(140,430)]]:s.append(line(point(*a),point(*b),'#e4dfcd',14))
for x,y in [(80,90),(560,80),(900,100),(940,450),(120,730),(620,780),(45,630),(450,610)]:s.append(tree(x,y))
s += [house(300,35,'#f3be63','#d99a3e'),house(810,160,'#8cc3d5','#4b98b4'),house(30,350,'#c0b2dd','#8a7cb6')]
s += [box(395,310,0,200,170,6,'#dde9df','#c5d5c9','#b6cdbd'),box(410,320,6,170,130,105,'#e4eee6','#e6eee8','#c5d9ca'),box(398,308,111,194,154,9,'#087454','#126748','#00543c')]
for x in range(420,580,22):s.append(line(point(x,312,121),point(x,458,121),'#398e70',2))
for x in [433,505]:s.append(box(x,348,122,46,34,3,'#9bc9c1','#79aca1','#689b90'))
for x in [428,485,542]:
 s.append(polygon([point(x,451,6),point(x+28,451,6),point(x+28,451,67),point(x,451,67)],'#426b56'))
 for z in range(15,66,12):s.append(line(point(x+2,452,z),point(x+26,452,z),'#6d907b',2))
s.append(box(415,452,0,165,24,12,'#becfc1','#9eb7a5','#89a895'))
for x,y in [(570,400),(550,475),(450,475)]:s.append(box(x,y,6,22,20,20,'#eed6a1','#d8b478','#bd955e'))
# One vehicle, rounded road corners and distance-based acceleration between stops.
import math
nodes=[(620,480),(620,200),(350,200),(200,200),(200,430),(200,680),(400,680),(800,680),(800,620),(800,260),(800,200),(620,200),(620,480)]
stops={(350,200),(200,430),(400,680),(800,620),(800,260)}
path=[nodes[0]];stop_indices=[]
def append_segment(end):
 start=path[-1];distance=math.dist(start,end);steps=max(1,math.ceil(distance/9))
 path.extend((start[0]+(end[0]-start[0])*j/steps,start[1]+(end[1]-start[1])*j/steps) for j in range(1,steps+1))
for i,node in enumerate(nodes[1:-1],1):
 prev,nxt=nodes[i-1],nodes[i+1];u=(node[0]-prev[0],node[1]-prev[1]);v=(nxt[0]-node[0],nxt[1]-node[1]);lu,lv=math.hypot(*u),math.hypot(*v)
 if abs(u[0]*v[1]-u[1]*v[0])>0 and node not in stops:
  radius=min(28,lu*.4,lv*.4);before=(node[0]-u[0]/lu*radius,node[1]-u[1]/lu*radius);after=(node[0]+v[0]/lv*radius,node[1]+v[1]/lv*radius)
  append_segment(before)
  for j in range(1,13):
   t=j/12;path.append(((1-t)**2*before[0]+2*(1-t)*t*node[0]+t*t*after[0],(1-t)**2*before[1]+2*(1-t)*t*node[1]+t*t*after[1]))
 else:
  append_segment(node)
  if node in stops:stop_indices.append(len(path)-1)
append_segment(nodes[-1]);stop_indices.append(len(path)-1)
# Sample a cosine velocity ramp on each depot/branch leg, with a short dwell.
timeline=[];clock=0;begin=0
for end in stop_indices:
 leg=path[begin:end+1];distances=[0]
 for a,b in zip(leg,leg[1:]):distances.append(distances[-1]+math.dist(a,b))
 length=distances[-1];duration=length/52;steps=max(24,math.ceil(duration*12));cursor=0
 for j in range(steps+1):
  t=j/steps;travel=length*(.5-.5*math.cos(math.pi*t))
  while cursor<len(leg)-2 and distances[cursor+1]<travel:cursor+=1
  a,b=leg[cursor],leg[cursor+1];span=distances[cursor+1]-distances[cursor];mix=(travel-distances[cursor])/span if span else 0
  x,y=a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix;angle=math.atan2(b[1]-a[1],b[0]-a[0]);heading=round(angle/(math.pi/8))%16
  timeline.append((clock+t*duration,x,y,heading))
 clock+=duration+1.8;timeline.append((clock,*leg[-1],timeline[-1][3]));begin=end
# Turn gently while parked at the depot before the loop starts again.
last=timeline[-1][3];first=timeline[0][3];delta=(first-last+8)%16-8
for j in range(1,9):timeline.append((clock+j*.18,*nodes[0],round(last+delta*j/8)%16))
clock+=1.44
s.append('<g class="cwh-city-truck city-truck-0">')
s.append('<ellipse cx="0" cy="7" rx="30" ry="9" fill="#294c3826"/>')
for heading in range(16):
 s.append(f'<g class="cwh-city-heading city-heading-{heading}">');original=point;angle=heading*math.pi/8
 def point(x,y,z=0):
  xx=x*math.cos(angle)-y*math.sin(angle);yy=x*math.sin(angle)+y*math.cos(angle)
  return (.7*(xx-yy),.35*(xx+yy)-.8*z)
 # Draw wheels first, so body and cab sit on top; sorted box order follows depth.
 for xx in [-16,23]:
  for yy in [-15,15]:
   x,y=point(xx,yy,7);s.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="3.8" ry="5.4" fill="#284236"/>')
 parts=[(-27,43,26,'#148461','#0a6e4d','#07523e'),(16,19,18,'#fbfcf8','#e0e9e2','#b8cec0')]
 for x,w,h,top,front,side in sorted(parts,key=lambda q:(q[0]+q[1]/2)*(math.cos(angle)+math.sin(angle))):s.append(box(x,-14,9,w,28,h,top,front,side))
 point=original;s.append('</g>')
s.append('</g>')
s += [house(780,625,'#e5aa89','#c77954'),house(335,720,'#c0c98a','#8ca35e'),tree(880,770),tree(220,790),'</svg>']
xml=Path('custom-addons/somot_cwh_dashboard/static/src/dashboard.xml');text=xml.read_text()
start=text.index('<section class="cwh-panel cwh-isometric');end=text.index('<section class="cwh-panel cwh-action-strip">',start)
scene='''<section class="cwh-panel cwh-isometric cwh-mini-city"><header><div><span class="cwh-kicker">PANTRY / FIVE BRANCHES</span><h2>One Pantry. A little city.</h2><span>Central warehouse and branch orders · selected period</span></div><button class="cwh-ops-link" t-att-aria-pressed="!state.scenePlaying" aria-label="Toggle delivery illustration animation" t-on-click="()=>{state.scenePlaying=!state.scenePlaying}"><t t-if="state.scenePlaying">Pause motion Ⅱ</t><t t-else="">Play motion ▷</t></button></header><div t-ref="warehouse-scene" class="cwh-city-scene" t-att-class="{'is-running':state.scenePlaying and state.sceneVisible}">'''+''.join(s)+'''<button class="cwh-city-hub" t-on-click="()=>this.open('orders')"><small>CENTRAL WAREHOUSE</small><strong>Pantry ↗</strong><span><t t-esc="sceneCount('orders')"/> confirmed orders</span></button><button t-foreach="cityBranches" t-as="b" t-key="b.id" t-att-class="'cwh-city-label city-label-'+b.slot" t-att-style="'--branch-color:'+b.color" t-att-disabled="b.outsideFilter" t-on-click="()=>this.open('branch',b.partnerId)"><span class="cwh-city-pin"/><div><strong t-esc="b.name"/><small t-if="b.outsideFilter">Outside selected branch</small><small t-else=""><t t-esc="b.count"/> orders · <t t-esc="b.delivered"/> delivered</small></div><span>↗</span></button><div class="cwh-city-caption">ILLUSTRATED DELIVERY ROUTES</div></div><footer class="cwh-network-key"><span>Tap a branch to explore its orders</span><span>Mini-city illustration · not live vehicle tracking</span></footer></section>
'''
xml.write_text(text[:start]+scene+text[end:])
css=[]
frames=[]
for t,x,y,h in timeline:
 px,py=point(x,y);frames.append(f'{t/clock*100:.5f}%{{transform:translate({px:.2f}px,{py:.2f}px);}}')
css.append('@keyframes cwh-city-route-0{'+''.join(frames)+'}')
px,py=point(*nodes[0]);css.append(f'.sm-cwh-dashboard .city-truck-0{{transform:translate({px}px,{py}px);animation-name:cwh-city-route-0;animation-duration:{clock:.3f}s;animation-delay:0s;}}')
for heading in range(16):
 changes=[];previous=None
 for t,x,y,h in timeline:
  visible=int(h==heading)
  if visible!=previous:changes.append(f'{t/clock*100:.5f}%{{opacity:{visible};}}');previous=visible
 changes.append(f'100%{{opacity:{int(timeline[-1][3]==heading)};}}')
 css.append(f'@keyframes cwh-city-heading-{heading}{{'+''.join(changes)+'}')
 css.append(f'.sm-cwh-dashboard .city-heading-{heading}{{opacity:{int(timeline[0][3]==heading)};animation-name:cwh-city-heading-{heading};animation-duration:{clock:.3f}s;}}')
Path('custom-addons/somot_cwh_dashboard/static/src/city_routes.scss').write_text('// Generated by scripts/build_cwh_city_demo.py\n'+'\n'.join(css)+'\n')

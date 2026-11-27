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
routes=[[(620,480),(620,200),(350,200)],[(620,480),(800,480),(800,260)],[(620,480),(800,480),(800,620)],[(620,480),(620,680),(400,680)],[(620,480),(200,480),(200,430)]]
colors=['#d5a340','#4b98b4','#bc7653','#6b8b65','#8a7cb6']
for i,(route,color) in enumerate(zip(routes,colors)):
 s.append(f'<g class="cwh-city-truck city-truck-{i}">');original=point
 def point(x,y,z=0):return (.7*(x-y),.35*(x+y)-.8*z)
 s += [box(-26,-14,9,42,26,26,color,color,'#3e6657'),box(16,-14,9,18,26,18,'#fcfdf8','#e3eae3','#c1d3c7')]
 for x in [-16,24]:
  xx,yy=point(x,14,8);s.append(f'<ellipse cx="{xx}" cy="{yy}" rx="4" ry="6" fill="#2d4638"/><ellipse cx="{xx}" cy="{yy}" rx="1.8" ry="3" fill="#b6c8bc"/>')
 point=original;s.append('</g>')
s += [house(780,625,'#e5aa89','#c77954'),house(335,720,'#c0c98a','#8ca35e'),tree(880,770),tree(220,790),'</svg>']
xml=Path('custom-addons/somot_cwh_dashboard/static/src/dashboard.xml');text=xml.read_text()
start=text.index('<section class="cwh-panel cwh-isometric');end=text.index('<section class="cwh-panel cwh-action-strip">',start)
scene='''<section class="cwh-panel cwh-isometric cwh-mini-city"><header><div><span class="cwh-kicker">PANTRY / FIVE BRANCHES</span><h2>One Pantry. A little city.</h2><span>Central warehouse and branch orders · selected period</span></div><button class="cwh-ops-link" t-att-aria-pressed="!state.scenePlaying" aria-label="Toggle delivery illustration animation" t-on-click="()=>{state.scenePlaying=!state.scenePlaying}"><t t-if="state.scenePlaying">Pause motion Ⅱ</t><t t-else="">Play motion ▷</t></button></header><div t-ref="warehouse-scene" class="cwh-city-scene" t-att-class="{'is-running':state.scenePlaying and state.sceneVisible}">'''+''.join(s)+'''<button class="cwh-city-hub" t-on-click="()=>this.open('orders')"><small>CENTRAL WAREHOUSE</small><strong>Pantry ↗</strong><span><t t-esc="sceneCount('orders')"/> confirmed orders</span></button><button t-foreach="cityBranches" t-as="b" t-key="b.id" t-att-class="'cwh-city-label city-label-'+b.slot" t-att-style="'--branch-color:'+b.color" t-att-disabled="b.outsideFilter" t-on-click="()=>this.open('branch',b.partnerId)"><span class="cwh-city-pin"/><div><strong t-esc="b.name"/><small t-if="b.outsideFilter">Outside selected branch</small><small t-else=""><t t-esc="b.count"/> orders · <t t-esc="b.delivered"/> delivered</small></div><span>↗</span></button><div class="cwh-city-caption">ILLUSTRATED DELIVERY ROUTES</div></div><footer class="cwh-network-key"><span>Tap a branch to explore its orders</span><span>Mini-city illustration · not live vehicle tracking</span></footer></section>
'''
xml.write_text(text[:start]+scene+text[end:])
css=[]
for i,route in enumerate(routes):
 itinerary=route+list(reversed(route[:-1]));n=len(itinerary)-1;frames=[]
 for j,node in enumerate(itinerary):
  x,y=point(*node);frames.append(f'{j/n*100:.2f}%{{transform:translate({x:.1f}px,{y:.1f}px);}}')
 css.append(f'@keyframes cwh-city-route-{i}{{'+''.join(frames)+'}')
 x,y=point(*route[0]);css.append(f'.sm-cwh-dashboard .city-truck-{i}{{transform:translate({x:.1f}px,{y:.1f}px);animation-name:cwh-city-route-{i};animation-duration:{18+i*3}s;animation-delay:-{i*4}s;}}')
Path('custom-addons/somot_cwh_dashboard/static/src/city_routes.scss').write_text('// Generated by scripts/build_cwh_city_demo.py\n'+'\n'.join(css)+'\n')

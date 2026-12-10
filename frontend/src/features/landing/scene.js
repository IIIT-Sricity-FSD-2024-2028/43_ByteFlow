export function draw(canvas,p) {
const c=canvas.getContext('2d')
const ink='#102f28',leaf='#287455',lime='#b5d35e',sun='#ffbe3e',red='#ed512f',ivory='#fff3d6',blue='#74c9bb';
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
function ease(a,b,t){const p=Math.max(0,Math.min(1,(t-a)/(b-a)));return p*p*(3-2*p)}
function place(x,y,s,rotation,draw){c.save();c.translate(x,y);c.scale(s,s);c.rotate(rotation);draw();c.restore()}
function box(x,y,w,h,col,r=0){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function disk(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function fill(d,col){c.fillStyle=col;c.fill(new Path2D(d))}
function line(d,col,w=3){c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))}
function type(str,x,y,size,col,width,face='Anton',center=false){
 c.save();c.font=size+'px '+face;c.textAlign=center?'center':'left';c.fillStyle=col;
 c.letterSpacing=(face==='Anton'?-size*.022:0)+'px';c.fillText(str,x,y,width);c.restore()
}
function blade(x,y,s,angle,col,accent){
 place(x,y,s,angle,()=>{
 line('M0 0 Q-7 -106 0 -280',col,5);
 fill('M-2 -47 Q-16 -143 -92 -158 Q-52 -80 -2 -47 M-3 -87 Q18 -174 79 -194 Q56 -132 -3 -87',col);
 for(let i=0;i<8;i++)for(const dir of [-1,1]){
 const dy=-154-i*17;place(0,dy,1,dir*(.72-i*.039),()=>{
 fill('M0 0 Q-22 -21 0 -54 Q21 -25 0 0',col);line('M0 -45 L0 -82',col,2.4);
 line('M-3 -11 Q-8 -23 -3 -36',accent,1.7)})
 }})
}
function cloud(x,y,s,col){place(x,y,s,0,()=>{
 fill('M0 0 Q12 -36 53 -34 A63 63 0 0 1 177 -48 Q217 -59 238 -17 Q278 -19 299 0Z',col);
 box(93,11,246,6,col,3);box(26,24,99,4,col,2)})}
function birds(t,x,y,n){
 for(let i=0;i<n;i++)place(x+i*48,y-27*sin(i*1.1)-i*6,1-i*.045,0,()=>{
 const a=10+10*sin(t*5+i);line('M-20 '+(-a)+' Q-6 -7 0 0 Q6 -9 21 '+(-a),ink,4)})}
function barn(x,y,s,t){
 place(x,y,s,0,()=>{
 box(-100,-94,154,94,red);fill('M-100 -94 L-24 -149 54 -94Z',ivory);
 fill('M-118 -90 L-24 -158 72 -90 54 -90 -24 -142 -100 -90Z',ink);
 for(let i=0;i<15;i++)box(-94+i*10,-85,2,85,'#b34128');
 box(-63,-72,73,72,ivory);box(-57,-66,61,66,ink);line('M-57 -65 L4 0 M4 -65 L-57 0',ivory,4);
 disk(-24,-112,11,ink);box(63,-132,57,132,ivory);fill('M56 -132 Q90 -192 127 -132Z',ink);
 for(let i=0;i<6;i++)box(66,-120+i*19,52,2,leaf);
 line('M155 0 L179 -169 203 0 M164 -61 L195 -61 M170 -104 L188 -104',ink,6);
 place(179,-170,1,t*.77,()=>{for(let j=0;j<10;j++){c.rotate(tau/10);fill('M-1 -7 L-9 -58 10 -62 4 -13Z',ink)}disk(0,0,8,red)})})
}
function wheel(x,y,r,t){
 place(x,y,r/100,t,()=>{
 for(let i=0;i<22;i++){c.rotate(tau/22);box(-11,-102,22,16,ink,3)}
 disk(0,0,94,ink);disk(0,0,66,ivory);disk(0,0,55,red);disk(0,0,24,ink);disk(0,0,14,sun);
 for(let i=0;i<6;i++){c.rotate(tau/6);disk(0,37,4,ivory)}
 })
}
function tractor(x,y,s,t){
 place(x,y,s,0,()=>{
 for(let i=0;i<16;i++){const phase=(i*.37+t*.9)%1;c.globalAlpha=(1-phase)*.68;disk(-122-phase*400,-22-phase*(45+i*5),6+phase*38,sun)}c.globalAlpha=1;
 place(0,sin(t*15)*1.6,1,0,()=>{
 box(-118,-114,378,69,ink,16);box(-101,-266,17,159,ink);box(40,-266,13,142,ink);
 fill('M-136 -269 Q-136 -286 -89 -286 L75 -286 88 -263 -136 -263Z',red);
 box(-74,-174,63,65,ink,15);
 fill('M-45 -161 L-34 -215 Q-6 -231 7 -208 L24 -155Z',leaf);
 disk(-15,-225,19,'#b66336');fill('M-43 -232 Q-30 -260 3 -238 L26 -231 -43 -228Z',sun);
 line('M-19 -202 L5 -184 36 -193','#cc8050',12);line('M22 -205 L50 -177 M35 -190 L16 -151',ink,8);
 box(179,-240,15,107,ink,4);box(174,-243,25,9,ink);box(175,-203,23,49,ink,4);
 box(43,-164,230,100,red,15);box(54,-151,204,9,sun,5);
 box(227,-137,42,68,ink,4);for(let i=0;i<5;i++)box(232,-132+11*i,31,4,ivory);
 box(72,-124,119,29,ink,5);box(80,-117,78,5,ivory);disk(261,-156,12,ivory);
 fill('M-177 -111 Q-162 -218 -56 -216 Q33 -212 49 -115 L29 -113 Q0 -193 -71 -195 Q-141 -194 -157 -111Z',red)
 });
 wheel(-66,-102,100,t*2.8);wheel(208,-61,61,t*4.59)
 })
}
const width=canvas.clientWidth,height=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio)
if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
}
const narrow=width/height<1.04||width<760
const scale=narrow?Math.min(width/845,height/1630):Math.min(width/1600,height/840)
const x=narrow?width/2-1180*scale:(width-1600*scale)*.82
const y=height-900*scale,left=-x/scale-25,right=(width-x)/scale+25
const plan=ease(0,1,p),review=ease(1,2,p),water=ease(2,3,p),weather=ease(3,4,p),finish=ease(4,5,p)
const planning=plan-review,calendar=review-water,storm=weather-finish
function wash(color,amount){
 c.save();c.globalAlpha=amount;box(0,0,width,height,color);c.restore()
}
c.setTransform(ratio,0,0,ratio,0,0);c.lineCap='round';c.lineJoin='round'
wash(ivory,1);wash('#ffe397',water-weather);wash(blue,storm);wash('#d7e693',finish)
c.translate(x,y);c.scale(scale,scale)
const sx=1215+34*plan-91*review+80*water+46*weather-(narrow?127:795)*finish
const sy=390+68*plan-140*review-29*water+80*weather-57*finish
const radius=234+79*planning-68*storm
disk(sx,sy,radius,sun)
for(let i=0;i<10;i++)box(sx-radius-2,sy+51+i*16,radius*2+4,2+i*.85,ivory)
cloud(751+143*p+490*finish,358-97*water,.83,'#fffcf0')
cloud(1390-110*p-486*finish,278+89*weather,.80+.88*storm,'#fffcf0')
birds(1.4+p*4,810+25*p-540*finish,238-29*plan,5)
if(storm>0){
 c.save();c.globalAlpha=storm
 cloud(1270-123*storm,373,1.49,ink)
 for(let i=0;i<64;i++){
  const xx=1120+((i*69+p*130)%446),yy=408+(i*47+p*677)%180
  line('M'+xx+' '+yy+' l-14 28',ivory,3)
 }
 c.restore()
}
// A single horizon links the crop close-up, review sheet and field work.
const horizon=610+72*planning+18*calendar-24*water+30*finish
for(let band=0;band<3;band++){
 c.beginPath();c.moveTo(left,950)
 for(let u=left;u<=right+16;u+=12){
  const edge=Math.min(1,Math.max(.12,(u-500)/490))
  c.lineTo(u,horizon+10-(126-band*43)*edge+37*Math.sin(u*.005+band*.87+p*(.3+band*.2))+13*cos(u*.014+band))
 }
 c.lineTo(right+16,960);c.closePath();c.fillStyle=[lime,'#77a44c',leaf][band];c.fill()
}
const bx=1280+160*plan-125*review-173*water+192*weather-(narrow?62:809)*finish
for(let i=0;i<45;i++){
 const tx=bx+50+i*17,ty=horizon-41-16*cos(i*.54)-14*sin(i*7)
 disk(tx,ty,18+7*cos(i),ink);box(tx-5,ty,10,60,ink)
}
barn(bx,horizon-17,1.02+.18*finish,p*5+.62)
const crest=u=>horizon-14+19*sin(.004*u+.9*p)+11*cos(.008*u)
c.beginPath();c.moveTo(left,950)
for(let u=left;u<=right+16;u+=12)c.lineTo(u,crest(u))
c.lineTo(right+16,960);c.closePath();c.fillStyle=ink;c.fill()
for(let i=-32;i<33;i++){
 const a=875+i*77+125*sin(p*1.9),b=590+i*215+238*sin(p*1.9)
 fill('M'+a+' '+(crest(a)+7)+' Q'+(a-75)+' '+(horizon+54)+' '+b+' 960 h151 Q'+(a-25)+' '+(horizon+50)+' '+(a+55)+' '+(crest(a+55)+7)+'Z',i%4===0?sun:i%2?lime:leaf)
 line('M'+(a+64)+' '+(crest(a+64)+6)+' Q'+(a-12)+' '+(horizon+62)+' '+(b+183)+' 960',leaf,5)
}
const tractorX=1042+872*plan-15*review-835*water+530*weather-(narrow?480:1200)*finish
tractor(tractorX,791-14*water,1.09-.32*review+.29*water-.12*finish,1+p*2.4)
if(planning>0){
 const show=ease(0,.9,planning)
 place(1252,947+(1-show)*638,1,0,()=>{
  for(let i=0;i<9;i++)blade(-288+77*i,0,1.47+.25*cos(i*4),-.43+i*.1+.035*sin(p*8+i),i%2?leaf:lime,ink)
  blade(0,36,2.3,-.055+.035*sin(p*6),ivory,ink)
  place(-6,-226,1,-.06,()=>{
   box(-223,-67,446,135,ink,8)
   type('WHEAT   /   RABI',0,-12,42,ivory,390,'Anton',true)
   type('20 NOV',0,45,53,sun,390,'Anton',true)
  })
 })
}
if(calendar>0){
 const accept=ease(1.65,1.95,p)
 place(1185,438+840*(1-calendar),.85,-.1*calendar+.06*accept,()=>{
  box(-300,-309,614,660,ink,20);box(-310,-322,609,655,'#fffbed',20)
  box(-310,-322,609,124,red,20);box(-310,-238,609,43,red)
  type('WHEAT',-259,-227,81,ivory,406)
  for(let i=0;i<6;i++)box(-243+i*92,-351,23,62,ink,11)
  for(const [i,name] of ['Sowing','Irrigation','Field check','Harvest'].entries()){
   let row=-105+115*i
   line('M-251 '+(row+43)+' H244','#b6bfa4',2)
   type(name,-257,row,43,ink,201,'Arial')
   box(-25+i*24+(i===1?58*accept:0),row-26,170,25,i===1?red:leaf,13)
  }
  if(accept>0)place(151,151,accept,-.18,()=>{
   disk(0,0,124,ink);disk(0,0,113,lime);disk(0,0,102,ink)
   line('M-57 0 L-12 49 62 -52',lime,26)
  })
 })
}
const flow=water-weather
if(flow>0){
 for(let j=0;j<5;j++)for(let d=0;d<38;d++){
  const u=((d/38+p*2)%1)*flow
  disk(tractorX-165-u*(185+j*46),696-4*(111+j*23)*u*(1-u)+105*u,2+3*u,d%3?blue:ivory)
 }
 for(let j=0;j<4;j++){
  c.beginPath();c.moveTo(left,960)
  for(let u=left;u<right+14;u+=12)c.lineTo(u,975-flow*206+j*32+23*sin(u*.009+p*9+j))
  c.lineTo(right+14,960);c.closePath();c.fillStyle=[ivory,blue,leaf,ink][j];c.fill()
 }
}
for(let j=0;j<14;j++){
 const xx=j%2===0?left+j*13:right-(j-1)*14
 blade(xx,994, .67+.23*sin(j*1.63)+.12*finish,.27*cos(j*4+p*6),j%3===0?leaf:ink,lime)
}
}

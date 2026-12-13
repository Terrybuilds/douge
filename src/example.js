// Original 58-by-58 reference pattern. It is processed like any imported photo.
function kitten() {
  const n=58, data=new Uint8ClampedArray(n*n*4)
  const map={s:'#80D4FA',c:'#FDFFFC',d:'#382331',o:'#FFA331',a:'#E56322',w:'#FFF0CE',
    p:'#FF8882',r:'#EF3842',v:'#AC2443',y:'#FFDE46',b:'#355DDD',m:'#497FAB'}
  const swatch=Object.fromEntries(Object.entries(map).map(([k,v])=>[k,[...unpack(v),255]]))
  const dot=(x,y,k)=>{if(x>=0 && y>=0 && x<n && y<n)data.set(swatch[k],(y*n+x)*4)}
  const box=(x,y,w,h,k)=>{for (let r=y;r<y+h;r++)for(let i=x;i<x+w;i++)dot(i,r,k)}
  const ellipse=(x,y,rx,ry,k)=>{
    for(let i=0;i<n;i++)for(let j=0;j<n;j++) if (((i-x)/rx)**2+((j-y)/ry)**2<=1)dot(i,j,k)
  }
  const polygon=(k,...points)=>{
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let inside=false
      for(let i=0,j=points.length-2; i<points.length; j=i,i+=2){
        const ax=points[i],ay=points[i+1],bx=points[j],by=points[j+1]
        if((ay>y)!==(by>y) && x < (bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside
      }
      if(inside)dot(x,y,k)
    }
  }
  box(0,0,58,58,'s')
  function cloud(x,y){
    ellipse(x,y,7,5,'c');ellipse(x-6,y+2,5,3,'c');ellipse(x+6,y+3,5,2,'c')
    box(x-15,y+4,29,2,'c')
  }
  cloud(0,16);cloud(56,27);cloud(12,45)
  function star(x,y,s) {
    box(x-s,y,2*s+1,1,'c');box(x,y-s,1,2*s+1,'c')
    if(s>1)box(x-1,y-1,3,3,'c')
  }
  star(5,8,2);star(26,5,1);star(49,16,2);star(34,9,1)
  ellipse(45,6,4.6,4.6,'y')
  box(37,7,7,2,'c');box(40,6,2,1,'c')
  // Curled tail on the right.
  ellipse(51,45,5,10,'d');ellipse(51,45,3.4,8.4,'o')
  box(49,41,6,2,'a');box(48,46,7,2,'a')
  // Shoulders and scarf tails.
  ellipse(29,56,21,18,'d');ellipse(29,56,19.5,16.7,'o')
  ellipse(27,56,12,13,'w')
  polygon('d',13,39,2,43,7,48,1,52,16,53,23,45)
  polygon('r',14,41,5,43,10,48,6,51,15,51,21,44)
  polygon('d',11,37,46,35,45,43,28,54,13,45)
  polygon('v',13,38,44,37,43,42,28,52,15,44)
  polygon('r',14,37,43,36,41,42,28,49,16,44)
  // Pointed ears and orange cheeks.
  polygon('d',8,29,9,6,12,6,25,16,32,15,44,6,47,6,49,29)
  polygon('o',10,26,11,8,12,8,24,17,33,17,44,8,46,8,47,26)
  polygon('a',12,24,13,12,23,21);polygon('p',12,23,13,14,19,20)
  polygon('a',35,20,44,11,45,22);polygon('p',37,20,43,14,45,22)
  ellipse(28,28,21.7,15.7,'d');ellipse(28,28,20.1,14.1,'o')
  // Remove the inner ear seams.
  polygon('o',10,25,10,20,16,20,19,15,23,16,20,22)
  polygon('o',33,18,37,15,42,20,46,19,46,26)
  polygon('a',25,15,31,15,29,22,27,22)
  polygon('a',18,16,22,15,24,21,22,21);polygon('a',34,15,38,16,34,21,32,21)
  box(9,25,5,2,'a');box(9,29,4,2,'a')
  box(43,25,5,2,'a');box(44,29,4,2,'a')
  ellipse(28,36,13.5,6,'w');ellipse(28,32,5.2,5,'w')
  ellipse(14,33,3.6,1.8,'p');ellipse(42,33,3.6,1.8,'p')
  for (const x of [19,37]) {
    ellipse(x,27.5,3.5,4.5,'d');box(x-2,25,3,3,'c');dot(x+1,30,'c')
  }
  box(26,31,5,2,'d');box(27,33,3,1,'d');dot(28,34,'d')
  box(27,31,3,1,'p')
  for (const f of [-1,1]){
    dot(28+f,35,'d');box(28+3*f-1,36,3,1,'d');dot(28+5*f,35,'d')
    box(28+21*f-3,32,7,1,'d');box(28+21*f-2,36,5,1,'d')
  }
  ellipse(28,48,3.6,3.6,'d');ellipse(28,48,2.65,2.65,'y')
  dot(27,47,'c');box(28,49,1,3,'d')
  box(0,53,58,5,'b');box(0,53,58,1,'d');box(0,54,58,1,'m')
  for(const x of [15,41]) {
    ellipse(x,52,6.6,4.9,'d');ellipse(x,52,5,3.6,'w')
    box(x-2,53,1,3,'d');box(x+2,53,1,3,'d')
  }
  return {width:n,height:n,data}
}

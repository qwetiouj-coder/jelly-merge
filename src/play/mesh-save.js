// Version 2 keeps the object identities used by levels, spokes and boosters.
// Replace the thousands of repeated Matter objects with small handles and
// contiguous doubles. Do not edit the live world, even during IDB.put().
const vectors = ['position','positionPrev','velocity','force','positionImpulse','constraintImpulse'];
const scalars = ['id','angle','anglePrev','angularVelocity','angularSpeed','speed','torque',
  'totalContacts','motion','sleepCounter','deltaTime','density','restitution','friction',
  'frictionStatic','frictionAir','slop','timeScale','circleRadius','area','mass',
  'inverseMass','inertia','inverseInertia'];
const linkFields = ['id','length','stiffness','rest','base','damping','angleA','angleB','angularStiffness'];
const fixed = scalars.length + vectors.length*2 + 6;

export function packMesh(data) {
  if (data.state.items.length < 10) return data;
  const particles = data.bodies.filter(b => b.jellyParticle && !b.isStatic && !b.isSleeping &&
    b.parts.length===1 && !b._original && !b.isSensor && b.sleepThreshold===60 &&
    b.collisionFilter.category===1 && b.collisionFilter.mask===0xFFFFFFFF);
  if (!particles.length) return data;
  const links = data.constraints.filter(c => c.jellyLink && !c.pointA.x && !c.pointA.y && !c.pointB.x && !c.pointB.y);
  const copies = new Map();
  // Keep the remaining graph intact, including cycles between obstacles,
  // non-particle bodies and level-specific constraints.
  function copy(value) {
    if (!value || typeof value !== 'object') return value;
    if (copies.has(value)) return copies.get(value);
    if (ArrayBuffer.isView(value)) {
      const out=value.slice();
      copies.set(value,out);
      return out;
    }
    if (Array.isArray(value)) {
      const out = new Array(value.length);
      copies.set(value,out);
      for (let i=0;i<value.length;i++) out[i]=copy(value[i]);
      return out;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new Error('Unsupported snapshot object');
    const out = Object.create(null);
    copies.set(value,out);
    for (const k of Object.keys(value)) out[k]=copy(value[k]);
    return out;
  }

  let length=0;
  for (const b of particles) {
    copies.set(b,{});
    length+=fixed+2*(b.vertices.length+b.axes.length);
  }
  for (const c of links) copies.set(c,{});
  const bodyData=new Float64Array(length), linkData=new Float64Array(links.length*linkFields.length);
  let i=0;
  for (const b of particles) {
    const h=copies.get(b);
    h.owner=copy(b.owner);
    h.render=b.render.fillStyle;
    h.vertices=b.vertices.length;
    h.axes=b.axes.length;
    for (const k of scalars) bodyData[i++]=b[k];
    for (const k of vectors) {
      bodyData[i++]=b[k].x;
      bodyData[i++]=b[k].y;
    }
    bodyData[i++]=b.constraintImpulse.angle;
    bodyData[i++]=b.collisionFilter.group;
    bodyData[i++]=b.bounds.min.x;
    bodyData[i++]=b.bounds.min.y;
    bodyData[i++]=b.bounds.max.x;
    bodyData[i++]=b.bounds.max.y;
    for (const points of [b.vertices,b.axes]) for (const v of points) {
      bodyData[i++]=v.x;
      bodyData[i++]=v.y;
    }
  }
  i=0;
  for (const c of links) {
    const h=copies.get(c);
    h.bodyA=copy(c.bodyA);
    h.bodyB=copy(c.bodyB);
    for (const k of linkFields) linkData[i++]=c[k];
  }
  const packed=copy(data);
  packed.version=2;
  packed.mesh={particles:particles.map(b=>copies.get(b)),links:links.map(c=>copies.get(c)),bodyData,linkData};
  return packed;
}

// Expand handles in place so every reference still points to the same body.
// Derived extrema are rebuilt by Bounds.update. No Matter IDs are allocated.
export function unpackMesh(data) {
  if (data?.version!==2) return data;
  const {particles,links,bodyData,linkData}=data.mesh;
  if (!(bodyData instanceof Float64Array) || !(linkData instanceof Float64Array) ||
      linkData.length!==links.length*linkFields.length) throw new Error('Invalid mesh');
  if (!Array.isArray(particles) || !Array.isArray(links) ||
      !linkData.every(Number.isFinite) || bodyData.some(Number.isNaN)) throw new Error('Invalid mesh values');
  let i=0;
  const xy=()=>({x:bodyData[i++],y:bodyData[i++]});
  for (const b of particles) {
    const {vertices,axes,render:color}=b;
    if (!Number.isInteger(vertices) || vertices<3 || vertices>64 ||
        !Number.isInteger(axes) || axes<2 || axes>vertices ||
        i+fixed+2*(vertices+axes)>bodyData.length) throw new Error('Invalid polygon');
    // Keep named stores in v2 scalar/vector order. Dynamic property writes
    // here made restored bodies much slower in the collision solver.
    b.id=bodyData[i++];
    b.angle=bodyData[i++];
    b.anglePrev=bodyData[i++];
    b.angularVelocity=bodyData[i++];
    b.angularSpeed=bodyData[i++];
    b.speed=bodyData[i++];
    b.torque=bodyData[i++];
    b.totalContacts=bodyData[i++];
    b.motion=bodyData[i++];
    b.sleepCounter=bodyData[i++];
    b.deltaTime=bodyData[i++];
    b.density=bodyData[i++];
    b.restitution=bodyData[i++];
    b.friction=bodyData[i++];
    b.frictionStatic=bodyData[i++];
    b.frictionAir=bodyData[i++];
    b.slop=bodyData[i++];
    b.timeScale=bodyData[i++];
    b.circleRadius=bodyData[i++];
    b.area=bodyData[i++];
    b.mass=bodyData[i++];
    b.inverseMass=bodyData[i++];
    b.inertia=bodyData[i++];
    b.inverseInertia=bodyData[i++];
    b.position=xy();
    b.positionPrev=xy();
    b.velocity=xy();
    b.force=xy();
    b.positionImpulse=xy();
    b.constraintImpulse=xy();
    b.constraintImpulse.angle=bodyData[i++];
    b.collisionFilter={category:1,mask:0xFFFFFFFF,group:bodyData[i++]};
    b.bounds={min:xy(),max:xy()};
    b.vertices=Array.from({length:vertices},(_,index)=>({x:bodyData[i++],y:bodyData[i++],index,body:b,isInternal:false}));
    b.axes=Array.from({length:axes},xy);
    b.type='body';
    b.label='Circle Body';
    b.parts=[b];
    b.parent=b;
    b.plugin={};
    b.jellyParticle=true;
    b.isStatic=false;
    b.isSensor=false;
    b.isSleeping=false;
    b.sleepThreshold=60;
    b.events=null;
    b.chamfer=null;
    b._original=null;
    b.render={visible:true,opacity:1,strokeStyle:'#ccc',fillStyle:color,lineWidth:0,
        sprite:{xScale:1,yScale:1,xOffset:.5,yOffset:.5}};
  }
  if (i!==bodyData.length) throw new Error('Invalid mesh length');
  i=0;
  for (const c of links) {
    for (const k of linkFields) c[k]=linkData[i++];
    Object.assign(c,{type:'constraint',label:'Constraint',jellyLink:true,plugin:{},
      pointA:{x:0,y:0},pointB:{x:0,y:0},
      render:{visible:true,lineWidth:2,strokeStyle:'#ffffff',type:'spring',anchors:true}});
  }
  delete data.mesh;
  data.version=1;
  return data;
}

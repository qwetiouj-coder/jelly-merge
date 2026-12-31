import { installVessels } from './vessels.js';
import { snowman, iceContour } from './winter.js';
import { galaxy, locationFor } from '../core/cloud.js';
import { Mode } from '../core/modes.js';
import {
  pulseLevel,
  floorY,
  ground,
  insetAt,
  launchBound,
  ledges,
  platforms,
  switchGravity,
} from '../core/rules.js';
import { PHYSICS_MS, FPS, clamp, session } from '../core/state.js';
import { FLOOR, H, L, W, viewWidth } from '../core/viewport.js';
import { Bodies, Body, Composite, Engine, optimizeContacts } from './matter.js';
import { turnGears } from './finale.js';
import { installWild } from './wild.js';
import { installJungle } from './obstacles.js';
import { createCross, rotateCross } from './cross.js';
import { wakePile } from './pile.js';

function build(preview = false) {
  const e = Engine.create({
    gravity: {
      y: session.daily ? session.daily.gravity :
        session.legacyFan
          ? 0.18
          : session.mode === Mode.MOON
            ? 0.04
            : session.mode === Mode.JUPITER
              ? 2.15
              : locationFor(session.mode) === galaxy ? .38 : 1,
    },
    positionIterations: 7,
    velocityIterations: 6,
    constraintIterations: 3,
  });
  if (!preview) optimizeContacts(e);
  const o = { isStatic: true, friction: 0, frictionStatic: 0, restitution: 0.18 };
  if (session.vessels) installVessels(e.world,o);
  else Composite.add(e.world,
    session.mode === Mode.SLOPE
      ? Bodies.rectangle(171.12, ground(180) + 28.655, viewWidth + 100, 60, {
          ...o,
          angle: Math.atan(0.31),
        })
      : Bodies.rectangle(W / 2, floorY() + 30, viewWidth, 60, { ...o, mat: true }));
  Composite.add(e.world, [
    Bodies.rectangle(L - 20, H / 2, 40, H * 2, o),
    Bodies.rectangle(W - L + 20, H / 2, 40, H * 2, o),
  ]);
  if (session.puzzle) return e;
  if (session.mode === Mode.CHRISTMAS) {
    const points = iceContour();
    const rim = [ {x:points[0].x,y:70}, ...points, {x:points.at(-1).x,y:70} ];
    for (let i=1;i<rim.length;i++) {
      const a=rim[i-1], b=rim[i], dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy);
      const wall = Bodies.rectangle((a.x+b.x)/2-12*dy/len,(a.y+b.y)/2+12*dx/len,
        len+4,24,{...o,angle:Math.atan2(dy,dx),iceWall:true});
      wall.friction = wall.frictionStatic = 0;
      wall.restitution = .38;
      Composite.add(e.world,wall);
    }
  }
  if (session.winter?.man) {
    for (const [x,y,r] of snowman) Composite.add(e.world, Bodies.circle(x,floorY()+y,r,{...o, restitution:.52, snowman:true, offsetY:y}));
  }
  if (session.mode === Mode.DIVIDER) Composite.add(e.world, Bodies.rectangle(180, H / 2, 10, H * 2, o));
  if (session.mode === Mode.GRAVITY) switchGravity(e, session.shots + Number(preview));
  if (session.mode === Mode.LEDGES)
    for (const [x, y, w, h] of ledges)
      Composite.add(e.world, Bodies.rectangle(x + w / 2, y + h / 2, w, h, o));
  if (session.mode === Mode.CROSS) {
    const a = preview ? session.engine.rotor[0].angle : 0;
    e.rotor = createCross(o, a);
    Composite.add(e.world, e.rotor);
  }
  if (session.mode >= Mode.HOURGLASS && session.mode <= Mode.CURSE) installJungle(e, o, preview);
  if (session.mode >= Mode.GEYSER && session.mode <= Mode.CURSE) installWild(e, o, preview);
  installMotion(e, o, preview);
  if (
    [
      Mode.FAN,
      Mode.TRAMPOLINE,
      Mode.MOON,
      Mode.DIVIDER,
      Mode.GRAVITY,
      Mode.BUBBLE,
      Mode.MOVING_LEDGES,
      Mode.VESSELS,
      Mode.PULSE,
      Mode.FLOAT,
    ].includes(session.mode) || session.daily || session.winter || locationFor(session.mode) === galaxy
  )
    Composite.add(e.world, Bodies.rectangle(180, 45, viewWidth, 60, o));
  return e;
}

function installMotion(e, o, preview) {
  if (session.mode === Mode.MOVING_LEDGES) {
    e.shelves = platforms(session.elapsed).map(([x, y, w, h]) =>
      Bodies.rectangle(x + w / 2, y + h / 2, w, h, { ...o, chamfer: { radius: 5 } }),
    );
    Composite.add(e.world, e.shelves);
  }
  if (pulseLevel()) e.sides = e.world.bodies.slice(1, 3);
  if (session.mode === Mode.BUBBLE && session.bubble && preview) {
    e.float = Bodies.circle(session.bubble.position.x, session.bubble.position.y, 36, o);
    Composite.add(e.world, e.float);
  }
}
function motion(e, s) {
  if (e.shelves)
    platforms(s).forEach(([x, y, w, h], i) =>
      Body.setPosition(e.shelves[i], { x: x + w / 2, y: y + h / 2 }, true),
    );
  if (e.sides)
    e.sides.forEach((side, i) =>
      Body.setPosition(side, { x: i ? W - L + 20 - insetAt(s) : L - 20 + insetAt(s), y: H / 2 }, true),
    );
  if (e.float) {
    const b = e.float;
    Body.setPosition(b, { x: b.position.x, y: b.position.y - 1.42 }, true);
    if (b.position.y < 120) {
      Composite.remove(e.world, b);
      e.float = null;
      if (e === session.engine) {
        session.bubble = null;
      }
    }
  }
}
function updateMotion() {
  session.elapsed += 1 / FPS;
  if (session.mode === Mode.BUBBLE && session.elapsed >= session.nextBubble) {
    session.nextBubble = session.elapsed + 7 + Math.random() * 2;
    session.bubble = session.engine.float = Bodies.circle(66 + Math.random() * 228, FLOOR + 38, 36, {
      isStatic: true,
      friction: 0,
      restitution: 0.45,
    });
    Composite.add(session.engine.world, session.bubble);
    wakePile();
  }
  if (pulseLevel() && session.current) {
    const bound = launchBound(session.current);
    session.current.x = clamp(session.current.x, bound, W - bound);
  }
}

function stepWorld(engine, seconds) {
  motion(engine, seconds);
  if (engine.wild?.gears) turnGears(engine.wild.gears);
  if (engine.rotor) rotateCross(engine);
  Engine.update(engine, PHYSICS_MS);
}

export { build, stepWorld, updateMotion };

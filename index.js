// main.js
import * as THREE from "three";
import { OrbitControls } from "jsm/controls/OrbitControls.js";
import spline from "./spline.js";
import { EffectComposer } from "jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "jsm/postprocessing/UnrealBloomPass.js";
import * as CANNON from "https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js";


//HUD
const hud = document.getElementById("gameOver")


const message = document.getElementById("message");

const scoreDisplay = document.getElementById("score");
const restartBtn = document.getElementById("restartBtn");
restartBtn.addEventListener("click", () => {
  if (gameOver) {
    resetGame();
  }
});




const colorArray = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff];

const w = window.innerWidth;
const h = window.innerHeight;

// THREE BASICS
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.3);

const camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(w, h);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 

// Optional: keep controls for debugging, but disabled for gameplay
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.03;
controls.enabled = false; // IMPORTANT: game controls instead

// POST PROCESSING
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 1.5, 0.4, 100);
bloomPass.threshold = 0.002;
bloomPass.strength = 3.5;
bloomPass.radius = 0;
const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// TUBE GEOMETRY FROM SPLINE
const points = spline.getPoints(100);
const geometry = new THREE.BufferGeometry().setFromPoints(points);
const material = new THREE.LineBasicMaterial({ color: 0xff0000 });
const line = new THREE.Line(geometry, material); // not added, just exists

// Tube (center path)
const tubeRadius = 0.65;
const tubeSegments = 222;
const tubeGeo = new THREE.TubeGeometry(spline, tubeSegments, tubeRadius, 16, true);

// Neon edges
const Tcolor = 0xff0000;
const edges = new THREE.EdgesGeometry(tubeGeo, 0.2);
const lineMat = new THREE.LineBasicMaterial({ color: Tcolor });
const tubeLines = new THREE.LineSegments(edges, lineMat);
scene.add(tubeLines);


// PHYSICS (CANNON)
const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, 0, 0), // we're in "space", no gravity
});
world.broadphase = new CANNON.NaiveBroadphase();
world.solver.iterations = 10;

// Player "body" (just for collision detection)
const playerRadius = 0.2;
const playerShape = new CANNON.Sphere(playerRadius);
const playerBody = new CANNON.Body({
  mass: 1,
  position: new CANNON.Vec3(0, 0, 0),
  shape: playerShape,
});
world.addBody(playerBody);

// Obstacles – visual + physics
const numBoxes = 55;
const size = 0.075;
const boxGeo = new THREE.BoxGeometry(size, size, size);

const obstacleBodies = [];
const obstacleMeshes = [];

for (let i = 0; i < numBoxes; i += 1) {
  const boxMat = new THREE.MeshBasicMaterial({
    color: 0xffff00,
    wireframe: true,
  });

  const box = new THREE.Mesh(boxGeo, boxMat);
  const p = (i / numBoxes + Math.random() * 0.1) % 1;
  const pos = tubeGeo.parameters.path.getPointAt(p);

  // Random slight offset from tube center
  pos.x += Math.random() - 0.4;
  pos.z += Math.random() - 0.4;

  box.position.copy(pos);

  const rote = new THREE.Vector3(
    Math.random() * Math.PI,
    Math.random() * Math.PI,
    Math.random() * Math.PI
  );
  box.rotation.set(rote.x, rote.y, rote.z);

  // Colored line edges for neon feel
  const edges = new THREE.EdgesGeometry(boxGeo, 0.2);
  const color = new THREE.Color().setHSL(0.7 - p, 1, 0.5);
  const lineMat = new THREE.LineBasicMaterial({ color });
  const boxLines = new THREE.LineSegments(edges, lineMat);
  boxLines.position.copy(pos);
  boxLines.rotation.set(rote.x, rote.y, rote.z);

  scene.add(boxLines);
  obstacleMeshes.push(boxLines);

  // Physics body for collision
  const half = size / 2;
  const shape = new CANNON.Box(new CANNON.Vec3(half, half, half));
  const body = new CANNON.Body({
    mass: 0, // static
    position: new CANNON.Vec3(pos.x, pos.y, pos.z),
    shape,
  });
  world.addBody(body);
  obstacleBodies.push(body);
}

// GAME STATE
const clock = new THREE.Clock();
let elapsedMs = 0;
let speedMultiplier = 1.5;

let moveSpeed = 0.8; 
let offsetX = 0; 
let offsetY = 0;
const maxOffset = tubeRadius * 0.7; 

const keys = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let gameOver = false;
let score = 0;
let highScore = 0;

//MOBILE CONTROLS
const btnUp = document.getElementById("btnUp");
const btnLeft = document.getElementById("btnLeft");
const btnDown = document.getElementById("btnDown");
const btnRight = document.getElementById("btnRight");

function bindButtonToKey(button, keyName) {
  if (!button) return;
  const onDown = (e) => { e.preventDefault(); keys[keyName] = true; };
  const onUp = (e) => { e.preventDefault(); keys[keyName] = false; };

  button.addEventListener("touchstart", onDown, { passive: false });
  button.addEventListener("touchend", onUp, { passive: false });
  button.addEventListener("touchcancel", onUp, { passive: false });

  button.addEventListener("mousedown", onDown);
  window.addEventListener("mouseup", onUp);
}

bindButtonToKey(btnUp, "w");
bindButtonToKey(btnLeft, "a");
bindButtonToKey(btnDown, "s");
bindButtonToKey(btnRight, "d");




// INPUT HANDLERS
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "w") keys.w = true;
  if (key === "a") keys.a = true;
  if (key === "s") keys.s = true;
  if (key === "d") keys.d = true;
});

window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key === "w") keys.w = false;
  if (key === "a") keys.a = false;
  if (key === "s") keys.s = false;
  if (key === "d") keys.d = false;
});



// UPDATE CAMERA
let looptime;
let loopcompete
function updateCameraPath(timeMs) {
  const time = timeMs * 0.1;
  looptime = 8 * 1000;
 loopcompete = (looptime/speedMultiplier)
  const p = (time % looptime) / looptime;

  const pos = tubeGeo.parameters.path.getPointAt(p);
  const lookAt = tubeGeo.parameters.path.getPointAt((p + 0.03) % 1);

  // Base position on tube
  camera.position.copy(pos);
  camera.lookAt(lookAt);

  return { pos, lookAt };
}

function applyPlayerOffset(pos, lookAt, delta) {

  const forward = new THREE.Vector3().subVectors(lookAt, pos).normalize();
  const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
  const up = new THREE.Vector3().copy(camera.up).normalize();

  // WASD controls: lateral inside tube
  if (keys.a) offsetX -= moveSpeed * delta;
  if (keys.d) offsetX += moveSpeed * delta;
  if (keys.w) offsetY += moveSpeed * delta;
  if (keys.s) offsetY -= moveSpeed * delta;

  // Clamp inside tube radius
  const len = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
  if (len > maxOffset) {
    const factor = maxOffset / len;
    offsetX *= factor;
    offsetY *= factor;
  }


  const offsetVec = new THREE.Vector3()
    .addScaledVector(right, offsetX)
    .addScaledVector(up, offsetY);

  camera.position.add(offsetVec);
}

// COLLISION 
playerBody.addEventListener("collide", (e) => {
  if (!gameOver) {
    gameOver = true;
    hud.style.display = "block";
    highScore = Math.max(highScore, score);
    message.innerText = "GAME OVER";
  }
});

function resetGame() {
  gameOver = false;
  offsetX = 0;
  moveSpeed = 0.8;
  speedMultiplier = 1.5
  offsetY = 0;
  elapsedMs = 0;
  score = 0;
  hud.style.display = "none";
}

let loopElasped = 0;
const loopDone = () => {    
// moveSpeed = moveSpeed + 0.1
loopElasped=0
moveSpeed += 0.1
speedMultiplier += 0.3
loopcompete = (looptime/speedMultiplier)
tubeLines.material.color.set(colorArray[Math.floor(Math.random()*colorArray.length)]);

}

// ANIMATION LOOP
function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

  if (!gameOver) {
    elapsedMs += delta * 1000 * speedMultiplier;
    score += delta * 10; 
  }


  const { pos, lookAt } = updateCameraPath(elapsedMs);
  applyPlayerOffset(pos, lookAt, delta);
  loopElasped += delta * 1000 * speedMultiplier;
   if (Math.floor(loopElasped)>Math.floor(loopcompete * (speedMultiplier*2))){loopDone()}

  // Sync player body with camera for collision detection
  playerBody.position.set(
    camera.position.x,
    camera.position.y,
    camera.position.z
  );

  // Step physics
  world.step(1 / 60, delta, 3);

  // HUD
  scoreDisplay.innerText = `Score: ${score.toFixed(1)}  |  High Score: ${highScore.toFixed(
    1
  )}`;

  composer.render(scene, camera);
  controls.update();
}

animate();

// RESIZE
function handleWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", handleWindowResize, false);

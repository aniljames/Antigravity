import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ---- SCENE, CAMERA, RENDERING SETUP ----
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
// Deep Navy / Slate background with matching fog
scene.background = new THREE.Color(0x030A14);
scene.fog = new THREE.FogExp2(0x030A14, 0.05);

// Perspective Camera Setup
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.5, 9); // Pulled back slightly for full drone view

// WebGL Renderer (PBR, Shadows, Anti-aliasing)
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Soft tone mapping for cinematic lighting
renderer.toneMapping = THREE.ACESFilmicToneMapping; 
container.appendChild(renderer.domElement);

// CSS2D Renderer for HTML Overlays attached to 3D coords
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0px';
labelRenderer.domElement.style.pointerEvents = 'none'; // allows passing clicks through to WebGL canvas
container.appendChild(labelRenderer.domElement);

// ---- LIGHTING (Quantum Lab Profile) ----
// Dark ambient
const ambientLight = new THREE.AmbientLight(0x1a2639, 1.0);
scene.add(ambientLight);

// Primary Top-down Spotlight (White/Neutral)
const topLight = new THREE.SpotLight(0xffffff, 120);
topLight.position.set(0, 8, 2);
topLight.angle = Math.PI / 5;
topLight.penumbra = 0.8;
topLight.castShadow = true;
// High-res shadows
topLight.shadow.mapSize.width = 1024;
topLight.shadow.mapSize.height = 1024;
scene.add(topLight);

// Cyan Rim Light (Electric Cyan)
const rimLight = new THREE.PointLight(0x00E5FF, 180, 20);
rimLight.position.set(-5, 1, -5);
scene.add(rimLight);

// Secondary Deep Slate Rim Light
const rimLight2 = new THREE.PointLight(0x4a6582, 100, 20);
rimLight2.position.set(5, -2, -5);
scene.add(rimLight2);

const frontFillLight = new THREE.PointLight(0x223344, 40, 15);
frontFillLight.position.set(0, 0, 5);
scene.add(frontFillLight);


// ---- DRONE CONSTRUCTION (Procedural Buster-VI Structure) ----
const droneGroup = new THREE.Group();
scene.add(droneGroup);

// PBR Materials
const bodyMat = new THREE.MeshStandardMaterial({ 
    color: 0x1a1e29, // dark grey/navy
    roughness: 0.6, 
    metalness: 0.8 
});
const carbonMat = new THREE.MeshStandardMaterial({ 
    color: 0x080808, 
    roughness: 0.8, 
    metalness: 0.3 
});
const armorPanelMat = new THREE.MeshStandardMaterial({ 
    color: 0x242a38, 
    roughness: 0.4, 
    metalness: 0.9 
});

// Glowing Material 
const cyanGlowMat = new THREE.MeshStandardMaterial({ 
    color: 0x222222, 
    emissive: 0x00E5FF, 
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 1.0
});

const interactableParts = [];
const originalPositions = new Map();

// Generate Core Body
const coreGroup = new THREE.Group();

const coreGeo = new THREE.BoxGeometry(2, 1.2, 3);
const core = new THREE.Mesh(coreGeo, bodyMat);
core.castShadow = true;
core.receiveShadow = true;
coreGroup.add(core);

const topArmorGeo = new THREE.BoxGeometry(1.6, 0.2, 2.6);
const topArmor = new THREE.Mesh(topArmorGeo, armorPanelMat);
topArmor.position.y = 0.7;
topArmor.castShadow = true;
coreGroup.add(topArmor);

const bottomArmorGeo = new THREE.BoxGeometry(1.4, 0.2, 2.4);
const bottomArmor = new THREE.Mesh(bottomArmorGeo, carbonMat);
bottomArmor.position.y = -0.7;
coreGroup.add(bottomArmor);

droneGroup.add(coreGroup);

// Detachable Front Eye/Lens
const lensGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 32);
lensGeo.rotateX(Math.PI / 2);
const lens = new THREE.Mesh(lensGeo, cyanGlowMat.clone());
lens.position.set(0, 0, 1.6);
lens.userData.isHoverable = true;
lens.userData.hoverOffset = new THREE.Vector3(0, 0, 0.8); // Z pop out
droneGroup.add(lens);
interactableParts.push(lens);
originalPositions.set(lens, lens.position.clone());

// Factory for Rotors
function createRotor(x, z, labelRot) {
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(x, 0, z);
    
    // Arm sticking out
    const armGeo = new THREE.BoxGeometry(1.2, 0.1, 0.3);
    const arm = new THREE.Mesh(armGeo, carbonMat);
    // Shift so pivoting is at origin relative to body
    arm.position.x = x > 0 ? -0.3 : 0.3;
    rotorGroup.add(arm);

    // Motor Hub
    const hubGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.5, 16);
    const hub = new THREE.Mesh(hubGeo, armorPanelMat);
    hub.castShadow = true;
    rotorGroup.add(hub);

    // Spinning Propeller visual (Torus representing rapid blade spin)
    const propGeo = new THREE.TorusGeometry(0.7, 0.04, 8, 32);
    propGeo.rotateX(Math.PI / 2);
    const prop = new THREE.Mesh(propGeo, cyanGlowMat.clone());
    prop.position.y = 0.25;
    rotorGroup.add(prop);

    // Interaction Hitbox (Invisible cylinder enveloping rotor)
    const boundingBoxGeo = new THREE.CylinderGeometry(0.9, 0.9, 1.2, 16);
    const hitbox = new THREE.Mesh(boundingBoxGeo, new THREE.MeshBasicMaterial({visible: false}));
    hitbox.userData.isHoverable = true;
    hitbox.userData.targetGroup = rotorGroup;
    hitbox.userData.hoverOffset = new THREE.Vector3(x > 0 ? 0.6 : -0.6, 0.3, z > 0 ? 0.6 : -0.6);
    rotorGroup.add(hitbox);
    
    // Remember original pos for snapping back
    originalPositions.set(rotorGroup, rotorGroup.position.clone());
    interactableParts.push(hitbox);
    
    droneGroup.add(rotorGroup);
    return prop; // We spin this in animation loop
}

const props = [];
props.push(createRotor(1.8,  1.5)); // Front Right
props.push(createRotor(-1.8, 1.5)); // Front Left
props.push(createRotor(1.8, -1.5)); // Back Right
props.push(createRotor(-1.8,-1.5)); // Back Left

// ---- FLOATING UI TETHERS (DATA CABLES) ----
const tethers = [];
const lineMat = new THREE.LineBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.4 });

function createTether(labelStr, tetherTargetWorldPos) {
    const div = document.createElement('div');
    div.className = 'floating-label';
    div.textContent = labelStr;
    const label = new CSS2DObject(div);
    label.position.copy(tetherTargetWorldPos);
    scene.add(label);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0), tetherTargetWorldPos]);
    const line = new THREE.Line(lineGeo, lineMat);
    scene.add(line);

    tethers.push({ label, line, baseTarget: tetherTargetWorldPos });
}

// Spread out navigation points
createTether("SYSTEMS", new THREE.Vector3(4, 2.5, 0));
createTether("PAYLOAD", new THREE.Vector3(-4.5, -1.5, 2));
createTether("TELEMETRY", new THREE.Vector3(3.5, -2.5, -3));
createTether("REACTOR", new THREE.Vector3(-3, 3, -2));


// ---- DEBRIS (DIGITAL DUST / BOLTS) ----
const debrisCount = 300;
const debrisGeo = new THREE.TetrahedronGeometry(0.04);
const debrisMat = new THREE.MeshStandardMaterial({ 
    color: 0x00E5FF, 
    emissive: 0x00E5FF, 
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.8
});
const debrisInstanced = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);

const dummy = new THREE.Object3D();
const debrisData = [];

for(let i=0; i<debrisCount; i++) {
    // Spread in a large volume around the drone
    const p = new THREE.Vector3(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 15,
        (Math.random() - 0.5) * 15 - 2
    );
    debrisData.push({
        velocity: new THREE.Vector3((Math.random()-0.5)*0.01, (Math.random()-0.5)*0.01, (Math.random()-0.5)*0.01),
        originalPos: p.clone(),
        currentPos: p.clone(),
        rotSpeed: new THREE.Vector3(Math.random()*0.05, Math.random()*0.05, Math.random()*0.05)
    });
    
    dummy.position.copy(p);
    dummy.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, 0);
    dummy.updateMatrix();
    debrisInstanced.setMatrixAt(i, dummy.matrix);
}
scene.add(debrisInstanced);


// ---- PHYSICS & INTERACTION STATE ----
const mouse = new THREE.Vector2();
const targetDroneRotation = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();

window.addEventListener('mousemove', (e) => {
    // Normalize mouse coords (-1 to +1)
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    
    // Mapping mouse movement to drone rotation limits (e.g. max ~28 degrees rotation)
    targetDroneRotation.x = mouse.y * 0.5;
    targetDroneRotation.y = mouse.x * 0.5;
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- CORE ANIMATION LOOP ----
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    // 1. Anti-Gravity Float Loop: y = A * sin(bt + c)
    // The prompt specified +/- 15px logic, manifested in 3D WebGL units
    droneGroup.position.y = Math.sin(time * 1.5) * 0.4;
    
    // Gentle tilting "bob"
    const baseTiltZ = Math.sin(time * 0.9) * 0.08;

    // 2. Reactive Drifting (Lerping to looking at cursor)
    // Interpolate current rotation smoothly to target rotation
    droneGroup.rotation.x += (targetDroneRotation.x - droneGroup.rotation.x) * 0.05;
    droneGroup.rotation.y += (targetDroneRotation.y - droneGroup.rotation.y) * 0.05;
    droneGroup.rotation.z = baseTiltZ; // Natural stabilizing roll

    // Spin propellers fast
    props.forEach(p => p.rotation.z += 0.4);

    // 3. Magnetic Hover & Detachment (Raycasting)
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(interactableParts);
    let hoveringSomething = false;
    
    interactableParts.forEach(hitbox => {
        const targetObj = hitbox.userData.targetGroup || hitbox;
        const origPos = originalPositions.get(targetObj);
        
        // Find the glowing mesh to boost emission (lens or prop)
        let emissiveMesh = targetObj === lens ? targetObj : targetObj.children[2]; 

        if (intersects.length > 0 && intersects[0].object === hitbox) {
            hoveringSomething = true;
            // Breach gravity field: Push outwards
            const targetPos = origPos.clone().add(hitbox.userData.hoverOffset);
            targetObj.position.lerp(targetPos, 0.1);
            // Boost glow
            emissiveMesh.material.emissiveIntensity = THREE.MathUtils.lerp(emissiveMesh.material.emissiveIntensity, 3.0, 0.1);
        } else {
            // Restore magnetic lock
            targetObj.position.lerp(origPos, 0.08);
            emissiveMesh.material.emissiveIntensity = THREE.MathUtils.lerp(emissiveMesh.material.emissiveIntensity, 0.8, 0.05);
        }
    });

    document.body.style.cursor = hoveringSomething ? 'crosshair' : 'default';

    // 4. Elastic Data Cables (Tethers to UI)
    const droneWorldPos = new THREE.Vector3();
    droneGroup.getWorldPosition(droneWorldPos); // Base zero usually, but we include it for completeness
    
    tethers.forEach(t => {
        // Wobble the label target position mimicking floating UI
        t.label.position.y = t.baseTarget.y + Math.sin(time * 2 + t.baseTarget.x) * 0.3;
        
        // Update line path from Drone Core to the Label
        const positions = t.line.geometry.attributes.position.array;
        
        // Cable Start: offset a bit so it doesn't clip the center point perfectly
        positions[0] = droneGroup.position.x;
        positions[1] = droneGroup.position.y;
        positions[2] = droneGroup.position.z;
        
        // Cable End: Label's floating position
        positions[3] = t.label.position.x;
        positions[4] = t.label.position.y;
        positions[5] = t.label.position.z;
        
        t.line.geometry.attributes.position.needsUpdate = true;
    });

    // 5. Debris Physics (Repulsion from cursor)
    // Project mouse 2D into 3D world space at the Drone's Z-depth (0)
    const rayDir = new THREE.Vector3(mouse.x, mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const distanceToPlane = -camera.position.z / rayDir.z;
    const mouseWorldPos = camera.position.clone().add(rayDir.multiplyScalar(distanceToPlane));

    for(let i=0; i<debrisCount; i++) {
        const d = debrisData[i];
        
        // Base passive drift loop
        d.currentPos.add(d.velocity);
        
        // Simple bounding box reset logic
        if(d.currentPos.distanceTo(d.originalPos) > 3) {
            d.currentPos.lerp(d.originalPos, 0.02);
        }

        // Apply mouse repulsion force (Inverse square-ish)
        const dist = d.currentPos.distanceTo(mouseWorldPos);
        const repelRadius = 4.0;
        if (dist < repelRadius) {
            const repelDir = d.currentPos.clone().sub(mouseWorldPos).normalize();
            // push intensity increases as dist gets smaller
            const force = (repelRadius - dist) * 0.1; 
            d.currentPos.add(repelDir.multiplyScalar(force));
        }

        dummy.position.copy(d.currentPos);
        dummy.rotation.x += d.rotSpeed.x;
        dummy.rotation.y += d.rotSpeed.y;
        dummy.rotation.z += d.rotSpeed.z;
        dummy.updateMatrix();
        
        debrisInstanced.setMatrixAt(i, dummy.matrix);
    }
    debrisInstanced.instanceMatrix.needsUpdate = true;

    // Render Calls
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
}

// Start simulation
animate();

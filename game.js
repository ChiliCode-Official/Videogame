// Leonardo Vance: Venture Ventures - Motor de Juego 3D y Lógica Económica
// Desarrollado con Three.js y Web Audio API

// --- PARÁMETROS Y ESTADO GLOBAL ---
const game = {
  // Estado económico
  liquidez: 500, // Capital inicial
  ips: 0,        // Ingresos Pasivos por Segundo
  netWorth: 500, // Valor Neto total (Liquidez + Valor de Inmuebles)
  won: false,
  
  // Físicas del jugador
  player: {
    mesh: null,
    width: 1.2,
    height: 2.2,
    depth: 0.8,
    position: new THREE.Vector3(0, 5, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    speed: 15,
    jumpForce: 14,
    gravity: 32,
    onGround: false,
    doubleJumpAvailable: true,
    dashCooldown: false,
    dashDuration: 0,
    dashDir: new THREE.Vector3(),
    rotation: 0,
    // Estados de animación
    animTime: 0,
    isThrowing: false,
    throwAnimTimer: 0,
    isHurt: false,
    hurtTimer: 0
  },
  
  // Cámara
  camera: {
    distance: 12,
    height: 5,
    pitch: -0.2, // Rotación arriba/abajo
    yaw: 0       // Rotación izquierda/derecha
  },
  
  // Elementos interactivos
  briefcase: {
    mesh: null,
    active: false,
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    owner: null,
    returning: false,
    speed: 35,
    spin: 0
  },
  
  platforms: [],
  coins: [],
  enemies: [],
  nodes: [],
  particles: [],
  
  // Entrada
  keys: {},
  mouse: {
    sensitivity: 0.0025,
    locked: false
  },
  touch: {
    active: false,
    joystickActive: false,
    joystickTouchId: null,
    joyStart: { x: 0, y: 0 },
    joyDelta: { x: 0, y: 0 },
    camTouchId: null,
    camStart: { x: 0, y: 0 }
  },
  
  // Sonido
  audio: null,
  
  // Referencias DOM
  dom: {
    container: null,
    liquidez: null,
    ips: null,
    netWorth: null,
    soundBtn: null,
    resetBtn: null,
    contextPrompt: null,
    contextTitle: null,
    contextDesc: null,
    menuScreen: null,
    startBtn: null,
    victoryScreen: null,
    restartBtn: null,
    notifications: null
  }
};

// --- SINTETIZADOR DE AUDIO WEB AUDIO API ---
class WebAudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.musicNode = null;
    this.sequencerTimer = null;
    this.beatIndex = 0;
    
    // Escala pentatónica para música dinámica (La menor / Do mayor)
    this.scale = [220, 246.94, 261.63, 293.66, 329.63, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25];
    this.chords = [
      [220, 261.63, 329.63], // Am
      [261.63, 329.63, 392.00], // C
      [293.66, 349.23, 440.00], // Dm
      [196.00, 246.94, 293.66]  // G
    ];
  }

  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.muted = false;
      this.startSequencer();
    } catch (e) {
      console.warn("Fallo al inicializar Web Audio API:", e);
    }
  }

  toggle() {
    if (!this.ctx) {
      this.init();
      return !this.muted;
    }
    if (this.muted) {
      this.ctx.resume();
      this.muted = false;
      this.startSequencer();
    } else {
      this.muted = true;
      this.stopSequencer();
    }
    return !this.muted;
  }

  // Sintetizar Efecto de Sonido
  playSFX(type) {
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    
    if (type === 'jump') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      
      osc.start(now);
      osc.stop(now + 0.15);
    } 
    else if (type === 'collect') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.08);
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
      
      osc.start(now);
      osc.stop(now + 0.2);
    }
    else if (type === 'throw') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.2);
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
      
      osc.start(now);
      osc.stop(now + 0.25);
    }
    else if (type === 'hit') {
      // Ruido para golpe/auditoría
      const bufferSize = this.ctx.sampleRate * 0.15;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      
      noise.start(now);
      noise.stop(now + 0.15);
    }
    else if (type === 'build') {
      // Arpegio corporativo ascendente
      const notes = [261.63, 329.63, 392.00, 523.25]; // Do Mayor
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'triangle';
        osc.frequency.value = freq;
        
        const start = now + idx * 0.08;
        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(0.1, start);
        gain.gain.linearRampToValueAtTime(0.01, start + 0.2);
        
        osc.start(start);
        osc.stop(start + 0.2);
      });
    }
    else if (type === 'win') {
      // Fanfarria triunfal mayor
      const fanfarria = [523.25, 659.25, 783.99, 1046.50];
      fanfarria.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sine';
        osc.frequency.value = freq;
        
        const start = now + idx * 0.12;
        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(0.15, start);
        gain.gain.linearRampToValueAtTime(0.01, start + 0.6);
        
        osc.start(start);
        osc.stop(start + 0.6);
      });
    }
    else if (type === 'error') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.setValueAtTime(100, now + 0.1);
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
      
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  // Secuenciador de música generativa (Synthwave/Lo-Fi)
  startSequencer() {
    this.stopSequencer();
    
    // Velocidad del beat cambia según la riqueza del jugador (IPS)
    const baseBPM = 110;
    const speedUp = Math.min(40, game.ips / 5000); // Máximo 40 BPM más
    const currentBPM = baseBPM + speedUp;
    const stepDuration = 60 / currentBPM / 2; // 8vo de nota
    
    const playStep = () => {
      if (this.muted) return;
      
      const now = this.ctx.currentTime;
      const step = this.beatIndex % 16;
      const chordIdx = Math.floor(this.beatIndex / 16) % this.chords.length;
      const currentChord = this.chords[chordIdx];
      
      // 1. Sintetizador de Bajo (Línea de Bajo Synthwave constante)
      if (step % 2 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        
        bassOsc.type = 'sawtooth';
        // Toca la raíz del acorde, octava baja
        const baseFreq = currentChord[0] / 2;
        bassOsc.frequency.setValueAtTime(baseFreq, now);
        
        // Efecto retro de portamento/filtro rápido
        bassGain.gain.setValueAtTime(0.06, now);
        bassGain.gain.linearRampToValueAtTime(0.01, now + stepDuration * 1.5);
        
        bassOsc.start(now);
        bassOsc.stop(now + stepDuration * 1.5);
      }
      
      // 2. Chapa/Platillo Retro (High-Hat en contra-tiempo)
      if (step % 4 === 2) {
        const hhBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.03, this.ctx.sampleRate);
        const hhData = hhBuffer.getChannelData(0);
        for (let i = 0; i < hhData.length; i++) hhData[i] = Math.random() * 2 - 1;
        
        const hhSource = this.ctx.createBufferSource();
        hhSource.buffer = hhBuffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 8000;
        
        const hhGain = this.ctx.createGain();
        hhGain.gain.setValueAtTime(0.02, now);
        hhGain.gain.linearRampToValueAtTime(0.001, now + 0.03);
        
        hhSource.connect(filter);
        filter.connect(hhGain);
        hhGain.connect(this.ctx.destination);
        
        hhSource.start(now);
        hhSource.stop(now + 0.03);
      }
      
      // 3. Melodía Dinámica (Solo si el jugador tiene ingresos pasivos interesantes)
      if (game.ips > 0 && (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14)) {
        // Probabilidad de nota melódica basada en el IPS
        if (Math.random() < 0.7) {
          const melOsc = this.ctx.createOscillator();
          const melGain = this.ctx.createGain();
          melOsc.connect(melGain);
          melGain.connect(this.ctx.destination);
          
          melOsc.type = 'sine';
          // Elige una nota de la escala pentatónica en la octava del acorde
          const randomNoteIdx = Math.floor(Math.random() * currentChord.length);
          const freq = currentChord[randomNoteIdx] * 2; // Octava superior
          
          melOsc.frequency.setValueAtTime(freq, now);
          
          melGain.gain.setValueAtTime(0.03, now);
          melGain.gain.exponentialRampToValueAtTime(0.001, now + stepDuration * 2);
          
          melOsc.start(now);
          melOsc.stop(now + stepDuration * 2);
        }
      }
      
      this.beatIndex++;
      
      // Programar la siguiente nota dinámicamente según el tempo actual
      const nextBPM = baseBPM + Math.min(40, game.ips / 5000);
      const nextStepDuration = 60 / nextBPM / 2;
      this.sequencerTimer = setTimeout(playStep, nextStepDuration * 1000);
    };
    
    playStep();
  }

  stopSequencer() {
    if (this.sequencerTimer) {
      clearTimeout(this.sequencerTimer);
      this.sequencerTimer = null;
    }
  }
}

// --- CONFIGURACIÓN E INICIALIZACIÓN 3D ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050c18);
// Neblina lujosa corporativa
scene.fog = new THREE.FogExp2(0x050c18, 0.015);

// Renderizador
let renderer;
function init3D() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  
  game.dom.container.appendChild(renderer.domElement);
  
  // Iluminación
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambientLight);
  
  // Sol dorado direccional (Sombras)
  const sunLight = new THREE.DirectionalLight(0xffd700, 1.2);
  sunLight.position.set(30, 60, 30);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 200;
  
  const d = 80;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  
  // Luces de neón puntuales
  const cityLight1 = new THREE.PointLight(0x00aaff, 1.5, 60);
  cityLight1.position.set(-20, 10, -50);
  scene.add(cityLight1);
  
  const cityLight2 = new THREE.PointLight(0xff00bb, 1.5, 60);
  cityLight2.position.set(20, -5, -60);
  scene.add(cityLight2);
  
  // Crear partículas del cielo
  createSkyParticles();
}

// Generación de partículas del mercado en el cielo
function createSkyParticles() {
  const count = 300;
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  
  for (let i = 0; i < count; i++) {
    // Dispersos por el cielo
    positions[i * 3] = (Math.random() - 0.5) * 300;
    positions[i * 3 + 1] = Math.random() * 80 - 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 300;
    
    // Verde neón, oro o azul cian
    const rand = Math.random();
    if (rand < 0.4) {
      colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.84; colors[i * 3 + 2] = 0; // Oro
    } else if (rand < 0.7) {
      colors[i * 3] = 0.22; colors[i * 3 + 1] = 1.0; colors[i * 3 + 2] = 0.08; // Verde
    } else {
      colors[i * 3] = 0; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 1.0; // Azul cian
    }
  }
  
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  const mat = new THREE.PointsMaterial({
    size: 0.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending
  });
  
  const pts = new THREE.Points(geom, mat);
  scene.add(pts);
}

// --- CREACIÓN DEL MODELO DE PERSONAJE: LEONARDO VANCE ---
function createLeonardoVance() {
  const group = new THREE.Group();
  
  // Materiales premium
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x0A192F, roughness: 0.5 }); // Traje sutil
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.8, roughness: 0.1 }); // Oro
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.9 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0xFF2E93, roughness: 0.8 }); // Corbata rosa/roja neón
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFE0BD, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2A1508, roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.9 });
  
  // Torso / Saco del Traje
  const torsoGeom = new THREE.BoxGeometry(1.0, 1.2, 0.6);
  const torso = new THREE.Mesh(torsoGeom, suitMat);
  torso.position.y = 1.2;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);
  
  // Camisa (cuello visible)
  const shirtGeom = new THREE.BoxGeometry(0.4, 0.4, 0.1);
  const shirt = new THREE.Mesh(shirtGeom, shirtMat);
  shirt.position.set(0, 1.6, 0.28);
  group.add(shirt);
  
  // Corbata neón
  const tieGeom = new THREE.BoxGeometry(0.12, 0.5, 0.05);
  const tie = new THREE.Mesh(tieGeom, tieMat);
  tie.position.set(0, 1.4, 0.32);
  group.add(tie);
  
  // Cabeza
  const headGeom = new THREE.BoxGeometry(0.7, 0.7, 0.7);
  const head = new THREE.Mesh(headGeom, skinMat);
  head.position.y = 2.05;
  head.castShadow = true;
  group.add(head);
  
  // Cabello elegante
  const hairGeom = new THREE.BoxGeometry(0.75, 0.25, 0.75);
  const hair = new THREE.Mesh(hairGeom, hairMat);
  hair.position.set(0, 2.35, -0.05);
  group.add(hair);
  
  const hairBackGeom = new THREE.BoxGeometry(0.75, 0.4, 0.25);
  const hairBack = new THREE.Mesh(hairBackGeom, hairMat);
  hairBack.position.set(0, 2.1, -0.3);
  group.add(hairBack);
  
  // Gafas de Sol de Diseñador
  const glassGeom = new THREE.BoxGeometry(0.8, 0.2, 0.15);
  const glasses = new THREE.Mesh(glassGeom, glassMat);
  glasses.position.set(0, 2.1, 0.32);
  group.add(glasses);
  
  // Piernas (Mocasines incluidos)
  const legGeom = new THREE.BoxGeometry(0.35, 0.9, 0.35);
  
  const leftLeg = new THREE.Mesh(legGeom, suitMat);
  leftLeg.position.set(-0.25, 0.45, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);
  
  const rightLeg = new THREE.Mesh(legGeom, suitMat);
  rightLeg.position.set(0.25, 0.45, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);
  
  // Mocasines
  const shoeGeom = new THREE.BoxGeometry(0.38, 0.15, 0.5);
  const leftShoe = new THREE.Mesh(shoeGeom, goldMat);
  leftShoe.position.set(-0.25, 0.05, 0.06);
  leftShoe.castShadow = true;
  group.add(leftShoe);
  
  const rightShoe = new THREE.Mesh(shoeGeom, goldMat);
  rightShoe.position.set(0.25, 0.05, 0.06);
  rightShoe.castShadow = true;
  group.add(rightShoe);
  
  // Brazos
  const armGeom = new THREE.BoxGeometry(0.3, 0.9, 0.3);
  
  const leftArm = new THREE.Mesh(armGeom, suitMat);
  leftArm.position.set(-0.65, 1.2, 0);
  leftArm.castShadow = true;
  group.add(leftArm);
  
  const rightArm = new THREE.Mesh(armGeom, suitMat);
  rightArm.position.set(0.65, 1.2, 0);
  rightArm.castShadow = true;
  group.add(rightArm);
  
  // Maletín en mano derecha (se modelará como una sub-malla)
  const briefcaseGeom = new THREE.BoxGeometry(0.7, 0.5, 0.18);
  const brief = new THREE.Mesh(briefcaseGeom, goldMat);
  brief.position.set(0.7, 0.7, 0.2);
  brief.castShadow = true;
  group.add(brief);
  
  // Detalles del maletín (mango de cuero)
  const handleGeom = new THREE.BoxGeometry(0.25, 0.15, 0.05);
  const handle = new THREE.Mesh(handleGeom, suitMat);
  handle.position.set(0.7, 0.98, 0.2);
  group.add(handle);
  
  // Guardar subreferencias para animación
  group.userData = {
    leftLeg, rightLeg, leftShoe, rightShoe,
    leftArm, rightArm, brief, handle, torso, head
  };
  
  scene.add(group);
  return group;
}

// --- CREACIÓN DEL PROYECTIL: MALETÍN ---
function createBriefcaseProjectile() {
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.9, roughness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0A192F });
  
  const group = new THREE.Group();
  const brief = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.2), goldMat);
  brief.castShadow = true;
  group.add(brief);
  
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.05), darkMat);
  handle.position.y = 0.35;
  group.add(handle);
  
  group.visible = false;
  scene.add(group);
  return group;
}

// --- CREACIÓN DEL MODELO DE LAMBORGHINI DORADO ---
function createLamborghini(pos) {
  const car = new THREE.Group();
  
  const goldChromeMat = new THREE.MeshStandardMaterial({
    color: 0xFFD700,
    metalness: 0.9,
    roughness: 0.05,
    envMapIntensity: 1.5
  });
  
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.8 });
  
  // Chasis deportivo aerodinámico (Low poly)
  const bodyGeom = new THREE.BoxGeometry(2.4, 0.5, 4.2);
  const bodyMesh = new THREE.Mesh(bodyGeom, goldChromeMat);
  bodyMesh.position.y = 0.4;
  bodyMesh.castShadow = true;
  car.add(bodyMesh);
  
  // Cabina (inclinada)
  const cabGeom = new THREE.BoxGeometry(2.0, 0.5, 2.2);
  const cab = new THREE.Mesh(cabGeom, glassMat);
  cab.position.set(0, 0.85, -0.2);
  cab.castShadow = true;
  car.add(cab);
  
  // Capó inclinado delantero
  const hoodGeom = new THREE.BoxGeometry(2.2, 0.3, 1.2);
  const hood = new THREE.Mesh(hoodGeom, goldChromeMat);
  hood.position.set(0, 0.45, 1.8);
  hood.rotation.x = -0.15;
  hood.castShadow = true;
  car.add(hood);
  
  // Alerón trasero
  const spoilerGeom = new THREE.BoxGeometry(2.5, 0.08, 0.5);
  const spoiler = new THREE.Mesh(spoilerGeom, goldChromeMat);
  spoiler.position.set(0, 0.9, -1.9);
  spoiler.castShadow = true;
  car.add(spoiler);
  
  const spoilerSupport1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), goldChromeMat);
  spoilerSupport1.position.set(-0.8, 0.7, -1.9);
  car.add(spoilerSupport1);
  const spoilerSupport2 = spoilerSupport1.clone();
  spoilerSupport2.position.x = 0.8;
  car.add(spoilerSupport2);
  
  // Ruedas (4)
  const wheelGeom = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
  wheelGeom.rotateZ(Math.PI / 2);
  
  const wPositions = [
    [-1.25, 0.45, 1.3],  // Delantera Izquierda
    [1.25, 0.45, 1.3],   // Delantera Derecha
    [-1.25, 0.45, -1.3], // Trasera Izquierda
    [1.25, 0.45, -1.3]  // Trasera Derecha
  ];
  
  wPositions.forEach((pos) => {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.position.set(pos[0], pos[1], pos[2]);
    w.castShadow = true;
    car.add(w);
  });
  
  car.position.copy(pos);
  scene.add(car);
  
  return car;
}

// --- CONSTRUCTOR DE ENTORNO (NIVELES) ---
function createWorld() {
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xEAEAEA, roughness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xD4AF37, metalness: 0.8, roughness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x00d2ff, transparent: true, opacity: 0.5, roughness: 0.1 });
  const redCandleMat = new THREE.MeshStandardMaterial({ color: 0xFF2E93, roughness: 0.5, emissive: 0xFF2E93, emissiveIntensity: 0.5 });
  const serverMat = new THREE.MeshStandardMaterial({ color: 0x1A2536, roughness: 0.5 });
  
  // 1. Tutorial: Helipuerto Inicial
  addPlatform(new THREE.Vector3(0, -1, 0), new THREE.Vector3(26, 2, 26), marbleMat, 'normal');
  // Pilares decorativos de oro en los bordes del helipuerto
  addDecorPillar(new THREE.Vector3(-12, 4, -12), goldMat);
  addDecorPillar(new THREE.Vector3(12, 4, -12), goldMat);
  
  // Monedas flotantes camino a las vigas
  addCoin(new THREE.Vector3(0, 1.5, -18));
  addCoin(new THREE.Vector3(0, 2.5, -23));
  addCoin(new THREE.Vector3(0, 3.5, -28));
  
  // Vigas doradas flotantes de cruce
  addPlatform(new THREE.Vector3(0, 1.5, -20), new THREE.Vector3(4, 0.5, 4), goldMat, 'normal');
  addPlatform(new THREE.Vector3(0, 2.5, -25), new THREE.Vector3(3, 0.5, 3), goldMat, 'normal');
  // Vela roja destructible/peligrosa en el medio
  addPlatform(new THREE.Vector3(0, 3.0, -31), new THREE.Vector3(4, 6, 2), redCandleMat, 'candle-red');
  
  // Plataforma del Puesto de Limonada
  addPlatform(new THREE.Vector3(15, 1, -40), new THREE.Vector3(16, 1.5, 16), marbleMat, 'normal');
  // Nodo de Inversión 1 (Puesto de Limonada)
  addInvestmentNode(new THREE.Vector3(15, 1.75, -40), 1000, 1, 'Puesto de Limonada VIP');
  
  // 2. Mundo 1: Silicon Valley Skyland (Oeste)
  // Gran isla tecnológica
  addPlatform(new THREE.Vector3(-35, 4, -55), new THREE.Vector3(30, 2, 30), serverMat, 'normal');
  // Columnas verticales de servidor (obstáculos y plataformas)
  addPlatform(new THREE.Vector3(-45, 12, -65), new THREE.Vector3(6, 16, 6), serverMat, 'normal');
  addPlatform(new THREE.Vector3(-25, 8, -45), new THREE.Vector3(4, 10, 4), goldMat, 'normal');
  
  addCoin(new THREE.Vector3(-20, 3.5, -48));
  addCoin(new THREE.Vector3(-25, 14, -45));
  addCoin(new THREE.Vector3(-30, 6, -55));
  addCoin(new THREE.Vector3(-35, 6, -55));
  
  // Nodo de Inversión 2 (Cafetería Hipster Java)
  addInvestmentNode(new THREE.Vector3(-35, 5, -55), 5000, 2, 'Cafetería Hipster Java');
  
  // Enemigo Burocracia en Silicon Valley
  addEnemy(new THREE.Vector3(-35, 6, -62), new THREE.Vector3(-20, 6, -62), 3);
  
  // 3. Mundo 2: Crypto Abyss (Este)
  addPlatform(new THREE.Vector3(35, -4, -60), new THREE.Vector3(22, 1.5, 22), serverMat, 'normal');
  
  // Velas Japonesas Volátiles (caen al pisarse)
  addPlatform(new THREE.Vector3(25, -2, -45), new THREE.Vector3(4, 1, 4), redCandleMat, 'volatile-red');
  addPlatform(new THREE.Vector3(30, 0, -35), new THREE.Vector3(4, 1, 4), glassMat, 'normal');
  addPlatform(new THREE.Vector3(35, 2, -25), new THREE.Vector3(4, 1, 4), redCandleMat, 'volatile-red');
  
  addCoin(new THREE.Vector3(25, 0, -45));
  addCoin(new THREE.Vector3(35, 4, -25));
  
  // Nodo de Inversión 3 (Startups de Cripto-Minería)
  addInvestmentNode(new THREE.Vector3(35, -3.25, -60), 15000, 2, 'Granja de Cripto-Minería');
  
  // Enemigos en el Abismo
  addEnemy(new THREE.Vector3(30, -3, -60), new THREE.Vector3(42, -3, -60), 4);
  
  // 4. Mundo 3: Wall Street Heaven (La Cumbre)
  // Una serie de saltos ascendentes muy altos
  addPlatform(new THREE.Vector3(-15, 8, -80), new THREE.Vector3(6, 1, 6), glassMat, 'normal');
  addPlatform(new THREE.Vector3(0, 13, -90), new THREE.Vector3(6, 1, 6), glassMat, 'normal');
  addPlatform(new THREE.Vector3(15, 18, -100), new THREE.Vector3(6, 1, 6), glassMat, 'normal');
  
  addCoin(new THREE.Vector3(-15, 10, -80));
  addCoin(new THREE.Vector3(0, 15, -90));
  addCoin(new THREE.Vector3(15, 20, -100));
  
  // Gran Cumbre de Wall Street
  addPlatform(new THREE.Vector3(0, 23, -130), new THREE.Vector3(40, 2, 40), marbleMat, 'normal');
  
  // Nodo de Inversión 4 (Corporación Rascacielos)
  addInvestmentNode(new THREE.Vector3(-12, 24, -135), 75000, 3, 'Rascacielos Central Vance');
  
  // Enemigo Defensor de la Cumbre
  addEnemy(new THREE.Vector3(-15, 25, -120), new THREE.Vector3(15, 25, -120), 6);
  
  // Pedestal del Lamborghini Dorado
  addPlatform(new THREE.Vector3(12, 24.5, -135), new THREE.Vector3(8, 3, 8), goldMat, 'normal');
  
  // Lamborghini Físico 3D en el pedestal
  game.lamborghini = createLamborghini(new THREE.Vector3(12, 26.2, -135));
}

// Funciones auxiliares de creación de objetos
function addPlatform(pos, size, material, type) {
  const geom = new THREE.BoxGeometry(size.x, size.y, size.z);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.copy(pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  
  game.platforms.push({
    mesh: mesh,
    box: new THREE.Box3().setFromObject(mesh),
    type: type,
    initialY: pos.y,
    size: size,
    // Propiedades para plataformas volátiles
    touched: false,
    timer: 0,
    active: true
  });
}

function addDecorPillar(pos, material) {
  const geom = new THREE.CylinderGeometry(0.4, 0.4, 8, 8);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.copy(pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addCoin(pos) {
  const geom = new THREE.BoxGeometry(0.8, 0.8, 0.2); // Fajo de billetes estilizado (caja delgada)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x39FF14, // Verde billete
    emissive: 0x39FF14,
    emissiveIntensity: 0.3,
    roughness: 0.3
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(pos);
  scene.add(mesh);
  
  game.coins.push({
    mesh: mesh,
    collected: false,
    animOffset: Math.random() * 10
  });
}

function addEnemy(startPos, endPos, speed) {
  // Burocracia - Carpeta de archivos roja que bota
  const geom = new THREE.BoxGeometry(1.2, 1.5, 0.4);
  const mat = new THREE.MeshStandardMaterial({ color: 0xFF2E93, roughness: 0.5 });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(startPos);
  mesh.castShadow = true;
  scene.add(mesh);
  
  // Agregar una pestaña de color blanco a la carpeta
  const tabMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.35), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  tabMesh.position.set(0.3, 0.9, 0);
  mesh.add(tabMesh);
  
  game.enemies.push({
    mesh: mesh,
    start: startPos.clone(),
    end: endPos.clone(),
    currentPos: startPos.clone(),
    target: endPos.clone(),
    speed: speed,
    bounceTimer: Math.random() * 10,
    active: true
  });
}

function addInvestmentNode(pos, cost, maxLevel, name) {
  // Anillo de oro holográfico en el suelo
  const geom = new THREE.RingGeometry(1.6, 2.0, 16);
  geom.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xFFD700,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8
  });
  const ring = new THREE.Mesh(geom, mat);
  ring.position.copy(pos);
  scene.add(ring);
  
  // Cilindro translúcido holográfico
  const cylGeom = new THREE.CylinderGeometry(1.6, 1.6, 3, 16, 1, true);
  const cylMat = new THREE.MeshBasicMaterial({
    color: 0xFFD700,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const cylinder = new THREE.Mesh(cylGeom, cylMat);
  cylinder.position.set(pos.x, pos.y + 1.5, pos.z);
  scene.add(cylinder);
  
  game.nodes.push({
    position: pos,
    ring: ring,
    cylinder: cylinder,
    cost: cost,
    maxLevel: maxLevel,
    level: 0,
    name: name,
    buildingMesh: null,
    radius: 2.2
  });
}

// --- CONSTRUCCIÓN FÍSICA 3D DE NEGOCIOS (BUILDING GRAPHICS) ---
function buildBusiness3D(node) {
  if (node.buildingMesh) {
    scene.remove(node.buildingMesh);
  }
  
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1A2536, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.8, roughness: 0.2 });
  const neonMat = new THREE.MeshStandardMaterial({ color: 0x39FF14, emissive: 0x39FF14, emissiveIntensity: 0.6 });
  
  if (node.maxLevel === 1) {
    // 1. Puesto de Limonada VIP (Una estructura simple de dos pilares y tejado)
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 2.0), baseMat);
    base.position.y = 0.1;
    base.castShadow = true;
    group.add(base);
    
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.8), goldMat);
    p1.position.set(-0.8, 0.9, -0.8);
    p1.castShadow = true;
    group.add(p1);
    
    const p2 = p1.clone();
    p2.position.set(0.8, 0.9, -0.8);
    group.add(p2);
    
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 2.2), goldMat);
    roof.position.y = 1.8;
    roof.castShadow = true;
    group.add(roof);
    
    // Vaso de limonada gigante
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.8, 8), neonMat);
    glass.position.set(0, 0.6, 0);
    glass.castShadow = true;
    group.add(glass);
  } 
  else if (node.maxLevel === 2) {
    // 2. Cafetería / Granja (Cubo de cristal sofisticado con paneles de neón)
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 3.0), baseMat);
    base.position.y = 0.15;
    base.castShadow = true;
    group.add(base);
    
    const shop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.6), new THREE.MeshStandardMaterial({
      color: 0x050c18,
      transparent: true,
      opacity: 0.7,
      roughness: 0.1
    }));
    shop.position.y = 1.25;
    shop.castShadow = true;
    group.add(shop);
    
    // Bordes dorados
    const outline = new THREE.BoxHelper(shop, 0xFFD700);
    group.add(outline);
    
    // Panel publicitario neón
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.1), neonMat);
    sign.position.set(0, 2.6, 1.3);
    group.add(sign);
  } 
  else if (node.maxLevel === 3) {
    // 3. Rascacielos Vance (Estructura colosal de 3 niveles escalonados)
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.0, 4.0), baseMat);
    floor1.position.y = 1.5;
    floor1.castShadow = true;
    floor1.receiveShadow = true;
    group.add(floor1);
    
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.5, 3.0), baseMat);
    floor2.position.y = 4.25;
    floor2.castShadow = true;
    group.add(floor2);
    
    const floor3 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 2.0), goldMat);
    floor3.position.y = 6.75;
    floor3.castShadow = true;
    group.add(floor3);
    
    // Antena holográfica en el tope
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0), goldMat);
    antenna.position.y = 8.5;
    group.add(antenna);
    
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.2), neonMat);
    tip.position.y = 9.5;
    group.add(tip);
    
    // Ventanas de neón
    for(let f = 0; f < 3; f++) {
      const windowRow = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.3, 3.0), neonMat);
      windowRow.position.set(0, 0.8 + f * 0.9, 0);
      group.add(windowRow);
    }
  }
  
  // Posicionar el negocio en las coordenadas del nodo
  group.position.copy(node.position);
  // Efecto de spawn animado (escala desde 0 con rebote)
  group.scale.set(0, 0, 0);
  scene.add(group);
  node.buildingMesh = group;
  
  // Inicializar animación de escala en el loop
  node.buildAnim = {
    progress: 0,
    speed: 4.0 // velocidad de escalado
  };
}

// --- PARTÍCULAS DE DINERO (VFX) ---
function spawnGoldParticles(pos, count) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xFFD700, transparent: true, opacity: 0.9 });
  const geom = new THREE.BoxGeometry(0.15, 0.15, 0.02); // Fajos miniatura
  
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(pos);
    scene.add(mesh);
    
    game.particles.push({
      mesh: mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        Math.random() * 8 + 4,
        (Math.random() - 0.5) * 8
      ),
      life: 1.0, // Vida en segundos
      decay: Math.random() * 0.8 + 1.2
    });
  }
}

// --- ACTUALIZACIONES DE PANTALLA HUD ---
function updateHUD() {
  game.dom.liquidez.innerText = `$${Math.floor(game.liquidez).toLocaleString()}`;
  game.dom.ips.innerText = `+$${game.ips.toLocaleString()}/s`;
  game.dom.netWorth.innerText = `$${Math.floor(game.netWorth).toLocaleString()} / $10,000,000`;
}

function showNotification(text, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `notification-toast ${type === 'alert' ? 'alert' : ''}`;
  toast.innerHTML = `<span style="margin-right:8px;">${type === 'alert' ? '🚨' : '💼'}</span> ${text}`;
  game.dom.notifications.appendChild(toast);
  
  // Limpieza del elemento al acabar animación CSS (3 segundos total)
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// --- MANEJO DE ENTRADAS Y EVENTOS ---
function initInput() {
  // Teclado
  window.addEventListener('keydown', (e) => {
    game.keys[e.code] = true;
    
    // Tecla de interacción rápida 'E'
    if (e.code === 'KeyE') {
      tryBuyProperty();
    }
  });
  
  window.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
  });
  
  // --- CONTROLES DE CÁMARA ESTILO ROBLOX (ESCRITORIO) ---
  let isRightMouseDown = false;
  const container = game.dom.container;
  
  // Desactivar menú contextual para poder arrastrar con botón derecho
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
  
  window.addEventListener('mousedown', (e) => {
    if (e.button === 2 && !game.won) {
      isRightMouseDown = true;
      e.preventDefault();
    }
  });
  
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) {
      isRightMouseDown = false;
    }
  });
  
  // Opcional: Bloqueo de puntero tradicional al hacer click en el canvas (si no es táctil)
  container.addEventListener('click', (e) => {
    if (!game.touch.active && !game.won && e.target.tagName !== 'BUTTON' && !e.target.closest('#hud')) {
      container.requestPointerLock();
    }
  });
  
  document.addEventListener('pointerlockchange', () => {
    game.mouse.locked = (document.pointerLockElement === container);
  });
  
  window.addEventListener('mousemove', (e) => {
    if (game.mouse.locked || isRightMouseDown) {
      game.camera.yaw -= e.movementX * game.mouse.sensitivity;
      game.camera.pitch -= e.movementY * game.mouse.sensitivity;
      // Límites verticales ampliados para ver todo el entorno
      game.camera.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, game.camera.pitch));
    }
  });
  
  // --- CONTROLES MULTITÁCTILES ESTILO ROBLOX (MÓVIL) ---
  const joyArea = document.getElementById('joystick-area');
  const joyKnob = document.getElementById('joystick-knob');
  
  window.addEventListener('touchstart', (e) => {
    // Activar controles móviles al primer toque detectado
    if (!game.touch.active) {
      game.touch.active = true;
      document.getElementById('touch-controls').style.display = 'block';
    }
    
    // Procesar cada nuevo toque de forma independiente (Multitouch)
    for (let touch of e.changedTouches) {
      const target = touch.target;
      
      // 1. Toque sobre el Joystick
      if (target.closest('#joystick-area') || target === joyArea || target === joyKnob) {
        if (!game.touch.joystickActive) {
          game.touch.joystickActive = true;
          game.touch.joystickTouchId = touch.identifier;
          game.touch.joyStart.x = touch.clientX;
          game.touch.joyStart.y = touch.clientY;
        }
      }
      // 2. Ignorar si es un botón de acción (tienen sus propios eventos específicos)
      else if (target.closest('#buttons-area') || target.tagName === 'BUTTON' || target.closest('#hud')) {
        continue;
      }
      // 3. Toque en área vacía: Rotación de Cámara (Roblox Swipe)
      else {
        if (game.touch.camTouchId === null) {
          game.touch.camTouchId = touch.identifier;
          game.touch.camStart.x = touch.clientX;
          game.touch.camStart.y = touch.clientY;
        }
      }
    }
  }, { passive: false });
  
  window.addEventListener('touchmove', (e) => {
    for (let touch of e.changedTouches) {
      // 1. Mover el Joystick
      if (game.touch.joystickActive && touch.identifier === game.touch.joystickTouchId) {
        const dx = touch.clientX - game.touch.joyStart.x;
        const dy = touch.clientY - game.touch.joyStart.y;
        const maxDist = 50;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (dist < maxDist) {
          game.touch.joyDelta.x = dx / maxDist;
          game.touch.joyDelta.y = dy / maxDist;
          joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        } else {
          const angle = Math.atan2(dy, dx);
          game.touch.joyDelta.x = Math.cos(angle);
          game.touch.joyDelta.y = Math.sin(angle);
          joyKnob.style.transform = `translate(${Math.cos(angle)*maxDist}px, ${Math.sin(angle)*maxDist}px)`;
        }
      }
      // 2. Mover la Cámara (Roblox Swipe)
      else if (touch.identifier === game.touch.camTouchId) {
        const dx = touch.clientX - game.touch.camStart.x;
        const dy = touch.clientY - game.touch.camStart.y;
        
        // Rotar cámara en yaw (horizontal) y pitch (vertical)
        game.camera.yaw -= dx * 0.006;
        game.camera.pitch -= dy * 0.006;
        // Limitar rotación arriba/abajo
        game.camera.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, game.camera.pitch));
        
        // Actualizar última posición táctil
        game.touch.camStart.x = touch.clientX;
        game.touch.camStart.y = touch.clientY;
      }
    }
  }, { passive: false });
  
  const handleTouchEnd = (e) => {
    for (let touch of e.changedTouches) {
      // Finalizar Joystick
      if (game.touch.joystickActive && touch.identifier === game.touch.joystickTouchId) {
        game.touch.joystickActive = false;
        game.touch.joystickTouchId = null;
        game.touch.joyDelta.x = 0;
        game.touch.joyDelta.y = 0;
        joyKnob.style.transform = `translate(0px, 0px)`;
      }
      // Finalizar Cámara
      if (touch.identifier === game.touch.camTouchId) {
        game.touch.camTouchId = null;
      }
    }
  };
  
  window.addEventListener('touchend', handleTouchEnd);
  window.addEventListener('touchcancel', handleTouchEnd);
  
  // Configuración de botones táctiles (Acción)
  document.getElementById('touch-jump').addEventListener('touchstart', (e) => {
    e.preventDefault();
    game.keys['Space'] = true;
  });
  document.getElementById('touch-jump').addEventListener('touchend', (e) => {
    e.preventDefault();
    game.keys['Space'] = false;
  });
  
  document.getElementById('touch-throw').addEventListener('touchstart', (e) => {
    e.preventDefault();
    throwBriefcase();
  });
  
  document.getElementById('touch-dash').addEventListener('touchstart', (e) => {
    e.preventDefault();
    triggerDash();
  });
  
  // Botones de interfaz
  game.dom.startBtn.addEventListener('click', () => {
    game.dom.menuScreen.classList.add('hidden');
    game.audio.init();
    showNotification("¡Operaciones Financieras Iniciadas! Liquidez inicial: $500.");
  });
  
  game.dom.soundBtn.addEventListener('click', () => {
    const active = game.audio.toggle();
    game.dom.soundBtn.innerText = active ? "🔊" : "🔇";
    showNotification(active ? "Música activada" : "Música silenciada");
  });
  
  game.dom.resetBtn.addEventListener('click', resetGame);
  game.dom.restartBtn.addEventListener('click', resetGame);
  
  // Evento interactivo para el prompt contextual en móviles al pulsarlo
  game.dom.contextPrompt.addEventListener('click', () => {
    tryBuyProperty();
  });
  
  // Click izquierdo del ratón lanza el maletín si está en pantalla bloqueada o si no está usando clic derecho
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !game.won && !isRightMouseDown && !game.touch.active) {
      // Solo disparar si no es un botón ni HUD
      if (e.target.tagName !== 'BUTTON' && !e.target.closest('#hud')) {
        throwBriefcase();
      }
    }
  });
}

// --- SISTEMA ECONÓMICO Y DE PROPIEDADES ---
function checkProximityToNodes() {
  let nearNode = null;
  const pPos = game.player.position;
  
  // Comprobar cercanía a los nodos de inversión
  for (let node of game.nodes) {
    const dist = pPos.distanceTo(node.position);
    if (dist < node.radius) {
      nearNode = node;
      break;
    }
  }
  
  // Comprobar cercanía al Lamborghini (Meta Final)
  const lamboPedestalPos = new THREE.Vector3(12, 26.2, -135);
  const distToLambo = pPos.distanceTo(lamboPedestalPos);
  
  if (distToLambo < 4.0 && !game.won) {
    game.dom.contextPrompt.classList.add('visible');
    game.dom.contextTitle.innerText = "LAMBORGHINI DORADO DE FIBRA DE CARBONO";
    game.dom.contextDesc.innerText = `Costo: $5,000,000. Toca o presiona [E] para comprar.`;
    game.nearLambo = true;
    return;
  }
  
  game.nearLambo = false;
  
  if (nearNode) {
    game.nearNode = nearNode;
    game.dom.contextPrompt.classList.add('visible');
    
    if (nearNode.level === 0) {
      game.dom.contextTitle.innerText = `${nearNode.name.toUpperCase()}`;
      game.dom.contextDesc.innerText = `Inversión Inicial: $${nearNode.cost.toLocaleString()}. Toca o presiona [E] para comprar.`;
    } else {
      game.dom.contextTitle.innerText = `${nearNode.name.toUpperCase()} (Nivel ${nearNode.level})`;
      game.dom.contextDesc.innerText = `Propiedad adquirida. ¡Generando ingresos!`;
    }
  } else {
    game.nearNode = null;
    game.dom.contextPrompt.classList.remove('visible');
  }
}

function tryBuyProperty() {
  if (game.nearLambo) {
    if (game.liquidez >= 5000000) {
      game.liquidez -= 5000000;
      game.ips += 500000; // Incremento monumental
      game.won = true;
      game.audio.playSFX('win');
      
      // Detener física de Leonardo y meterlo al Lambo
      game.player.position.set(12, 26.6, -135);
      game.player.velocity.set(0, 0, 0);
      
      updateHUD();
      document.exitPointerLock();
      
      setTimeout(() => {
        game.dom.victoryScreen.classList.remove('hidden');
      }, 1500);
    } else {
      game.audio.playSFX('error');
      showNotification("Liquidez insuficiente. Necesitas $5,000,000 en efectivo.", "alert");
    }
    return;
  }
  
  const node = game.nearNode;
  if (!node) return;
  
  if (node.level === 0) {
    if (game.liquidez >= node.cost) {
      game.liquidez -= node.cost;
      node.level = 1;
      
      // Calcular nuevos ingresos
      const addedIPS = Math.floor(node.cost * 0.12); // Retorno del 12% anual/segundo
      game.ips += addedIPS;
      
      // Efectos
      game.audio.playSFX('build');
      spawnGoldParticles(node.position, 20);
      buildBusiness3D(node);
      
      showNotification(`¡Inversión exitosa en ${node.name}! +$${addedIPS}/s.`);
      updateHUD();
      checkProximityToNodes();
    } else {
      game.audio.playSFX('error');
      showNotification("Fondos insuficientes para esta inversión.", "alert");
    }
  } else {
    showNotification("Esta propiedad ya forma parte de tu portafolio.", "info");
  }
}

// Bucle económico que suma los ingresos pasivos cada segundo
let incomeTimer = 0;
function updateEconomy(dt) {
  if (game.won) return;
  
  incomeTimer += dt;
  if (incomeTimer >= 1.0) {
    incomeTimer = 0;
    if (game.ips > 0) {
      game.liquidez += game.ips;
      // Monedas estelares de ingresos
      spawnGoldParticles(game.player.position, 2);
    }
  }
  
  // Calcular valor neto: liquidez + valor acumulado de inmuebles comprados
  let propertyValue = 0;
  game.nodes.forEach(node => {
    if (node.level > 0) propertyValue += node.cost;
  });
  game.netWorth = game.liquidez + propertyValue;
  
  updateHUD();
}

// --- MECÁNICA: ACCIONES Y COMBATE (MALETÍN & DASH) ---
function throwBriefcase() {
  if (game.briefcase.active || game.won) return;
  
  game.briefcase.active = true;
  game.briefcase.returning = false;
  game.briefcase.owner = game.player;
  game.audio.playSFX('throw');
  
  // Ocultar maletín de la mano de Leonardo
  if (game.player.mesh) {
    game.player.mesh.userData.brief.visible = false;
    game.player.mesh.userData.handle.visible = false;
  }
  
  // Posición inicial: desde el frente de Leonardo
  const spawnPos = game.player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  game.briefcase.position.copy(spawnPos);
  game.briefcase.mesh.position.copy(spawnPos);
  game.briefcase.mesh.visible = true;
  
  // Lanzar en dirección de la cámara (YAW)
  const dir = new THREE.Vector3(
    -Math.sin(game.camera.yaw),
    0.1, // Elevación suave
    -Math.cos(game.camera.yaw)
  ).normalize();
  
  game.briefcase.velocity.copy(dir).multiplyScalar(game.briefcase.speed);
  game.briefcase.timer = 0;
}

function updateBriefcase(dt) {
  if (!game.briefcase.active) return;
  
  game.briefcase.timer += dt;
  game.briefcase.spin += 15 * dt;
  game.briefcase.mesh.rotation.y = game.briefcase.spin;
  
  const pPos = game.player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  
  if (!game.briefcase.returning) {
    // Viaje de ida
    game.briefcase.position.addScaledVector(game.briefcase.velocity, dt);
    
    // Regresa tras 0.6 segundos
    if (game.briefcase.timer >= 0.6) {
      game.briefcase.returning = true;
    }
  } else {
    // Viaje de regreso al jugador
    const dir = new THREE.Vector3().subVectors(pPos, game.briefcase.position).normalize();
    game.briefcase.position.addScaledVector(dir, game.briefcase.speed * 1.2 * dt);
    
    // Captura del maletín al llegar cerca del jugador
    if (game.briefcase.position.distanceTo(pPos) < 1.5) {
      game.briefcase.active = false;
      game.briefcase.mesh.visible = false;
      if (game.player.mesh) {
        game.player.mesh.userData.brief.visible = true;
        game.player.mesh.userData.handle.visible = true;
      }
    }
  }
  
  game.briefcase.mesh.position.copy(game.briefcase.position);
  
  // Colisión del maletín con enemigos
  const briefBox = new THREE.Box3().setFromCenterAndSize(
    game.briefcase.position,
    new THREE.Vector3(1.2, 1.2, 1.2)
  );
  
  for (let enemy of game.enemies) {
    if (enemy.active) {
      const enemyBox = new THREE.Box3().setFromObject(enemy.mesh);
      if (briefBox.intersectsBox(enemyBox)) {
        enemy.active = false;
        scene.remove(enemy.mesh);
        game.audio.playSFX('collect');
        spawnGoldParticles(enemy.mesh.position, 15);
        game.liquidez += 1500; // Gran premio por auditar al auditor
        showNotification("¡Burocracia auditada! Recompensa: +$1,500.");
        updateHUD();
      }
    }
  }
  
  // Colisión del maletín con monedas lejanas
  for (let coin of game.coins) {
    if (!coin.collected) {
      const coinBox = new THREE.Box3().setFromObject(coin.mesh);
      if (briefBox.intersectsBox(coinBox)) {
        coin.collected = true;
        scene.remove(coin.mesh);
        game.audio.playSFX('collect');
        game.liquidez += 200;
        spawnGoldParticles(coin.mesh.position, 5);
        showNotification("Fajo de billetes recolectado con maletín: +$200");
        updateHUD();
      }
    }
  }
}

function triggerDash() {
  if (game.player.dashCooldown || game.won) return;
  
  game.player.dashCooldown = true;
  game.player.dashDuration = 0.25; // 250ms de aceleración extrema
  
  // Dirección del dash: según controles o hacia donde mira el personaje
  let dir = new THREE.Vector3();
  if (game.touch.active) {
    dir.set(
      game.touch.joyDelta.x * Math.cos(game.camera.yaw) - game.touch.joyDelta.y * Math.sin(game.camera.yaw),
      0,
      game.touch.joyDelta.x * Math.sin(game.camera.yaw) + game.touch.joyDelta.y * Math.cos(game.camera.yaw)
    );
  } else {
    // Teclado
    let moveX = 0, moveZ = 0;
    if (game.keys['KeyW'] || game.keys['ArrowUp']) moveZ = -1;
    if (game.keys['KeyS'] || game.keys['ArrowDown']) moveZ = 1;
    if (game.keys['KeyA'] || game.keys['ArrowLeft']) moveX = -1;
    if (game.keys['KeyD'] || game.keys['ArrowRight']) moveX = 1;
    
    if (moveX === 0 && moveZ === 0) {
      // Dash hacia adelante por defecto
      dir.set(-Math.sin(game.player.rotation), 0, -Math.cos(game.player.rotation));
    } else {
      dir.set(
        moveX * Math.cos(game.camera.yaw) + moveZ * Math.sin(game.camera.yaw),
        0,
        -moveX * Math.sin(game.camera.yaw) + moveZ * Math.cos(game.camera.yaw)
      ).normalize();
    }
  }
  
  game.player.dashDir.copy(dir);
  game.player.velocity.copy(dir).multiplyScalar(35); // Velocidad supersónica corporativa
  game.audio.playSFX('jump');
  
  // Cooldown del dash
  setTimeout(() => {
    game.player.dashCooldown = false;
  }, 1200);
}

// --- FÍSICAS, COLISIONES Y BUCLE DE JUEGO ---
function updatePhysics(dt) {
  if (game.won) return;
  
  const p = game.player;
  
  // Manejo del Dash
  if (p.dashDuration > 0) {
    p.dashDuration -= dt;
    p.velocity.copy(p.dashDir).multiplyScalar(35);
    // Crear estela de partículas doradas durante el dash
    if (Math.random() < 0.3) {
      spawnGoldParticles(p.position, 1);
    }
  } else {
    // Movimiento regular
    let moveX = 0;
    let moveZ = 0;
    
    if (game.touch.active) {
      // Entrada joystick móvil
      moveX = game.touch.joyDelta.x;
      moveZ = game.touch.joyDelta.y;
    } else {
      // Entrada teclado PC
      if (game.keys['KeyW'] || game.keys['ArrowUp']) moveZ = -1;
      if (game.keys['KeyS'] || game.keys['ArrowDown']) moveZ = 1;
      if (game.keys['KeyA'] || game.keys['ArrowLeft']) moveX = -1;
      if (game.keys['KeyD'] || game.keys['ArrowRight']) moveX = 1;
    }
    
    // Proyectar dirección de movimiento en base al ángulo de la cámara (YAW)
    const dir = new THREE.Vector3(
      moveX * Math.cos(game.camera.yaw) + moveZ * Math.sin(game.camera.yaw),
      0,
      -moveX * Math.sin(game.camera.yaw) + moveZ * Math.cos(game.camera.yaw)
    );
    
    if (dir.length() > 0.1) {
      dir.normalize();
      p.velocity.x = dir.x * p.speed;
      p.velocity.z = dir.z * p.speed;
      
      // Orientación del cuerpo del jugador
      p.rotation = Math.atan2(dir.x, dir.z);
      p.mesh.rotation.y = p.rotation;
      
      // Animación de correr (brazos y piernas)
      p.animTime += dt * p.speed * 1.2;
      const legOffset = Math.sin(p.animTime) * 0.5;
      const armOffset = Math.cos(p.animTime) * 0.5;
      
      p.mesh.userData.leftLeg.rotation.x = legOffset;
      p.mesh.userData.leftShoe.rotation.x = legOffset;
      p.mesh.userData.rightLeg.rotation.x = -legOffset;
      p.mesh.userData.rightShoe.rotation.x = -legOffset;
      
      p.mesh.userData.leftArm.rotation.x = -armOffset;
      p.mesh.userData.rightArm.rotation.x = armOffset;
    } else {
      p.velocity.x = 0;
      p.velocity.z = 0;
      
      // Reset de pose de correr
      p.mesh.userData.leftLeg.rotation.x = 0;
      p.mesh.userData.leftShoe.rotation.x = 0;
      p.mesh.userData.rightLeg.rotation.x = 0;
      p.mesh.userData.rightShoe.rotation.x = 0;
      p.mesh.userData.leftArm.rotation.x = 0;
      p.mesh.userData.rightArm.rotation.x = 0;
    }
    
    // Gravedad
    p.velocity.y -= p.gravity * dt;
    // Límite de caída (velocidad terminal)
    p.velocity.y = Math.max(-40, p.velocity.y);
  }
  
  // Salto y Doble Salto
  if (game.keys['Space']) {
    if (p.onGround) {
      p.velocity.y = p.jumpForce;
      p.onGround = false;
      p.doubleJumpAvailable = true;
      game.audio.playSFX('jump');
      spawnGoldParticles(p.position, 8);
      game.keys['Space'] = false; // Evitar disparo continuo
    } 
    else if (p.doubleJumpAvailable && p.dashDuration <= 0) {
      p.velocity.y = p.jumpForce * 0.95;
      p.doubleJumpAvailable = false;
      game.audio.playSFX('jump');
      spawnGoldParticles(p.position, 12);
      game.keys['Space'] = false;
    }
  }
  
  // Tecla rápida para dash en PC (Shift)
  if (game.keys['ShiftLeft']) {
    triggerDash();
    game.keys['ShiftLeft'] = false;
  }
  
  // Aplicar velocidades a la posición tentativa
  const nextPos = p.position.clone().addScaledVector(p.velocity, dt);
  
  // --- CAJA DE COLISIÓN DEL JUGADOR (AABB) ---
  const playerBox = new THREE.Box3(
    new THREE.Vector3(nextPos.x - p.width/2, nextPos.y, nextPos.z - p.depth/2),
    new THREE.Vector3(nextPos.x + p.width/2, nextPos.y + p.height, nextPos.z + p.depth/2)
  );
  
  // Detección de colisiones con plataformas
  let grounded = false;
  
  for (let plat of game.platforms) {
    if (!plat.active) continue;
    
    if (playerBox.intersectsBox(plat.box)) {
      // Colisión vertical (Techo/Piso)
      const prevBottom = p.position.y;
      const platTop = plat.box.max.y;
      
      // Si el jugador estaba cayendo y su base está por encima del tope de la plataforma
      if (p.velocity.y <= 0 && prevBottom >= platTop - 0.5) {
        nextPos.y = platTop;
        p.velocity.y = 0;
        grounded = true;
        p.doubleJumpAvailable = true;
        
        // Si es una plataforma volátil (Vela roja inestable)
        if (plat.type === 'volatile-red' && !plat.touched) {
          plat.touched = true;
          plat.mesh.material.color.setHex(0xff0055);
        }
      } 
      // Si choca con una pared / obstáculo lateral
      else {
        // Detener velocidad de avance
        p.velocity.x = 0;
        p.velocity.z = 0;
        
        // Si golpea una vela de mercado fija roja (Peligro)
        if (plat.type === 'candle-red' && !p.isHurt) {
          applyHurt(500);
        }
      }
    }
  }
  
  p.onGround = grounded;
  p.position.copy(nextPos);
  p.mesh.position.copy(p.position);
  
  // Recuperar al jugador si se cae al vacío digital
  if (p.position.y < -30) {
    applyHurt(1000); // Castigo monetario por caer
    resetPlayerPosition();
  }
}

function applyHurt(cost) {
  const p = game.player;
  p.isHurt = true;
  p.hurtTimer = 0.5; // Tiempo de inmunidad y efecto visual
  game.audio.playSFX('hit');
  
  // Deducción de capital
  const loss = Math.min(game.liquidez, cost);
  game.liquidez -= loss;
  updateHUD();
  showNotification(`¡Auditoría de Mercado! Pérdida de liquidez: -$${loss.toLocaleString()}`, 'alert');
  
  // Empujar al jugador hacia arriba y atrás
  p.velocity.set(0, 10, 8);
  p.onGround = false;
  
  // Animación visual de parpadeo del traje
  p.mesh.userData.torso.material.color.setHex(0xff0055);
  setTimeout(() => {
    p.mesh.userData.torso.material.color.setHex(0x0A192F);
  }, 300);
}

function resetPlayerPosition() {
  game.player.position.set(0, 5, 0);
  game.player.velocity.set(0, 0, 0);
  game.player.onGround = false;
  game.player.doubleJumpAvailable = true;
}

// --- ACTUALIZACIÓN DE OTROS ELEMENTOS DE ESCENA ---
function updateWorldElements(dt) {
  // 1. Monedas flotando y rotando
  game.coins.forEach((coin) => {
    if (!coin.collected) {
      coin.mesh.rotation.y += 2 * dt;
      coin.mesh.position.y += Math.sin(Date.now() * 0.003 + coin.animOffset) * 0.005;
      
      // Colisión por cercanía con el jugador
      if (game.player.position.distanceTo(coin.mesh.position) < 1.6) {
        coin.collected = true;
        scene.remove(coin.mesh);
        game.audio.playSFX('collect');
        game.liquidez += 100;
        spawnGoldParticles(coin.mesh.position, 6);
        updateHUD();
      }
    }
  });
  
  // 2. Enemigos (Moverse de ida y vuelta en su ruta)
  game.enemies.forEach((enemy) => {
    if (!enemy.active) return;
    
    enemy.bounceTimer += dt * 6;
    enemy.mesh.position.y = enemy.start.y + Math.abs(Math.sin(enemy.bounceTimer)) * 1.5;
    
    // Movimiento lineal X/Z
    const toTarget = new THREE.Vector3().subVectors(enemy.target, enemy.mesh.position);
    toTarget.y = 0; // Solo horizontal
    
    if (toTarget.length() < 0.5) {
      // Invertir objetivo
      enemy.target.copy(enemy.target.equals(enemy.end) ? enemy.start : enemy.end);
    } else {
      const dir = toTarget.normalize();
      enemy.mesh.position.addScaledVector(dir, enemy.speed * dt);
    }
    
    // Colisión enemiga directa con Leonardo Vance (Daño)
    const playerBox = new THREE.Box3().setFromCenterAndSize(
      game.player.position,
      new THREE.Vector3(game.player.width, game.player.height, game.player.depth)
    );
    const enemyBox = new THREE.Box3().setFromObject(enemy.mesh);
    
    if (playerBox.intersectsBox(enemyBox) && !game.player.isHurt) {
      applyHurt(800);
    }
  });
  
  // 3. Plataformas volátiles (Velas rojas que desaparecen)
  game.platforms.forEach((plat) => {
    if (plat.type === 'volatile-red' && plat.touched) {
      plat.timer += dt;
      // Parpadeo de color
      const scale = Math.sin(plat.timer * 30) * 0.5 + 0.5;
      plat.mesh.material.emissiveIntensity = scale;
      
      if (plat.timer >= 1.5) {
        plat.active = false;
        scene.remove(plat.mesh);
        
        // Reaparecer plataforma tras 4 segundos
        setTimeout(() => {
          plat.touched = false;
          plat.timer = 0;
          plat.active = true;
          plat.mesh.material.color.setHex(0xFF2E93);
          plat.mesh.material.emissiveIntensity = 0.5;
          scene.add(plat.mesh);
        }, 4000);
      }
    }
  });
  
  // 4. Animaciones de construcción de edificios
  game.nodes.forEach((node) => {
    if (node.buildAnim && node.buildingMesh) {
      node.buildAnim.progress += dt * node.buildAnim.speed;
      if (node.buildAnim.progress >= 1.0) {
        node.buildingMesh.scale.set(1, 1, 1);
        node.buildAnim = null; // Animación finalizada
      } else {
        // Interpolación elástica para efecto wow
        const val = easeOutElastic(node.buildAnim.progress);
        node.buildingMesh.scale.set(val, val, val);
      }
    }
    
    // Girar anillos holográficos de inversión vacíos
    if (node.level === 0) {
      node.ring.rotation.z += 0.5 * dt;
    }
  });
  
  // 5. Partículas activas
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const part = game.particles[i];
    part.life -= dt;
    if (part.life <= 0) {
      scene.remove(part.mesh);
      game.particles.splice(i, 1);
    } else {
      part.mesh.position.addScaledVector(part.velocity, dt);
      part.velocity.y -= 9.8 * dt; // Gravedad suave
      part.mesh.material.opacity = part.life;
    }
  }
  
  // 6. Rotación del Lamborghini en exhibición
  if (game.lamborghini && !game.won) {
    game.lamborghini.rotation.y += 0.3 * dt;
  }
}

// Easing elástico para animación
function easeOutElastic(x) {
  const c4 = (2 * Math.PI) / 3;
  return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
}

// Actualizar cámara
function updateCamera() {
  const p = game.player;
  
  // Calcular posición ideal de la cámara según la rotación (yaw y pitch)
  const offset = new THREE.Vector3(
    Math.sin(game.camera.yaw) * Math.cos(game.camera.pitch),
    -Math.sin(game.camera.pitch),
    Math.cos(game.camera.yaw) * Math.cos(game.camera.pitch)
  ).multiplyScalar(game.camera.distance);
  
  const targetCamPos = p.position.clone().add(new THREE.Vector3(0, 1.8, 0)).add(offset);
  
  // Mover la cámara de forma suave (lerp)
  scene.camera.position.lerp(targetCamPos, 0.15);
  
  // Hacer que la cámara apunte a un punto sobre Leonardo
  const lookTarget = p.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  scene.camera.lookAt(lookTarget);
}

// --- REINICIAR PARTIDA ---
function resetGame() {
  game.liquidez = 500;
  game.ips = 0;
  game.netWorth = 500;
  game.won = false;
  
  // Reiniciar propiedades
  game.nodes.forEach(node => {
    node.level = 0;
    if (node.buildingMesh) {
      scene.remove(node.buildingMesh);
      node.buildingMesh = null;
    }
  });
  
  // Reinsertar monedas
  game.coins.forEach(coin => {
    if (coin.collected) {
      coin.collected = false;
      scene.add(coin.mesh);
    }
  });
  
  // Reinsertar enemigos
  game.enemies.forEach(enemy => {
    enemy.active = true;
    scene.remove(enemy.mesh);
    scene.add(enemy.mesh);
    enemy.mesh.position.copy(enemy.start);
  });
  
  // Ocultar overlays
  game.dom.victoryScreen.classList.add('hidden');
  resetPlayerPosition();
  updateHUD();
  showNotification("Operaciones financieras reiniciadas. ¡Nuevo intento!");
}

// --- BUCLE Y ANIMACIÓN PRINCIPAL ---
let clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  
  const dt = Math.min(0.05, clock.getDelta()); // Cap delta time para evitar teletransporte por lag
  
  // Actualizar físicas y jugabilidad
  updatePhysics(dt);
  updateBriefcase(dt);
  updateWorldElements(dt);
  updateEconomy(dt);
  
  // Control de cooldowns / timers
  if (game.player.isHurt) {
    game.player.hurtTimer -= dt;
    if (game.player.hurtTimer <= 0) {
      game.player.isHurt = false;
    }
  }
  
  // Cámara
  updateCamera();
  
  // Render
  renderer.render(scene, scene.camera);
}

// --- CARGA INICIAL ---
window.addEventListener('DOMContentLoaded', () => {
  // Inicialización de selectores DOM
  game.dom = {
    container: document.getElementById('canvas-container'),
    liquidez: document.getElementById('liquidez-val'),
    ips: document.getElementById('ips-val'),
    netWorth: document.getElementById('networth-val'),
    soundBtn: document.getElementById('sound-btn'),
    resetBtn: document.getElementById('reset-game-btn'),
    contextPrompt: document.getElementById('context-prompt'),
    contextTitle: document.getElementById('context-title'),
    contextDesc: document.getElementById('context-desc'),
    menuScreen: document.getElementById('menu-screen'),
    startBtn: document.getElementById('start-btn'),
    victoryScreen: document.getElementById('victory-screen'),
    restartBtn: document.getElementById('restart-btn'),
    notifications: document.getElementById('notifications')
  };
  
  // Configurar Cámara del Motor
  scene.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  scene.camera.position.set(0, 5, 12);
  
  // Iniciar módulos
  init3D();
  game.player.mesh = createLeonardoVance();
  game.briefcase.mesh = createBriefcaseProjectile();
  createWorld();
  
  // Iniciar sintes de sonido
  game.audio = new WebAudioSynth();
  
  // Entrada de controles y eventos
  initInput();
  
  // Evento de cambio de pantalla
  window.addEventListener('resize', () => {
    scene.camera.aspect = window.innerWidth / window.innerHeight;
    scene.camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  
  // Iniciar Loop
  animate();
  updateHUD();
});

/**
 * Hero 3D Car - Port of R3F-in-practice/sample
 * Chevrolet Corvette C7 Showroom (vanilla Three.js)
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

function init() {
  var container = document.querySelector('[data-hero-3d-car]');
  if (!container) return;

  var canvas = container.querySelector('canvas');
  if (!canvas) return;

  var modelUrl = container.dataset.modelUrl;
  if (!modelUrl) return;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1d21);

  var camera = new THREE.PerspectiveCamera(12, 1, 0.1, 100);
  camera.position.set(5, 0, 15);

  var renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.5;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var controls = new OrbitControls(camera, canvas);
  controls.target.set(0, -0.5, 0);
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.minDistance = 4;
  controls.maxDistance = 20;
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  /* R3F sample そのまま - SpotLight */
  var spotLight = new THREE.SpotLight(0xffffff, 2);
  spotLight.position.set(0, 15, 0);
  spotLight.angle = 0.3;
  spotLight.penumbra = 1;
  spotLight.castShadow = true;
  spotLight.shadow.bias = -0.0001;
  spotLight.shadow.mapSize.width = 2048;
  spotLight.shadow.mapSize.height = 2048;
  spotLight.shadow.camera.near = 0.1;
  spotLight.shadow.camera.far = 50;
  scene.add(spotLight);

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  /* R3F Lightformers - そのままコピー */
  var ceilingLight = new THREE.RectAreaLight(0xffffff, 0.75, 10, 10);
  ceilingLight.position.set(0, 5, -9);
  ceilingLight.rotation.x = -Math.PI / 2;
  scene.add(ceilingLight);

  var sideLeftTop = new THREE.RectAreaLight(0xffffff, 2.5, 20, 0.1);
  sideLeftTop.position.set(-5, 1, -1);
  sideLeftTop.rotation.y = Math.PI / 2;
  scene.add(sideLeftTop);

  var sideLeftLow = new THREE.RectAreaLight(0xffffff, 1, 20, 0.5);
  sideLeftLow.position.set(-5, -1, -1);
  sideLeftLow.rotation.y = Math.PI / 2;
  scene.add(sideLeftLow);

  var sideRight = new THREE.RectAreaLight(0xffffff, 1, 20, 1);
  sideRight.position.set(10, 1, 0);
  sideRight.rotation.y = -Math.PI / 2;
  scene.add(sideRight);

  /* Circle lightformers - intensity 2, positions [2,0,2,0] at y=4, scale [3,1,1] */
  [2, 0, 2, 0].forEach(function (x, i) {
    var circ = new THREE.RectAreaLight(0xffffff, 2, 3, 1);
    circ.position.set(x, 4, i * 4);
    circ.rotation.x = -Math.PI / 2;
    scene.add(circ);
  });

  /* Accent (red) ring - intensity 1 */
  var accentLight = new THREE.PointLight(0xff0000, 1, 25);
  accentLight.position.set(-15, 4, -18);
  scene.add(accentLight);

  /* AccumulativeShadows の代わり - ソフトな影 */
  var shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.25 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.15;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  var carGroup = null;

  var dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
  var loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  loader.load(modelUrl, function (gltf) {
    var model = gltf.scene;
    model.scale.set(0.005, 0.005, 0.005);
    model.position.set(0, -1.16, 0);
    model.rotation.set(0, Math.PI / 5, 0);

    model.traverse(function (obj) {
      if (obj.isMesh && obj.material) {
        obj.material.envMapIntensity = 0.4;
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    carGroup = model;
    scene.add(model);
    applyEnvMap();

    var loadingEl = container.querySelector('.hero-3d-loading');
    if (loadingEl) loadingEl.style.display = 'none';
    var canvasEl = container.querySelector('.hero__media--3d');
    if (canvasEl) canvasEl.classList.add('hero__media--3d-ready');
  }, undefined, function (err) {
    var loadingEl = container.querySelector('.hero-3d-loading');
    if (loadingEl) {
      loadingEl.querySelector('.hero-3d-loading-text').textContent = 'Model load failed';
    }
  });

  var envMap = null;
  function applyEnvMap() {
    if (!envMap || !carGroup) return;
    carGroup.traverse(function (obj) {
      if (obj.isMesh) obj.material.envMap = envMap;
    });
  }
  function setProceduralEnv() {
    /* R3F Environment 相当 - HDR 失敗時用のプロシージャル env（Lightformer 風） */
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envScene = new THREE.Scene();
    var envGeo = new THREE.SphereGeometry(100, 32, 32);
    var envMat = new THREE.MeshBasicMaterial({ color: 0x1a1d21, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(envGeo, envMat));
    envMap = pmrem.fromScene(envScene).texture;
    pmrem.dispose();
    scene.environment = envMap;
    applyEnvMap();
  }
  var envUrl = container.dataset.envUrl || 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr';
  var envLoader = new RGBELoader();
  envLoader.setCrossOrigin('anonymous');
  envLoader.load(envUrl, function (hdr) {
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      envMap = pmrem.fromEquirectangular(hdr).texture;
      pmrem.dispose();
      hdr.dispose();
      scene.environment = envMap;
      applyEnvMap();
    }, undefined, function () {
      setProceduralEnv();
    });

  function resize() {
    var parent = canvas.parentElement;
    if (!parent) return;
    var rect = parent.getBoundingClientRect();
    var w = Math.max(1, Math.floor(rect.width));
    var h = Math.max(1, Math.floor(rect.height));
    if (canvas.width === w && canvas.height === h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }

  resize();
  animate();
  window.addEventListener('resize', resize);
  if (canvas.parentElement) new ResizeObserver(resize).observe(canvas.parentElement);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

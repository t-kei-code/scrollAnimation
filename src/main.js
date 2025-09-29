import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { worksGallery } from "./works";

gsap.registerPlugin(ScrollTrigger);

let model;

const canvas = document.querySelector("canvas");
const renderer = new THREE.WebGLRenderer({ 
  canvas, 
  alpha: true, 
  antialias: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  2000
);
camera.position.z = 5;
scene.add(camera);

//light
const light = new THREE.DirectionalLight(0xffffff, 500);
light.position.set(5, 10, 5);
scene.add(light);

const ambient = new THREE.AmbientLight(0xffffff, 1);
scene.add(ambient);

//canvasTextを球体に投影//
///////////////////////////////////////////////////
const canvasText = document.createElement("canvas");
canvasText.width = 1024;
canvasText.height = 512;
const ctx = canvasText.getContext("2d");

ctx.clearRect(0,0,canvasText.width / 2, canvasText.height) //
ctx.fillStyle = "white";
ctx.font = "120px Roboto";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText("WORKS", canvasText.width / 1.5 , canvasText.height / 2);

const textTexture = new THREE.CanvasTexture(canvasText);
textTexture.wrapS = THREE.RepeatWrapping; //テキスト表裏反転
textTexture.repeat.x = -1;

window.addEventListener("scroll", () => {
  gsap.to(textTexture.offset, {
    x: -window.scrollY * 0.001,
    duration: 0.8,
    ease: "power2.out",
  })
});

// 球体に適用
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(300, 64, 64),
  new THREE.MeshBasicMaterial({
    map: textTexture,
    side: THREE.BackSide,
    transparent: true
  })
);
scene.add(sphere);
///////////////////////////////////////////////////////////////

// グリッド背景
const loader = new THREE.TextureLoader();
const texture = loader.load("grid05.png");
texture.wrapS = THREE.RepeatWrapping;
texture.wrapT = THREE.RepeatWrapping;
texture.repeat.set(4, 4);

const geometry = new THREE.SphereGeometry(300, 64, 64);
const material = new THREE.MeshBasicMaterial({
  map: texture,
  side: THREE.BackSide,
  transparent: true,
});
const background = new THREE.Mesh(geometry, material);
scene.add(background);

// フォント読み込み → ShapeGeometryで文字作成 ////////////////////////////////////
const fontloader = new FontLoader();
fontloader.load("M PLUS 1 Code SemiBold_Regular.json", (font) => {
  const textMaterial = new THREE.MeshBasicMaterial({
    color: "white",
    side: THREE.DoubleSide, 
    transparent: true,
    depthWrite: false,
  });
 
  function createText(text, pos) {
    const shapes = font.generateShapes(text, 6);
    const textGeometry = new THREE.ShapeGeometry(shapes);
    textGeometry.center();
  
    const textMesh = new THREE.Mesh(textGeometry, textMaterial);
    textMesh.position.set(pos.x, pos.y, pos.z);
    return textMesh;
  }

  const textMesh01 = createText("HELLO", {x: 0, y: 0, z: -5});
  scene.add(textMesh01);

  gsap.to(textMesh01.material, {
    opacity: 0,
    scrollTrigger: {
    trigger: "body",
    start: "top top",
    end: "500 top",
    scrub: true,
    }
  })
});

///////////////////////////////////////////////////////////////////////


//3dモデル
const glbLoader = new GLTFLoader();
glbLoader.load("monkey.glb", function(gltf) {
  model = gltf.scene;
  model.scale.set(2,2,1.5);

  model.traverse((child) => {
    if(child.isMesh) {
      console.log(child.material);

      // child.material = new THREE.MeshPhysicalMaterial({
      //     color: 0x0044ff,         // 青み
      //     roughness: 0.1,
      //     metalness: 0,
      //     transmission: 1.0555555, // 透過
      //     ior: 1.5,                // 屈折率
      //     thickness: 0.5,          // 厚み
      //     envMap: mapTexture,
      //     envMapIntensity: 1.2,
      //     // normalMap: normalTex,    // 液体の歪み
      // })

      child.material = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          // uTexture: { value: renderTarget.texture },
          uTime: { value: 0.0 },
          resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
          uOffset: { value: new THREE.Vector2(0, 0) },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          uniform float uTime;

          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            vec3 newPosition = position + normal * (
            sin(uTime + position.y * 2.0) + 
            cos(uTime + position.x * 3.0)
            ) * 0.05;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTexture;
          uniform vec2 resolution;
          uniform vec2 uOffset;
          uniform float uTime;
          varying vec3 vNormal;
          varying vec3 vViewDir;

          void main() {
            vec2 screenUV = gl_FragCoord.xy / resolution + uOffset;

            vec2 distortion = vec2(
              sin(screenUV.y * 40.0 + uTime * 2.0),
              cos(screenUV.x * 40.0 + uTime * 2.0)
            ) * 0.003;

            vec4 texColor = texture2D(uTexture, screenUV + distortion);

            float fresnel = pow(1.0 - dot(vNormal, vViewDir), 3.0);
            vec3 fresnelColor = vec3(0.8, 0.9, 1.0);
            float alpha = 0.3 + fresnel * 0.7;
            vec3 finalColor = mix(texColor.rgb, fresnelColor, fresnel);

            gl_FragColor = vec4(finalColor, alpha);
          }
        `
      })
    }
  })

  

  scene.add(model);
  //////////////////////////////////////////////////////////////

//scrollTrigger
gsap.to(model.position, {
  z: -0.5,
  scrollTrigger: {
    trigger: "body",
    start: "top top",
    end: "500 top",
    scrub: 1,
  }
});

  // 回転：スクロール 200px 以降から追従
  gsap.to(model.rotation, {
    y: -10,   // どのくらい回転させるか（相対量）
    z: 0.8,
    scrollTrigger: {
      trigger: "body",
      start: "500 top",   // ← Z移動が終わる地点から開始
      scrub: 2,        // スクロールに追従
    }
  });
})

////////////////////////////////////////////////////////////////
//環境map
const maps = [
  "px.png","nx.png",
  "py.png","ny.png",
  "pz.png","nz.png",
]
const mapLoader = new THREE.CubeTextureLoader();
const mapTexture = mapLoader.load(maps);
mapTexture.mapping = THREE.CubeReflectionMapping;

scene.environment = mapTexture;

/////////////////////////////////////////////////////
//scroll処理
let scrollY;
let scrollX;
window.addEventListener("scroll", ()=> {
  scrollX = window.scrollX;
  scrollY = window.scrollY;
})


//worksGallary
const works = worksGallery();
works.visible = false;
scene.add(works);


gsap.to(works.position, {
  z: 2.5,
   scrollTrigger: {
    trigger: "body",
    start: "800 top",
    end: "1200 top",
    scrub: 1,
  }
})
gsap.to(works.position, {
  x: -30,
   scrollTrigger: {
    trigger: "body",
    start: "1200 top",
    scrub: 1,
  }
})

ScrollTrigger.create({
  trigger: "body",
  start: "800 top",
  end: "3500 top",
  onEnter: ()=> works.visible = true,
  onLeave: ()=> works.visible = false,
  onEnterBack: () => works.visible = true,  // 戻ったとき表示
  onLeaveBack: () => works.visible = false, // 上に戻ったとき非表示
})


// OrbitControls
// const controls = new OrbitControls(camera, renderer.domElement);

// リサイズ対応
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// アニメーションループ
function animate() {
  requestAnimationFrame(animate);

  renderer.render(scene, camera);
}
animate();

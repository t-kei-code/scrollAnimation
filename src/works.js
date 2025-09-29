import * as THREE from "three";

export function worksGallery() {
    const group = new THREE.Group();

    const textureLoader = new THREE.TextureLoader();
    
    const works = [
        "work02.jpg",
        "work03.jpg",
        "work01.jpg",
        "work04.jpg",
    ]

    works.forEach((src, i) => {
        const texture = textureLoader.load(src);
        const geometry = new THREE.PlaneGeometry(4, 2.5);
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geometry, material);


        mesh.position.x = i * 5;
        group.add(mesh);
    })
    return group;
}


/**
 * Raycaster.js
 * Mouse-to-3D object raycasting interaction helper.
 */
export class Raycaster {
    constructor(camera, scene) {
        this.camera = camera;
        this.scene = scene;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
    }

    cast(event, containerElement) {
        const rect = containerElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / containerElement.clientWidth) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / containerElement.clientHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.scene.children, true);

        return intersects.length > 0 ? intersects[0] : null;
    }
}

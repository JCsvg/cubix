import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { faces, colors, stickers, turn, rotate } from "./model";
export function createScene(
  canvas: HTMLCanvasElement,
  pick: (i: number) => void,
) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new T.PerspectiveCamera(35, 1, 0.1, 100);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minDistance = 6.3;
  orbit.maxDistance = 15;
  function home() {
    camera.position.set(5.2, 4.3, 6.7);
    orbit.update();
  }
  home();
  const render = () => renderer.render(scene, camera);
  orbit.addEventListener("change", render);
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov =
      camera.aspect < 1
        ? (2 *
            Math.atan(Math.tan((Math.PI * 35) / 360) / camera.aspect) *
            180) /
          Math.PI
        : 35;
    camera.updateProjectionMatrix();
    render();
  });
  resize.observe(canvas);
  const light = new T.DirectionalLight(0xffffff, 2);
  light.position.set(4, 7, 6);
  scene.add(light, new T.HemisphereLight(0xffffff, 0xcddfff, 1.7));
  const dark = new T.MeshStandardMaterial({ color: 0x101422, roughness: 0.42 });
  const body = new RoundedBoxGeometry(0.99, 0.99, 0.99, 3, 0.09);
  const tile = new RoundedBoxGeometry(0.87, 0.87, 0.052, 1, 0.026);
  const plastic = colors.map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.55 }),
  );
  const pieces: T.Group[] = [];
  const tiles: T.Mesh[] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue;
        const piece = new T.Group();
        piece.position.set(x, y, z);
        piece.add(new T.Mesh(body, dark));
        scene.add(piece);
        pieces.push(piece);
      }
  stickers.forEach(({ position, normal }, i) => {
    const mesh = new T.Mesh(tile, plastic[0]);
    mesh.position.copy(normal).multiplyScalar(0.495);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
    mesh.userData.index = i;
    pieces.find((p) => p.position.equals(position))!.add(mesh);
    tiles.push(mesh);
  });
  const indicator = new T.Group();
  const line = new T.MeshBasicMaterial({
    color: "#a9ff62",
    depthTest: false,
    transparent: true,
    opacity: 0.96,
  });
  const arc = new T.Mesh(new T.TorusGeometry(1.77, 0.024, 8, 64, 1.65), line);
  const head = new T.Mesh(new T.ConeGeometry(0.12, 0.26, 16), line);
  head.position.set(1.77, 0, 0);
  head.rotation.z = Math.PI;
  indicator.add(arc, head);
  indicator.visible = false;
  scene.add(indicator);
  const ghostLayer = new T.Group();
  const previews = plastic.map((m) => {
    const clone = m.clone();
    clone.transparent = true;
    clone.opacity = 0.65;
    clone.depthWrite = false;
    return clone;
  });
  const previewTiles = tiles.map((t) => {
    const m = new T.Mesh(tile, previews[0]);
    m.quaternion.copy(t.quaternion);
    ghostLayer.add(m);
    return m;
  });
  const positions = pieces.map((p) => p.position.clone());
  scene.add(ghostLayer);
  function paint(
    value: string,
    next?: string,
    expanded = false,
    ghost = false,
  ) {
    const distance = expanded ? 1.4 : 1;
    pieces.forEach((p, i) =>
      p.position.copy(positions[i]).multiplyScalar(distance),
    );
    ghostLayer.visible = ghost && !!next;
    if (ghost && next) {
      const future = rotate(value, next);
      previewTiles.forEach((m, i) => {
        m.visible = value[i] !== future[i];
        m.material = previews[faces.indexOf(future[i])];
        m.position
          .copy(stickers[i].position)
          .multiplyScalar(distance)
          .addScaledVector(stickers[i].normal, 0.56);
        m.scale.set(0.78, 0.78, 1);
      });
    }
    tiles.forEach(
      (tile, i) => (tile.material = plastic[faces.indexOf(value[i])]),
    );
    indicator.visible = !!next;
    if (next) {
      const { axis, angle } = turn(next);
      indicator.position.copy(axis).multiplyScalar(distance + 0.54);
      indicator.scale.setScalar(distance);
      indicator.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
      indicator.scale.y *= angle > 0 ? -1 : 1;
    }
    render();
  }
  let frame = 0;
  function animate(move: string, duration: number, done: () => void) {
    const { axis, angle } = turn(move);
    const layer = new T.Group();
    scene.add(layer);
    indicator.visible = false;
    ghostLayer.visible = false;
    pieces
      .filter((p, i) => positions[i].dot(axis) === 1)
      .forEach((p) => layer.add(p));
    const start = performance.now();
    function tick(t: number) {
      const f = Math.min(1, Math.max(0, (t - start) / duration));
      layer.setRotationFromAxisAngle(axis, angle * f * f * (3 - 2 * f));
      render();
      if (f < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      scene.add(...layer.children.slice());
      scene.remove(layer);
      done();
    }
    frame = requestAnimationFrame(tick);
  }
  let down = new T.Vector2();
  canvas.onpointerdown = (e) => down.set(e.clientX, e.clientY);
  canvas.onpointerup = (e) => {
    if (down.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 5) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const hit = ray.intersectObjects(pieces, true)[0];
    if (hit && hit.object.userData.index != null)
      pick(hit.object.userData.index);
  };
  return {
    paint,
    animate,
    home,
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      orbit.dispose();
      renderer.dispose();
      for (const resource of [
        dark,
        body,
        tile,
        line,
        arc.geometry,
        head.geometry,
        ...plastic,
        ...previews,
      ])
        resource.dispose();
    },
  };
}

import { Vector3 } from 'three';
import { timeOfDay } from './town.js';

// One exposure per shoot. Use the real bridge and moving boat at shutter
// time, independently of the visitor's view. Restore every borrowed camera
// setting before the ordinary film pass and the player's postcard capture.
export function bridgePhotos(life, camera, canvas) {
  const { state, cast } = life;
  const roll = [];
  let selectedIssue, albumIssue;
  function update() {
    if (state.people.Bianca.issue !== selectedIssue) {
      selectedIssue = state.people.Bianca.issue;
      const print = roll.find((photo) => photo.day === selectedIssue);
      if (print) print.accepted = true;
    }
    if (state.people.Gino.issue !== albumIssue) {
      albumIssue = state.people.Gino.issue;
      const print = roll.find((photo) => photo.day === albumIssue);
      if (print) print.collected = true;
    }
  }
  const photographer = cast.get('Marta').group;
  const lens = photographer.userData.rangefinder.lens;
  const towards = new Vector3();
  function expose(draw) {
    const job = state.people.Marta.task;
    if (job.place !== 'portrait' || !job.arrived || job.age < 1.12 || job.exposed || photographer.userData.hello)
      return;
    // Let a passer clear the gap between the lens and the far parapet.
    // The shutter can wait, but the rest of the street keeps moving.
    const p = photographer.position, q = cast.get('Gino').group.position;
    const portrait = p.distanceTo(q) < 2.15 && q.z < p.z - 0.6;
    if (job.age < job.seconds - 0.58) {
      for (const {group} of cast.values()) {
        const other = group.position;
        if (other === p || (portrait && other === q)) continue;
        const depth = p.z - other.z;
        if (depth > 0.06 && depth < 2.1 && Math.abs(other.x - p.x) < 0.49 + depth * 0.54) return;
      }
    }
    job.exposed = true;
    const origin = new Vector3();
    if (lens.visible && p.distanceTo(camera.position) < 58) lens.getWorldPosition(origin);
    else origin.set(p.x, p.y + 1.49, p.z - 0.21);
    origin.z -= 0.062;
    if (portrait) towards.set(q.x + 0.24, q.y + 1.33, q.z);
    else towards.set(p.x + 0.08, p.y + 1.63, p.z - 9);
    const src = photograph(camera, canvas, draw, origin, towards, portrait ? 65 : 59, cast, photographer);
    if (!src) return;
    roll.unshift({ src, portrait, day: state.day, time: timeOfDay(state.t), taken: state.t });
    if (roll.length > 8) roll.pop();
  }
  return { roll, expose, update };
}

// The public feed has its own viewpoints. Never use the player's current
// view or their private roll, even when the shutter fires on the same frame.
const scenes = {
  morning: ['拱廊下的面包店', [-7.3, 1.96, -7.9], [-10.9, 1.8, -5.2], 57],
  baked: ['刚出炉的面包', [-9.85, 1.39, -2.49], [-10.94, 1.06, -2.75], 43],
  qualified: ['莱奥和师傅在面包店', [-8.31, 1.61, -5.12], [-9.94, 1.34, -4.83], 52],
  delivered: ['花店门前的花车', [7.53, 1.61, -12.92], [10.51, 1.16, -13.42], 56],
  closed: ['面包店外的街角', [-6.7, 1.6, -2], [-10.9, 1.92, -5.8], 60],
  market: ['钟楼广场的明信片架', [-9.47, 1.48, -18.16], [-10.52, 1.19, -18.64], 54],
};

export function newsPhoto(kind, camera, canvas, draw, cast) {
  if (!Object.hasOwn(scenes, kind)) return;
  const [alt, from, to, fov] = scenes[kind];
  // Keep the same 3:2 composition when the window is taller than the print.
  const angle = Math.tan(fov * Math.PI / 360) * Math.max(1, 1.5 / camera.aspect);
  const src = photograph(camera, canvas, draw, new Vector3(...from), new Vector3(...to),
    Math.atan(angle) * 360 / Math.PI, cast);
  if (src && src !== 'data:,') return { alt, src };
}

function photograph(camera, canvas, draw, origin, target, fov, cast, photographer) {
  const pos = camera.position.clone(), rotation = camera.quaternion.clone();
  const lens = camera.fov, scope = camera.userData.scope;
  const visibility = [];
  try {
    for (const { group } of cast.values()) {
      visibility.push([group, group.visible]);
      const p = group.position;
      // Keep someone standing directly over a public viewpoint out of the lens.
      group.visible = photographer
        ? group !== photographer && p.distanceTo(photographer.position) < 59
        : Math.hypot(p.x - origin.x, p.z - origin.z) > 0.85 && p.distanceTo(origin) < 59;
    }
    camera.position.copy(origin);
    camera.userData.scope = false;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
    draw();
    const negative = document.createElement('canvas');
    negative.width = 900;
    negative.height = 600;
    const context = negative.getContext('2d', { alpha: false });
    if (!context || !canvas.width || !canvas.height) return;
    const scale = Math.min(canvas.width / 900, canvas.height / 600);
    context.drawImage(canvas, (canvas.width - 900 * scale) / 2, (canvas.height - 600 * scale) / 2,
      900 * scale, 600 * scale, 0, 0, 900, 600);
    return negative.toDataURL('image/jpeg', 0.92);
  } finally {
    for (const [group, visible] of visibility) group.visible = visible;
    camera.position.copy(pos);
    camera.quaternion.copy(rotation);
    camera.userData.scope = scope;
    camera.fov = lens;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

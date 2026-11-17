import * as THREE from 'three';

/**
 * "El técnico sin rostro": figura original del juego. Overol oscuro, casco gastado, chaleco
 * con cintas reflectivas que brillan con la luz de la puerta o el infrarrojo de las cámaras,
 * y una credencial con un LED rojo. Proporciones algo alargadas para que inquiete.
 */
export interface ThreatFigure {
  readonly group: THREE.Group;
  place(position: THREE.Vector3, faces: THREE.Vector3): void;
  setRevealed(revealed: boolean): void;
  /** Mira al punto indicado (por ejemplo, al jugador cuando está en la puerta). */
  watch(target: THREE.Vector3 | null): void;
  update(time: number, delta: number, reduceMotion: boolean): void;
}

function capsule(
  radius: number,
  length: number,
  material: THREE.Material,
  position: [number, number, number],
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
  mesh.position.set(...position);
  return mesh;
}

export function buildThreatFigure(): ThreatFigure {
  const group = new THREE.Group();
  const cloth = new THREE.MeshLambertMaterial({ color: 0x11141b });
  const shadow = new THREE.MeshLambertMaterial({ color: 0x040506 });
  const helmet = new THREE.MeshLambertMaterial({ color: 0x5f5530 });
  const vest = new THREE.MeshLambertMaterial({ color: 0x2f3a16, emissive: 0x000000 });
  const strip = new THREE.MeshLambertMaterial({ color: 0x7d838e, emissive: 0x000000 });
  const led = new THREE.MeshBasicMaterial({ color: 0xff2d4a });

  group.add(capsule(0.085, 0.8, cloth, [-0.11, 0.49, 0]));
  group.add(capsule(0.085, 0.8, cloth, [0.11, 0.49, 0]));

  const torso = new THREE.Group();
  torso.position.y = 1.25;
  const body = capsule(0.2, 0.42, cloth, [0, 0, 0]);
  body.scale.z = 0.72;
  const vestShell = capsule(0.212, 0.36, vest, [0, 0.02, 0]);
  vestShell.scale.z = 0.76;
  torso.add(body, vestShell);
  for (const y of [-0.08, 0.12]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.045, 0.33), strip);
    band.position.y = y;
    torso.add(band);
  }
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.06, 0.09),
    new THREE.MeshLambertMaterial({ color: 0xc9ced8 }),
  );
  badge.position.set(-0.08, 0.2, 0.162);
  const badgeLed = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), led);
  badgeLed.position.set(-0.08, 0.235, 0.168);
  torso.add(badge, badgeLed);
  group.add(torso);

  // Brazos largos y colgando.
  const leftArm = capsule(0.062, 0.7, cloth, [-0.29, 1.03, 0]);
  const rightArm = capsule(0.062, 0.7, cloth, [0.29, 1.03, 0]);
  leftArm.rotation.z = 0.07;
  rightArm.rotation.z = -0.07;
  group.add(leftArm, rightArm);

  // Cabeza sin rostro con casco.
  const head = new THREE.Group();
  head.position.y = 1.7;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), shadow));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    helmet,
  );
  dome.position.y = 0.035;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.014, 22), helmet);
  brim.position.y = 0.035;
  head.add(dome, brim);
  group.add(head);

  const watchTarget = new THREE.Vector3();
  let watching = false;
  const headQuat = new THREE.Quaternion();
  const helper = new THREE.Object3D();

  return {
    group,
    place(position, faces) {
      group.position.copy(position);
      group.rotation.set(0, Math.atan2(faces.x - position.x, faces.z - position.z), 0);
    },
    setRevealed(revealed) {
      strip.emissive.setHex(revealed ? 0xcfd9ff : 0x000000);
      vest.emissive.setHex(revealed ? 0x1c240a : 0x000000);
    },
    watch(target) {
      watching = target !== null;
      if (target) watchTarget.copy(target);
    },
    update(time, delta, reduceMotion) {
      // LED de la credencial: un parpadeo por segundo.
      led.color.setHex(Math.floor(time) % 2 === 0 ? 0xff2d4a : 0x3a0710);
      if (reduceMotion) {
        torso.scale.y = 1;
        head.rotation.set(0, 0, 0);
        return;
      }
      torso.scale.y = 1 + Math.sin(time * 1.6) * 0.012;
      if (watching) {
        // Gira la cabeza lentamente hacia el jugador.
        helper.position.copy(head.getWorldPosition(new THREE.Vector3()));
        helper.lookAt(watchTarget);
        const parentQuat = group.getWorldQuaternion(new THREE.Quaternion()).invert();
        headQuat.copy(parentQuat.multiply(helper.quaternion));
        head.quaternion.slerp(headQuat, Math.min(1, delta * 1.5));
      } else {
        head.rotation.set(Math.sin(time * 0.3) * 0.05, 0, Math.sin(time * 0.45) * 0.14);
      }
    },
  };
}

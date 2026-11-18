import * as THREE from 'three';

/**
 * El operador del turno de noche, hecho con formas simples (sin modelos externos): overol azul
 * oscuro, chaleco de alta visibilidad con cintas reflectivas, credencial y linterna.
 * Mira hacia −Z en su espacio local; la animación de caminar es procedural.
 */
export interface Operator {
  readonly group: THREE.Group;
  /** `speed` en m/s: decide la amplitud del paso; 0 es estar quieto. */
  update(delta: number, speed: number, reduceMotion: boolean): void;
}

const mat = {
  suit: new THREE.MeshLambertMaterial({ color: 0x1c2638 }),
  vest: new THREE.MeshLambertMaterial({ color: 0xb9d832 }),
  stripe: new THREE.MeshBasicMaterial({ color: 0xd8dde6 }),
  skin: new THREE.MeshLambertMaterial({ color: 0xa8775a }),
  hair: new THREE.MeshLambertMaterial({ color: 0x14100d }),
  boot: new THREE.MeshLambertMaterial({ color: 0x0c0d10 }),
  badge: new THREE.MeshBasicMaterial({ color: 0xe9edf2 }),
  torch: new THREE.MeshLambertMaterial({ color: 0x2a2d33 }),
};

function limb(radius: number, length: number, material: THREE.Material): THREE.Group {
  // El pivote queda arriba (cadera u hombro) para que la extremidad gire como un péndulo.
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material);
  mesh.position.y = -(length / 2 + radius);
  pivot.add(mesh);
  return pivot;
}

export function buildOperator(): Operator {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const legs = [-0.1, 0.1].map((x) => {
    const leg = limb(0.075, 0.72, mat.suit);
    leg.position.set(x, 0.95, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.24), mat.boot);
    boot.position.set(0, -0.91, -0.04);
    leg.add(boot);
    body.add(leg);
    return leg;
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 4, 10), mat.suit);
  torso.scale.set(1, 1, 0.68);
  torso.position.y = 1.24;
  body.add(torso);
  const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.3, 4, 10), mat.vest);
  vest.scale.set(1, 1, 0.72);
  vest.position.y = 1.28;
  body.add(vest);
  for (const y of [1.17, 1.33]) {
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.035, 16, 1, true),
      mat.stripe,
    );
    stripe.scale.set(1, 1, 0.73);
    stripe.position.y = y;
    body.add(stripe);
  }
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.01), mat.badge);
  badge.position.set(-0.08, 1.36, -0.15);
  body.add(badge);

  const arms = [-0.25, 0.25].map((x) => {
    const arm = limb(0.06, 0.52, mat.suit);
    arm.position.set(x, 1.5, 0);
    body.add(arm);
    return arm;
  });
  // Linterna en la mano derecha (la luz real la mueve la vista, para que no tiemble).
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 8), mat.torch);
  torch.rotation.x = Math.PI / 2;
  torch.position.set(0, -0.66, -0.08);
  arms[1]?.add(torch);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 8), mat.skin);
  neck.position.y = 1.56;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat.skin);
  head.scale.set(0.92, 1.08, 1);
  head.position.y = 1.68;
  body.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    mat.hair,
  );
  hair.position.y = 1.7;
  hair.rotation.x = 0.25;
  body.add(hair);

  let phase = 0;
  let stride = 0;
  return {
    group,
    update(delta, speed, reduceMotion) {
      // El paso se abre y se cierra suave, sin saltos al empezar o parar de caminar.
      const target = Math.min(1, speed / 3);
      stride += (target - stride) * Math.min(1, delta * 8);
      phase += delta * (4 + speed * 2.2);
      const swing = reduceMotion ? 0 : Math.sin(phase) * 0.55 * stride;
      legs[0]?.rotation.set(swing, 0, 0);
      legs[1]?.rotation.set(-swing, 0, 0);
      arms[0]?.rotation.set(-swing * 0.7, 0, 0.06);
      arms[1]?.rotation.set(swing * 0.5 - 0.35 * stride - 0.2, 0, -0.06);
      body.position.y = reduceMotion ? 0 : Math.abs(Math.sin(phase)) * 0.035 * stride;
    },
  };
}

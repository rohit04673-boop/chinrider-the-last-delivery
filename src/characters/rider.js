import * as THREE from 'three';

export function buildRiderMesh(textures) {
  const rider = new THREE.Group();
  const logoTex = textures.getChinRiderLogo();
  const fabricNormal = textures.getFabric();

  const jacketRed = new THREE.MeshStandardMaterial({ color: 0xb91625, normalMap: fabricNormal, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.78, metalness: 0.04 });
  const jacketBlack = new THREE.MeshStandardMaterial({ color: 0x16191e, normalMap: fabricNormal, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.82, metalness: 0.06 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, normalMap: fabricNormal, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.52, metalness: 0.16 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.22, metalness: 0.48 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0d1d2d, roughness: 0.06, metalness: 0.94 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.85 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xb21523, normalMap: fabricNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.62, metalness: 0.06 });
  const bagLogoMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.48, metalness: 0.06 });
  const bagStrapMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.8 });

  // Torso group (leans forward slightly in natural sport-commuter posture)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.05, 0.22);
  torsoPivot.rotation.x = -0.34;
  rider.add(torsoPivot);

  // Pelvis / seat contact
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.28), pantsMat);
  pelvis.position.set(0, 0.02, 0);
  pelvis.castShadow = true;
  torsoPivot.add(pelvis);

  // Upper torso / jacket
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), jacketRed);
  chest.position.set(0, 0.33, 0);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Black side armor panels
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.25), jacketBlack);
    panel.position.set(s * 0.2, 0.32, 0.0);
    torsoPivot.add(panel);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), jacketBlack);
    shoulder.position.set(s * 0.25, 0.54, 0.0);
    shoulder.castShadow = true;
    torsoPivot.add(shoulder);

    // Upper arm reaching forward to handlebars
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.42, 8), jacketBlack);
    arm.position.set(s * 0.28, 0.43, -0.17);
    arm.rotation.x = 1.02;
    arm.rotation.z = s * -0.15;
    arm.castShadow = true;
    torsoPivot.add(arm);

    // Forearm with red cuff
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.32, 8), jacketRed);
    forearm.position.set(s * 0.31, 0.31, -0.4);
    forearm.rotation.x = 1.25;
    forearm.rotation.z = s * 0.08;
    torsoPivot.add(forearm);

    // Glove
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), jacketBlack);
    glove.position.set(s * 0.32, 0.26, -0.54);
    torsoPivot.add(glove);
  }

  // Gold ChinRider stripe across upper back/shoulders
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.26), goldMat);
  stripe.position.set(0, 0.54, 0);
  torsoPivot.add(stripe);

  // ChinRider Hard-Shell Thermal Delivery Backpack
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.34), [
    bagMat, bagMat, bagMat, bagMat, bagLogoMat, bagMat
  ]);
  bag.position.set(0, 0.34, 0.3);
  bag.castShadow = true;
  torsoPivot.add(bag);

  // Top lid lip & reflective trim on backpack
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.36), jacketBlack);
  lid.position.set(0, 0.6, 0.3);
  torsoPivot.add(lid);

  const refStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.47, 0.035, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, emissive: 0xffffff, emissiveIntensity: 0.2 })
  );
  refStrip.position.set(0, 0.16, 0.475);
  torsoPivot.add(refStrip);

  // Shoulder straps
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.29), bagStrapMat);
    strap.position.set(s * 0.13, 0.36, 0.04);
    torsoPivot.add(strap);
  }

  // Helmet & head
  const head = new THREE.Group();
  head.position.set(0, 0.72, -0.04);
  head.rotation.x = 0.24; // level gaze forward
  torsoPivot.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), jacketBlack);
  neck.position.y = -0.08;
  head.add(neck);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), helmetMat);
  shell.scale.set(0.95, 1.0, 1.12);
  shell.castShadow = true;
  head.add(shell);

  // Red aerodynamic racing crest on helmet
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.28), jacketRed);
  crest.position.set(0, 0.15, 0.02);
  head.add(crest);

  // Tinted reflective visor
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0.55, 0.9), visorMat);
  visor.position.set(0, 0.01, -0.065);
  visor.scale.set(0.95, 0.75, 0.95);
  head.add(visor);

  // Legs resting on footpegs
  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.42, 8), pantsMat);
    thigh.position.set(s * 0.21, 0.92, 0.02);
    thigh.rotation.x = 1.08;
    thigh.rotation.z = s * -0.14;
    thigh.castShadow = true;
    rider.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 8), pantsMat);
    shin.position.set(s * 0.25, 0.65, -0.14);
    shin.rotation.x = -0.25;
    shin.castShadow = true;
    rider.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.22), bootMat);
    boot.position.set(s * 0.25, 0.43, -0.18);
    rider.add(boot);
  }

  return { group: rider, torsoPivot, head };
}

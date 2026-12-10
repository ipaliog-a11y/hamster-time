import * as THREE from 'three';

/**
 * Cute miniature cozy ambulance sized to comfortably carry a hamster.
 * Local +Z = front cab/headlights, local -Z = rear double doors opening to a cozy cabin.
 */
export class CuteAmbulance {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly wheels: THREE.Object3D[] = [];
  private readonly leftDoorPivot = new THREE.Group();
  private readonly rightDoorPivot = new THREE.Group();
  private readonly redBeaconMat: THREE.MeshStandardMaterial;
  private readonly blueBeaconMat: THREE.MeshStandardMaterial;
  private readonly beaconLight: THREE.PointLight;
  private sirenPhase = 0;
  private drivePhase = 0;
  private doorAngle = 0;

  constructor(shadowTex: THREE.CanvasTexture) {
    this.root.name = 'CuteHamsterAmbulance';

    // Soft ground contact shadow
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.55),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.008;
    this.root.add(shadowPlane);

    this.root.add(this.bodyGroup);

    const whiteBodyMat = new THREE.MeshStandardMaterial({
      color: '#FAF6EE',
      roughness: 0.4,
      metalness: 0.06,
    });
    const redStripeMat = new THREE.MeshStandardMaterial({
      color: '#D64541',
      roughness: 0.45,
      metalness: 0.05,
    });
    const mintInteriorMat = new THREE.MeshStandardMaterial({
      color: '#DDEEE4',
      roughness: 0.85,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      color: '#F7E7CE',
      roughness: 0.9,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#9ECAE1',
      roughness: 0.16,
      metalness: 0.25,
    });
    const bumperMat = new THREE.MeshStandardMaterial({
      color: '#E0D9CE',
      roughness: 0.35,
      metalness: 0.35,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#FFF6C8',
      emissive: '#FFE88A',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      color: '#D9433E',
      emissive: '#B82520',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#342E2B',
      roughness: 0.85,
    });
    const hubMat = new THREE.MeshStandardMaterial({
      color: '#EFE7DA',
      roughness: 0.45,
      metalness: 0.15,
    });

    // Chassis base floor (leaves rear cabin hollow so hamster can visibly enter)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 1.16), whiteBodyMat);
    chassis.position.set(0, 0.16, 0.0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.bodyGroup.add(chassis);

    // Front cab block (+Z)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.42), whiteBodyMat);
    cab.position.set(0, 0.41, 0.35);
    cab.castShadow = true;
    cab.receiveShadow = true;
    this.bodyGroup.add(cab);

    // Rounded cute nose hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.14), whiteBodyMat);
    hood.position.set(0, 0.29, 0.58);
    hood.castShadow = true;
    this.bodyGroup.add(hood);

    // Windshield & side cab windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.06), glassMat);
    windshield.position.set(0, 0.46, 0.555);
    windshield.rotation.x = -0.18;
    this.bodyGroup.add(windshield);

    const sideCabGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.26), glassMat);
    sideCabGlassL.position.set(-0.325, 0.46, 0.36);
    this.bodyGroup.add(sideCabGlassL);

    const sideCabGlassR = sideCabGlassL.clone();
    sideCabGlassR.position.x = 0.325;
    this.bodyGroup.add(sideCabGlassR);

    // Rear medical box shell (hollow interior: left wall, right wall, roof, cozy floor mat)
    const wallThick = 0.055;
    const boxLength = 0.72;
    const boxHeight = 0.5;
    const boxCenterZ = -0.21;

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, boxHeight, boxLength),
      whiteBodyMat
    );
    leftWall.position.set(-0.34 + wallThick * 0.5, 0.46, boxCenterZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.bodyGroup.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, boxHeight, boxLength),
      whiteBodyMat
    );
    rightWall.position.set(0.34 - wallThick * 0.5, 0.46, boxCenterZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    this.bodyGroup.add(rightWall);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.07, boxLength + 0.04),
      whiteBodyMat
    );
    roof.position.set(0, 0.71, boxCenterZ);
    roof.castShadow = true;
    this.bodyGroup.add(roof);

    // Cozy interior partition & pastel cushion bed inside cabin
    const innerBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.46, 0.04),
      mintInteriorMat
    );
    innerBack.position.set(0, 0.44, 0.14);
    this.bodyGroup.add(innerBack);

    const cabinCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.06, 0.52),
      cushionMat
    );
    cabinCushion.position.set(0, 0.23, -0.2);
    this.bodyGroup.add(cabinCushion);

    // Coral-red lower stripe along left, right, and front
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.085, 1.14), redStripeMat);
    stripeL.position.set(-0.342, 0.25, 0.0);
    this.bodyGroup.add(stripeL);

    const stripeR = stripeL.clone();
    stripeR.position.x = 0.342;
    this.bodyGroup.add(stripeR);

    const stripeFront = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.065, 0.015), redStripeMat);
    stripeFront.position.set(0, 0.25, 0.652);
    this.bodyGroup.add(stripeFront);

    // Medical Red Cross emblems on both sides and on the roof
    const addCross = (x: number, y: number, z: number, rotY: number, rotX = 0, scale = 1) => {
      const cross = new THREE.Group();
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.055 * scale, 0.018), redStripeMat);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.055 * scale, 0.18 * scale, 0.018), redStripeMat);
      cross.add(barH, barV);
      cross.position.set(x, y, z);
      cross.rotation.set(rotX, rotY, 0);
      this.bodyGroup.add(cross);
    };
    addCross(-0.346, 0.49, -0.2, -Math.PI / 2, 0, 1.05);
    addCross(0.346, 0.49, -0.2, Math.PI / 2, 0, 1.05);
    addCross(0, 0.752, -0.22, 0, -Math.PI / 2, 1.15);

    // Cute front & rear bumpers
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.08), bumperMat);
    frontBumper.position.set(0, 0.145, 0.64);
    this.bodyGroup.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.07), bumperMat);
    rearBumper.position.set(0, 0.145, -0.59);
    this.bodyGroup.add(rearBumper);

    // Headlights & taillights
    const headGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.03, 14);
    headGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.21, 0.21]) {
      const hl = new THREE.Mesh(headGeo, headlightMat);
      hl.position.set(sx, 0.29, 0.655);
      this.bodyGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.025), taillightMat);
      tl.position.set(sx * 1.18, 0.25, -0.578);
      this.bodyGroup.add(tl);
    }

    // Rear Double Doors (hinged at outer edges so they swing outward cleanly)
    const doorWidth = 0.29;
    const doorHeight = 0.46;

    this.leftDoorPivot.position.set(-0.30, 0.45, -0.57);
    const leftDoorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, 0.04),
      whiteBodyMat
    );
    leftDoorMesh.position.set(doorWidth * 0.5, 0, 0);
    leftDoorMesh.castShadow = true;
    const leftDoorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.15, 0.048),
      glassMat
    );
    leftDoorGlass.position.set(doorWidth * 0.5, 0.08, 0);
    const leftDoorStripe = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, 0.075, 0.046),
      redStripeMat
    );
    leftDoorStripe.position.set(doorWidth * 0.5, -0.13, 0);
    this.leftDoorPivot.add(leftDoorMesh, leftDoorGlass, leftDoorStripe);
    this.bodyGroup.add(this.leftDoorPivot);

    this.rightDoorPivot.position.set(0.30, 0.45, -0.57);
    const rightDoorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, 0.04),
      whiteBodyMat
    );
    rightDoorMesh.position.set(-doorWidth * 0.5, 0, 0);
    rightDoorMesh.castShadow = true;
    const rightDoorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.15, 0.048),
      glassMat
    );
    rightDoorGlass.position.set(-doorWidth * 0.5, 0.08, 0);
    const rightDoorStripe = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, 0.075, 0.046),
      redStripeMat
    );
    rightDoorStripe.position.set(-doorWidth * 0.5, -0.13, 0);
    this.rightDoorPivot.add(rightDoorMesh, rightDoorGlass, rightDoorStripe);
    this.bodyGroup.add(this.rightDoorPivot);

    // Cute Roof Siren Lightbar (alternating red & blue beacons)
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.11), bumperMat);
    barBase.position.set(0, 0.755, 0.06);
    this.bodyGroup.add(barBase);

    this.redBeaconMat = new THREE.MeshStandardMaterial({
      color: '#FF5A55',
      emissive: '#FF2E2A',
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    this.blueBeaconMat = new THREE.MeshStandardMaterial({
      color: '#5AA8FF',
      emissive: '#2B82FF',
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });

    const domeGeo = new THREE.CapsuleGeometry(0.042, 0.035, 6, 10);
    domeGeo.rotateZ(Math.PI / 2);
    const redDome = new THREE.Mesh(domeGeo, this.redBeaconMat);
    redDome.position.set(-0.095, 0.79, 0.06);
    this.bodyGroup.add(redDome);

    const blueDome = new THREE.Mesh(domeGeo, this.blueBeaconMat);
    blueDome.position.set(0.095, 0.79, 0.06);
    this.bodyGroup.add(blueDome);

    this.beaconLight = new THREE.PointLight('#FF5555', 0, 3.2, 2);
    this.beaconLight.position.set(0, 0.92, 0.06);
    this.bodyGroup.add(this.beaconLight);

    // 4 chunky toy wheels with cream hubcaps
    const tireGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.085, 18);
    tireGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.092, 12);
    hubGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.096, 0.022, 0.085);

    const wheelCoords: Array<[number, number, number]> = [
      [-0.33, 0.115, 0.34],
      [0.33, 0.115, 0.34],
      [-0.33, 0.115, -0.32],
      [0.33, 0.115, -0.32],
    ];
    for (const [wx, wy, wz] of wheelCoords) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, hubMat);
      const spoke = new THREE.Mesh(spokeGeo, redStripeMat);
      wheelGroup.add(tire, hub, spoke);
      this.root.add(wheelGroup);
      this.wheels.push(wheelGroup);
    }
  }

  /**
   * Returns the world position right behind the rear doors where the hamster walks before hopping in.
   */
  public getRearEntryWorldPos(out: THREE.Vector3, offsetBack = 0.85): THREE.Vector3 {
    out.set(0, 0, -offsetBack);
    this.root.localToWorld(out);
    out.y = 0;
    return out;
  }

  /**
   * Returns the world position inside the cozy cabin cushion.
   */
  public getCabinWorldPos(out: THREE.Vector3): THREE.Vector3 {
    out.set(0, 0.26, -0.18);
    this.root.localToWorld(out);
    return out;
  }

  public update(
    dt: number,
    forwardSpeed: number,
    targetDoorOpen: number,
    sirenActive: boolean
  ): void {
    const safeDt = Math.min(dt, 0.05);

    // Spin wheels proportionally to speed
    const wheelRadius = 0.115;
    const wheelDelta = (forwardSpeed * safeDt) / wheelRadius;
    for (const w of this.wheels) {
      w.rotation.x += wheelDelta;
    }

    // Gentle cozy suspension bounce while moving
    if (Math.abs(forwardSpeed) > 0.05) {
      this.drivePhase += safeDt * 14;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.drivePhase)) * 0.015;
      this.bodyGroup.rotation.z = Math.sin(this.drivePhase * 0.5) * 0.018;
    } else {
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0, 10, safeDt);
      this.bodyGroup.rotation.z = THREE.MathUtils.damp(this.bodyGroup.rotation.z, 0, 10, safeDt);
    }

    // Smoothly swing rear double doors open/closed
    const desiredAngle = THREE.MathUtils.clamp(targetDoorOpen, 0, 1) * 1.95;
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, desiredAngle, 7.5, safeDt);
    this.leftDoorPivot.rotation.y = -this.doorAngle;
    this.rightDoorPivot.rotation.y = this.doorAngle;

    // Alternating red/blue roof beacon flash
    if (sirenActive) {
      this.sirenPhase += safeDt * 9.5;
      const redOn = Math.sin(this.sirenPhase) >= 0;
      this.redBeaconMat.emissiveIntensity = redOn ? 2.4 : 0.25;
      this.blueBeaconMat.emissiveIntensity = redOn ? 0.25 : 2.4;
      this.beaconLight.color.set(redOn ? '#FF5555' : '#559EFF');
      this.beaconLight.intensity = 1.6;
    } else {
      this.redBeaconMat.emissiveIntensity = 0.2;
      this.blueBeaconMat.emissiveIntensity = 0.2;
      this.beaconLight.intensity = 0;
    }
  }
}

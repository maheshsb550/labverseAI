import { Component, type ErrorInfo, type ReactNode, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { SubjectId } from "../data/subjects";

export interface PointingTarget {
  subject: SubjectId;
  /** Normalized horizontal offset from robot center (-1 = left, 0 = center, +1 = right) */
  nx: number;
  /** Normalized vertical offset from robot center (+1 = below robot) */
  ny: number;
  /** Exact screen-space angle in radians: atan2(dx, dy) */
  angle: number;
}

export interface InteractiveRobotProps {
  pointingTarget: PointingTarget | null;
  celebratingSubject: SubjectId | null;
  reducedMotion?: boolean;
}

interface CursorState {
  x: number;
  y: number;
  active: boolean;
  lastMoveTime: number;
}

/**
 * Generates a lightweight procedural studio environment map so the robot's
 * glossy black visor and pearl-white shell have crisp realistic reflections
 * with zero external network assets.
 */
function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color("#eef5ff");

    // Soft overhead softbox panel
    const topLight = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide })
    );
    topLight.position.set(0, 7, 2);
    topLight.rotation.x = Math.PI / 2;
    envScene.add(topLight);

    // Cool sky-blue left softbox
    const leftLight = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 8),
      new THREE.MeshBasicMaterial({ color: "#dbeafe", side: THREE.DoubleSide })
    );
    leftLight.position.set(-8, 2, 3);
    leftLight.rotation.y = Math.PI / 2.2;
    envScene.add(leftLight);

    // Clean warm-white right fill softbox
    const rightLight = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 8),
      new THREE.MeshBasicMaterial({ color: "#f8fafc", side: THREE.DoubleSide })
    );
    rightLight.position.set(8, 2, 3);
    rightLight.rotation.y = -Math.PI / 2.2;
    envScene.add(rightLight);

    // Subtle cyan accent strip for visor sheen
    const accentStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 1.4),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", side: THREE.DoubleSide })
    );
    accentStrip.position.set(0, 3.5, 8);
    accentStrip.rotation.y = Math.PI;
    envScene.add(accentStrip);

    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;

    return () => {
      scene.environment = null;
      envRT.dispose();
      pmrem.dispose();
      envScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    };
  }, [gl, scene]);

  return null;
}

/**
 * Smooth radial contact shadow beneath the hovering robot.
 */
function ContactShadow({
  shadowRef,
}: {
  shadowRef: React.RefObject<THREE.Mesh | null>;
}) {
  const texture = useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        4,
        size / 2,
        size / 2,
        size / 2
      );
      grad.addColorStop(0, "rgba(15, 23, 42, 0.22)");
      grad.addColorStop(0.45, "rgba(37, 99, 235, 0.09)");
      grad.addColorStop(1, "rgba(37, 99, 235, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  return (
    <mesh
      ref={shadowRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -1.62, 0]}
    >
      <planeGeometry args={[2.5, 2.5]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        opacity={0.9}
      />
    </mesh>
  );
}

/**
 * Builds an organic, rounded Nexbot-style torso profile via LatheGeometry.
 */
function createTorsoGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.78),
    new THREE.Vector2(0.24, -0.77),
    new THREE.Vector2(0.42, -0.68),
    new THREE.Vector2(0.55, -0.46),
    new THREE.Vector2(0.64, -0.14),
    new THREE.Vector2(0.68, 0.20),
    new THREE.Vector2(0.64, 0.48),
    new THREE.Vector2(0.52, 0.68),
    new THREE.Vector2(0.34, 0.76),
    new THREE.Vector2(0.001, 0.78),
  ];
  return new THREE.LatheGeometry(points, 48);
}

/**
 * Builds a smooth rounded squircle visor plate for the robot's glossy black face.
 */
function createVisorGeometry(): THREE.ExtrudeGeometry {
  const w = 0.66;
  const h = 0.39;
  const r = 0.17;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.07,
    curveSegments: 24,
  });
  geom.center();
  return geom;
}

const ACCENT_COLORS: Record<SubjectId, string> = {
  ddco: "#38bdf8",
  iot: "#2dd4bf",
  chemistry: "#a78bfa",
};

interface RobotModelProps {
  pointingTarget: PointingTarget | null;
  celebratingSubject: SubjectId | null;
  reducedMotion: boolean;
  cursorRef: React.MutableRefObject<CursorState>;
}

function RobotModel({
  pointingTarget,
  celebratingSubject,
  reducedMotion,
  cursorRef,
}: RobotModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesGroupRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const smileRef = useRef<THREE.Mesh>(null);
  const chestGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const leftEyeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightEyeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  // Articulated arms: Left = screen-right (+X), Right = screen-left (-X)
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const leftHandRef = useRef<THREE.Group>(null);
  const leftIndexFingerRef = useRef<THREE.Mesh>(null);

  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const rightHandRef = useRef<THREE.Group>(null);
  const rightIndexFingerRef = useRef<THREE.Mesh>(null);

  // Internal animation timers
  const mountTimeRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number>(2.4);
  const blinkProgressRef = useRef<number>(0);
  const celebrationStartRef = useRef<number | null>(null);
  const targetColor = useMemo(() => new THREE.Color("#38bdf8"), []);

  const torsoGeometry = useMemo(() => createTorsoGeometry(), []);
  const visorGeometry = useMemo(() => createVisorGeometry(), []);

  useEffect(() => {
    return () => {
      torsoGeometry.dispose();
      visorGeometry.dispose();
    };
  }, [torsoGeometry, visorGeometry]);

  useEffect(() => {
    if (celebratingSubject) {
      celebrationStartRef.current = performance.now();
    } else {
      celebrationStartRef.current = null;
    }
  }, [celebratingSubject]);

  // Shared premium materials
  const materials = useMemo(() => {
    const shell = new THREE.MeshPhysicalMaterial({
      color: "#f8fafc",
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      reflectivity: 0.85,
    });

    const trim = new THREE.MeshPhysicalMaterial({
      color: "#dbeafe",
      roughness: 0.25,
      metalness: 0.18,
      clearcoat: 0.6,
    });

    const joint = new THREE.MeshStandardMaterial({
      color: "#1e293b",
      roughness: 0.35,
      metalness: 0.55,
    });

    const visor = new THREE.MeshPhysicalMaterial({
      color: "#030712",
      roughness: 0.1,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85,
      envMapIntensity: 0.16,
    });

    const softGlow = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#38bdf8",
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    return { shell, trim, joint, visor, softGlow };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (mountTimeRef.current === null) {
      mountTimeRef.current = t;
    }
    const elapsedSinceMount = t - mountTimeRef.current;
    const smooth = reducedMotion ? 1 : 1 - Math.exp(-7.5 * delta);
    const armSmooth = reducedMotion ? 1 : 1 - Math.exp(-8.5 * delta);
    const eyeSmooth = reducedMotion ? 1 : 1 - Math.exp(-12 * delta);

    const isCelebrating = celebratingSubject !== null;
    const isPointing = pointingTarget !== null && !isCelebrating;
    const isWaving =
      !reducedMotion &&
      !isPointing &&
      !isCelebrating &&
      elapsedSinceMount < 2.5;

    // Check cursor recency (return to relaxed idle after 3.8s without motion)
    const now = performance.now();
    const cursor = cursorRef.current;
    const cursorActive =
      cursor.active && now - cursor.lastMoveTime < 3800 && !isPointing && !isCelebrating;

    // --- 1. Hovering & Celebration vertical bounce ---
    let hoverY = reducedMotion ? 0 : Math.sin(t * 2.1) * 0.065;
    let celebrationSpin = 0;
    if (isCelebrating && celebrationStartRef.current !== null) {
      const celT = Math.min((now - celebrationStartRef.current) / 420, 1);
      hoverY += Math.sin(celT * Math.PI) * 0.28;
      celebrationSpin = Math.sin(celT * Math.PI * 2) * 0.14;
    }

    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        hoverY,
        smooth
      );
    }

    if (shadowRef.current) {
      const shadowScale = 1 - hoverY * 0.55;
      shadowRef.current.scale.set(shadowScale, shadowScale, 1);
    }

    // --- 2. Target Head, Body & Eye orientations ---
    let targetBodyY = 0;
    let targetBodyZ = 0;
    let targetBodyX = 0;
    let targetHeadY = 0;
    let targetHeadX = 0;
    let targetHeadZ = 0;
    let targetEyeX = 0;
    let targetEyeY = 0;

    if (isCelebrating) {
      targetBodyY = celebrationSpin;
      targetBodyX = -0.05;
      targetHeadX = -0.14;
      targetHeadZ = Math.sin(t * 14) * 0.08;
      targetEyeY = 0.03;
    } else if (isPointing && pointingTarget) {
      const { nx, ny } = pointingTarget;
      // Turn body gently toward hovered card
      targetBodyY = THREE.MathUtils.clamp(nx * 0.34, -0.38, 0.38);
      targetBodyZ = THREE.MathUtils.clamp(-nx * 0.06, -0.08, 0.08);
      targetBodyX = THREE.MathUtils.clamp(ny * 0.07, 0.02, 0.1);

      // Head looks accurately toward the card
      targetHeadY = THREE.MathUtils.clamp(nx * 0.42, -0.45, 0.45);
      targetHeadX = THREE.MathUtils.clamp(ny * 0.24, 0.08, 0.32);
      targetHeadZ = THREE.MathUtils.clamp(-nx * 0.08, -0.1, 0.1);

      // Eyes glance further in that direction
      targetEyeX = THREE.MathUtils.clamp(nx * 0.11, -0.12, 0.12);
      targetEyeY = THREE.MathUtils.clamp(-ny * 0.07, -0.09, 0.04);
    } else if (isWaving) {
      targetBodyY = -0.08;
      targetBodyZ = 0.04;
      targetHeadY = 0.06;
      targetHeadX = -0.04;
      targetHeadZ = -0.11;
      targetEyeX = 0.02;
      targetEyeY = 0.015;
    } else if (cursorActive) {
      // Smooth cursor following
      targetBodyY = THREE.MathUtils.clamp(cursor.x * 0.22, -0.24, 0.24);
      targetBodyZ = THREE.MathUtils.clamp(-cursor.x * 0.04, -0.05, 0.05);
      targetBodyX = THREE.MathUtils.clamp(cursor.y * 0.05, -0.06, 0.06);

      targetHeadY = THREE.MathUtils.clamp(cursor.x * 0.44, -0.46, 0.46);
      targetHeadX = THREE.MathUtils.clamp(cursor.y * 0.26, -0.24, 0.28);
      targetHeadZ = THREE.MathUtils.clamp(-cursor.x * 0.07, -0.09, 0.09);

      targetEyeX = THREE.MathUtils.clamp(cursor.x * 0.11, -0.11, 0.11);
      targetEyeY = THREE.MathUtils.clamp(-cursor.y * 0.075, -0.08, 0.08);
    } else if (!reducedMotion) {
      // Gentle relaxed idle breathing
      targetBodyY = Math.sin(t * 0.7) * 0.04;
      targetHeadY = Math.sin(t * 0.9) * 0.05;
      targetHeadX = Math.sin(t * 1.1) * 0.025;
    }

    if (bodyRef.current) {
      bodyRef.current.rotation.y = THREE.MathUtils.lerp(
        bodyRef.current.rotation.y,
        targetBodyY,
        smooth
      );
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(
        bodyRef.current.rotation.x,
        targetBodyX,
        smooth
      );
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(
        bodyRef.current.rotation.z,
        targetBodyZ,
        smooth
      );
    }

    if (headRef.current) {
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        targetHeadY,
        smooth
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetHeadX,
        smooth
      );
      headRef.current.rotation.z = THREE.MathUtils.lerp(
        headRef.current.rotation.z,
        targetHeadZ,
        smooth
      );
    }

    if (eyesGroupRef.current) {
      eyesGroupRef.current.position.x = THREE.MathUtils.lerp(
        eyesGroupRef.current.position.x,
        targetEyeX,
        eyeSmooth
      );
      eyesGroupRef.current.position.y = THREE.MathUtils.lerp(
        eyesGroupRef.current.position.y,
        targetEyeY,
        eyeSmooth
      );
    }

    // --- 3. Natural Blinking & Happy Eyes ---
    blinkTimerRef.current -= delta;
    if (blinkTimerRef.current <= 0 && !reducedMotion) {
      blinkProgressRef.current = 1;
      blinkTimerRef.current = 3.2 + Math.random() * 2.4;
    }
    if (blinkProgressRef.current > 0) {
      blinkProgressRef.current = Math.max(0, blinkProgressRef.current - delta * 6.5);
    }
    const blinkFactor = Math.sin(blinkProgressRef.current * Math.PI);
    const happySquint = isCelebrating || isWaving ? 0.78 : 1;
    const eyeScaleY = Math.max(0.08, happySquint * (1 - blinkFactor * 0.9));
    const eyeScaleX = isCelebrating || isWaving ? 1.12 : 1;

    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.set(
        THREE.MathUtils.lerp(leftEyeRef.current.scale.x, eyeScaleX, eyeSmooth),
        THREE.MathUtils.lerp(leftEyeRef.current.scale.y, eyeScaleY, eyeSmooth * 1.4),
        1
      );
      rightEyeRef.current.scale.set(
        THREE.MathUtils.lerp(rightEyeRef.current.scale.x, eyeScaleX, eyeSmooth),
        THREE.MathUtils.lerp(rightEyeRef.current.scale.y, eyeScaleY, eyeSmooth * 1.4),
        1
      );
    }

    if (smileRef.current) {
      const showSmile = isCelebrating || isWaving || isPointing ? 1 : 0.35;
      smileRef.current.scale.setScalar(
        THREE.MathUtils.lerp(smileRef.current.scale.x, showSmile, eyeSmooth)
      );
    }

    // Accent glow color matches hovered/selected subject softly
    const activeSubject = celebratingSubject ?? pointingTarget?.subject ?? null;
    targetColor.set(activeSubject ? ACCENT_COLORS[activeSubject] : "#38bdf8");
    const targetEmissive = isCelebrating ? 2.1 : isPointing ? 1.7 : 1.45;
    for (const mat of [leftEyeMatRef.current, rightEyeMatRef.current]) {
      if (mat) {
        mat.color.lerp(targetColor, smooth);
        mat.emissive.lerp(targetColor, smooth);
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetEmissive,
          smooth
        );
      }
    }
    if (chestGlowRef.current) {
      chestGlowRef.current.color.lerp(targetColor, smooth);
      chestGlowRef.current.emissive.lerp(targetColor, smooth);
    }

    // --- 4. Articulated Arm Poses (Wave, Pointing to exact card, Celebrate, Idle) ---
    // Note: In Three.js camera facing +Z:
    //   rightShoulderRef is at -X (viewer's LEFT side)
    //   leftShoulderRef  is at +X (viewer's RIGHT side)
    // Default relaxed pose: arms slightly away from body, elbows gently bent forward
    let lShX = 0.08 + (reducedMotion ? 0 : Math.sin(t * 1.8) * 0.03);
    let lShZ = 0.22;
    let lShY = 0;
    let lElX = -0.32;
    let lElZ = 0;
    let lPoint = 0;

    let rShX = 0.08 + (reducedMotion ? 0 : Math.cos(t * 1.8) * 0.03);
    let rShZ = -0.22;
    let rShY = 0;
    let rElX = -0.32;
    let rElZ = 0;
    let rPoint = 0;

    if (isCelebrating) {
      // Joyful both-arms-up celebration!
      lShX = -0.35;
      lShZ = 2.35;
      lElX = -0.45;
      lElZ = Math.sin(t * 16) * 0.18;

      rShX = -0.35;
      rShZ = -2.35;
      rElX = -0.45;
      rElZ = -Math.sin(t * 16) * 0.18;
    } else if (isWaving) {
      // Friendly opening wave with viewer's right arm (+X)
      const waveOsc = Math.sin(t * 10.5) * 0.36;
      lShX = -0.28;
      lShZ = 2.15;
      lShY = -0.15;
      lElX = -0.35;
      lElZ = -0.25 + waveOsc;

      // Other arm relaxed with slight cheer
      rShX = 0.12;
      rShZ = -0.28;
      rElX = -0.4;
    } else if (isPointing && pointingTarget) {
      const { nx, ny } = pointingTarget;
      // Compute accurate pointing angle in X-Y plane
      if (nx < -0.22) {
        // Card is to the viewer's LEFT (e.g. DDCO) -> point with viewer's left arm (-X, rightShoulderRef)
        const reachAngle = THREE.MathUtils.clamp(Math.abs(nx) * 0.72 + 0.18, 0.35, 1.05);
        rShZ = -reachAngle; // Rotate outward-left
        rShX = -THREE.MathUtils.clamp(0.45 + (1 - ny) * 0.18, 0.35, 0.75); // Angle forward & slightly down
        rShY = 0.18;
        rElX = -0.1; // Straighten elbow for crisp pointing
        rPoint = 1;

        // Supporting arm stays comfortably balanced
        lShX = 0.12;
        lShZ = 0.28;
        lElX = -0.42;
      } else if (nx > 0.22) {
        // Card is to the viewer's RIGHT (e.g. Chemistry) -> point with viewer's right arm (+X, leftShoulderRef)
        const reachAngle = THREE.MathUtils.clamp(Math.abs(nx) * 0.72 + 0.18, 0.35, 1.05);
        lShZ = reachAngle; // Rotate outward-right
        lShX = -THREE.MathUtils.clamp(0.45 + (1 - ny) * 0.18, 0.35, 0.75); // Angle forward & slightly down
        lShY = -0.18;
        lElX = -0.1;
        lPoint = 1;

        rShX = 0.12;
        rShZ = -0.28;
        rElX = -0.42;
      } else {
        // Card is directly BELOW CENTER (e.g. IoT) -> point down-center with viewer's right arm (+X) angled inward
        lShZ = -0.26 + nx * 0.4; // Angle inward toward center card
        lShX = -0.62; // Forward and downward toward center card
        lShY = -0.32;
        lElX = -0.12;
        lPoint = 1;

        // Subtle balancing pose on other arm
        rShX = -0.12;
        rShZ = -0.26;
        rElX = -0.48;
      }
    }

    if (leftShoulderRef.current) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(
        leftShoulderRef.current.rotation.x,
        lShX,
        armSmooth
      );
      leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(
        leftShoulderRef.current.rotation.z,
        lShZ,
        armSmooth
      );
      leftShoulderRef.current.rotation.y = THREE.MathUtils.lerp(
        leftShoulderRef.current.rotation.y,
        lShY,
        armSmooth
      );
    }
    if (leftElbowRef.current) {
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(
        leftElbowRef.current.rotation.x,
        lElX,
        armSmooth
      );
      leftElbowRef.current.rotation.z = THREE.MathUtils.lerp(
        leftElbowRef.current.rotation.z,
        lElZ,
        armSmooth
      );
    }
    if (leftHandRef.current) {
      leftHandRef.current.rotation.x = THREE.MathUtils.lerp(
        leftHandRef.current.rotation.x,
        lPoint ? -0.15 : 0.08,
        armSmooth
      );
    }
    if (leftIndexFingerRef.current) {
      leftIndexFingerRef.current.scale.y = THREE.MathUtils.lerp(
        leftIndexFingerRef.current.scale.y,
        lPoint ? 1.45 : 0.9,
        armSmooth
      );
    }

    if (rightShoulderRef.current) {
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(
        rightShoulderRef.current.rotation.x,
        rShX,
        armSmooth
      );
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(
        rightShoulderRef.current.rotation.z,
        rShZ,
        armSmooth
      );
      rightShoulderRef.current.rotation.y = THREE.MathUtils.lerp(
        rightShoulderRef.current.rotation.y,
        rShY,
        armSmooth
      );
    }
    if (rightElbowRef.current) {
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(
        rightElbowRef.current.rotation.x,
        rElX,
        armSmooth
      );
      rightElbowRef.current.rotation.z = THREE.MathUtils.lerp(
        rightElbowRef.current.rotation.z,
        rElZ,
        armSmooth
      );
    }
    if (rightHandRef.current) {
      rightHandRef.current.rotation.x = THREE.MathUtils.lerp(
        rightHandRef.current.rotation.x,
        rPoint ? -0.15 : 0.08,
        armSmooth
      );
    }
    if (rightIndexFingerRef.current) {
      rightIndexFingerRef.current.scale.y = THREE.MathUtils.lerp(
        rightIndexFingerRef.current.scale.y,
        rPoint ? 1.45 : 0.9,
        armSmooth
      );
    }
  });

  return (
    <>
      <group ref={rootRef} position={[0, 0, 0]}>
        <group ref={bodyRef}>
          {/* === HEAD === */}
          <group ref={headRef} position={[0, 0.98, 0]}>
            {/* Main rounded white head shell (slightly wider than tall, adorable proportions) */}
            <mesh material={materials.shell} scale={[1.12, 0.92, 0.94]} castShadow>
              <sphereGeometry args={[0.78, 48, 36]} />
            </mesh>

            {/* Glossy Black Face Visor (positioned cleanly in front of head sphere z=0.733) */}
            <mesh
              geometry={visorGeometry}
              material={materials.visor}
              position={[0, -0.02, 0.665]}
              scale={[0.92, 0.92, 0.85]}
            />

            {/* Expressive Glowing Blue Eyes + Subtle Smile */}
            <group ref={eyesGroupRef} position={[0, -0.02, 0.775]}>
              {/* Left Eye (viewer's left) */}
              <mesh ref={leftEyeRef} position={[-0.24, 0.04, 0]}>
                <capsuleGeometry args={[0.072, 0.11, 12, 20]} />
                <meshStandardMaterial
                  ref={leftEyeMatRef}
                  color="#0ea5e9"
                  emissive="#38bdf8"
                  emissiveIntensity={1.45}
                  roughness={0.15}
                />
              </mesh>

              {/* Right Eye (viewer's right) */}
              <mesh ref={rightEyeRef} position={[0.24, 0.04, 0]}>
                <capsuleGeometry args={[0.072, 0.11, 12, 20]} />
                <meshStandardMaterial
                  ref={rightEyeMatRef}
                  color="#0ea5e9"
                  emissive="#38bdf8"
                  emissiveIntensity={1.45}
                  roughness={0.15}
                />
              </mesh>

              {/* Cute Subtle Glowing Smile Arc */}
              <mesh
                ref={smileRef}
                position={[0, -0.1, 0.005]}
                rotation={[0, 0, Math.PI * 1.125]}
              >
                <torusGeometry args={[0.085, 0.016, 12, 24, Math.PI * 0.75]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#38bdf8"
                  emissiveIntensity={1.35}
                  roughness={0.15}
                />
              </mesh>
            </group>

            {/* Acoustic Side Ear-Pods */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.87, 0.02, -0.02]}>
                <mesh
                  material={materials.trim}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.19, 0.22, 0.11, 28]} />
                </mesh>
                <mesh
                  material={materials.softGlow}
                  position={[side * 0.055, 0, 0]}
                  rotation={[0, Math.PI / 2, 0]}
                >
                  <torusGeometry args={[0.115, 0.018, 12, 28]} />
                </mesh>
              </group>
            ))}

            {/* Cute Top Antenna Accent */}
            <group position={[0, 0.71, -0.04]}>
              <mesh material={materials.trim}>
                <cylinderGeometry args={[0.025, 0.04, 0.18, 16]} />
              </mesh>
              <mesh position={[0, 0.12, 0]} material={materials.softGlow}>
                <sphereGeometry args={[0.055, 20, 20]} />
              </mesh>
            </group>
          </group>

          {/* === NECK JOINT === */}
          <group position={[0, 0.28, 0]}>
            <mesh material={materials.joint}>
              <cylinderGeometry args={[0.24, 0.28, 0.24, 28]} />
            </mesh>
            <mesh
              position={[0, -0.06, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.softGlow}
            >
              <torusGeometry args={[0.275, 0.018, 12, 32]} />
            </mesh>
          </group>

          {/* === ROUNDED WHITE TORSO === */}
          <group position={[0, -0.52, 0]}>
            <mesh geometry={torsoGeometry} material={materials.shell} castShadow receiveShadow />

            {/* Chest Core Badge */}
            <group position={[0, 0.24, 0.62]} rotation={[-0.08, 0, 0]}>
              <mesh material={materials.visor} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.06, 28]} />
              </mesh>
              <mesh position={[0, 0, 0.032]}>
                <torusGeometry args={[0.085, 0.02, 12, 28]} />
                <meshStandardMaterial
                  ref={chestGlowRef}
                  color="#38bdf8"
                  emissive="#38bdf8"
                  emissiveIntensity={2.0}
                  roughness={0.15}
                  toneMapped={false}
                />
              </mesh>
            </group>

            {/* Bottom Hover Thruster Ring */}
            <mesh
              position={[0, -0.74, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.joint}
            >
              <cylinderGeometry args={[0.26, 0.20, 0.1, 24]} />
            </mesh>
            <mesh
              position={[0, -0.79, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.softGlow}
            >
              <torusGeometry args={[0.18, 0.022, 12, 28]} />
            </mesh>
          </group>

          {/* === LEFT ARM (Viewer's Right, +X) === */}
          <group ref={leftShoulderRef} position={[0.74, -0.18, 0.04]}>
            {/* Shoulder joint */}
            <mesh material={materials.joint}>
              <sphereGeometry args={[0.125, 20, 20]} />
            </mesh>
            {/* Upper Arm */}
            <mesh position={[0.02, -0.24, 0]} material={materials.shell} castShadow>
              <capsuleGeometry args={[0.105, 0.24, 12, 20]} />
            </mesh>
            {/* Elbow & Forearm */}
            <group ref={leftElbowRef} position={[0.02, -0.46, 0]}>
              <mesh material={materials.joint}>
                <sphereGeometry args={[0.095, 16, 16]} />
              </mesh>
              <mesh position={[0, -0.21, 0]} material={materials.shell} castShadow>
                <capsuleGeometry args={[0.095, 0.22, 12, 20]} />
              </mesh>
              {/* Articulated Hand */}
              <group ref={leftHandRef} position={[0, -0.41, 0]}>
                <mesh material={materials.shell} castShadow>
                  <sphereGeometry args={[0.105, 18, 18]} />
                </mesh>
                {/* Thumb */}
                <mesh
                  position={[-0.085, -0.02, 0.04]}
                  rotation={[0, 0, 0.55]}
                  material={materials.trim}
                >
                  <capsuleGeometry args={[0.032, 0.06, 8, 12]} />
                </mesh>
                {/* Index Pointing Finger */}
                <mesh
                  ref={leftIndexFingerRef}
                  position={[0, -0.12, 0.02]}
                  material={materials.shell}
                >
                  <capsuleGeometry args={[0.032, 0.09, 8, 12]} />
                </mesh>
                {/* Curled side finger */}
                <mesh
                  position={[0.06, -0.08, -0.01]}
                  rotation={[0.25, 0, -0.2]}
                  material={materials.trim}
                >
                  <capsuleGeometry args={[0.03, 0.065, 8, 12]} />
                </mesh>
              </group>
            </group>
          </group>

          {/* === RIGHT ARM (Viewer's Left, -X) === */}
          <group ref={rightShoulderRef} position={[-0.74, -0.18, 0.04]}>
            {/* Shoulder joint */}
            <mesh material={materials.joint}>
              <sphereGeometry args={[0.125, 20, 20]} />
            </mesh>
            {/* Upper Arm */}
            <mesh position={[-0.02, -0.24, 0]} material={materials.shell} castShadow>
              <capsuleGeometry args={[0.105, 0.24, 12, 20]} />
            </mesh>
            {/* Elbow & Forearm */}
            <group ref={rightElbowRef} position={[-0.02, -0.46, 0]}>
              <mesh material={materials.joint}>
                <sphereGeometry args={[0.095, 16, 16]} />
              </mesh>
              <mesh position={[0, -0.21, 0]} material={materials.shell} castShadow>
                <capsuleGeometry args={[0.095, 0.22, 12, 20]} />
              </mesh>
              {/* Articulated Hand */}
              <group ref={rightHandRef} position={[0, -0.41, 0]}>
                <mesh material={materials.shell} castShadow>
                  <sphereGeometry args={[0.105, 18, 18]} />
                </mesh>
                {/* Thumb */}
                <mesh
                  position={[0.085, -0.02, 0.04]}
                  rotation={[0, 0, -0.55]}
                  material={materials.trim}
                >
                  <capsuleGeometry args={[0.032, 0.06, 8, 12]} />
                </mesh>
                {/* Index Pointing Finger */}
                <mesh
                  ref={rightIndexFingerRef}
                  position={[0, -0.12, 0.02]}
                  material={materials.shell}
                >
                  <capsuleGeometry args={[0.032, 0.09, 8, 12]} />
                </mesh>
                {/* Curled side finger */}
                <mesh
                  position={[-0.06, -0.08, -0.01]}
                  rotation={[0.25, 0, 0.2]}
                  material={materials.trim}
                >
                  <capsuleGeometry args={[0.03, 0.065, 8, 12]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>

      <ContactShadow shadowRef={shadowRef} />
    </>
  );
}

/**
 * Error boundary so non-WebGL browsers gracefully show a clean robot emblem.
 */
class RobotCanvasBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Gracefully fallback when WebGL context is unavailable
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="lv-robot-fallback" aria-label="LabVerse AI Robot">
          <div className="lv-robot-fallback-face">
            <span className="lv-robot-fallback-eye" />
            <span className="lv-robot-fallback-eye" />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function InteractiveRobot({
  pointingTarget,
  celebratingSubject,
  reducedMotion = false,
}: InteractiveRobotProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<CursorState>({
    x: 0,
    y: 0,
    active: false,
    lastMoveTime: 0,
  });

  useEffect(() => {
    if (reducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = THREE.MathUtils.clamp((e.clientX - cx) / (window.innerWidth * 0.45), -1, 1);
      const ny = THREE.MathUtils.clamp((e.clientY - cy) / (window.innerHeight * 0.45), -1, 1);
      cursorRef.current.x = nx;
      cursorRef.current.y = ny;
      cursorRef.current.active = true;
      cursorRef.current.lastMoveTime = performance.now();
    };

    const handlePointerLeave = () => {
      cursorRef.current.active = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, [reducedMotion]);

  return (
    <div
      ref={containerRef}
      className="lv-robot-canvas-wrap"
      aria-label="Interactive 3D LabVerse AI robot assistant"
    >
      <RobotCanvasBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 0.25, 5.15], fov: 36 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          style={{ width: "100%", height: "100%", background: "transparent" }}
        >
          <StudioEnvironment />

          {/* Soft Studio Three-Point Lighting */}
          <hemisphereLight args={["#ffffff", "#dbeafe", 1.1]} />
          <directionalLight
            position={[3.8, 5.8, 3.6]}
            intensity={1.3}
            color="#ffffff"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
          />
          <directionalLight
            position={[-4.2, 2.8, -2.5]}
            intensity={0.8}
            color="#93c5fd"
          />
          <directionalLight
            position={[0, -2.5, 1.5]}
            intensity={0.28}
            color="#bae6fd"
          />

          <RobotModel
            pointingTarget={pointingTarget}
            celebratingSubject={celebratingSubject}
            reducedMotion={reducedMotion}
            cursorRef={cursorRef}
          />
        </Canvas>
      </RobotCanvasBoundary>
    </div>
  );
}

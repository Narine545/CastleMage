import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { NECROPOLIS } from './necropolisState.js';
import { ASTRAL, isPointInAstralSea } from './astralSeaState.js';
import { STAR_PORTAL } from './buildNecropolis.js';

/**
 * Live RenderTargetTexture portal window between the Lower Necropolis and any
 * registered destination realm (currently «Разлом Тишины»).
 * Uses a single compact 384x512 RTT toggled on only when the player is close
 * and looking toward either portal frame, keeping distant castle FPS untouched.
 */
export function createPortalWindow(scene, { necroWaterMesh, necroWaterMat, astralSea, setAstralVisibility, cryptMeshes }) {
  const engine = scene.getEngine?.();
  const hasGL = Boolean(engine?._gl);

  const necroAnchor = {
    x: 24.0,
    y: NECROPOLIS.COURT_FLOOR_Y + STAR_PORTAL.Y0_OFF,
    z: -52.9 + STAR_PORTAL.VEIL_DZ, // -52.66
    dirZ: 1,
  };

  // Extensible destination registry: calling setDestination(id) switches both the
  // live preview feed inside the Star Portal frame and the physical exit target.
  const destinations = {
    astral_sea: {
      id: 'astral_sea',
      label: 'РАЗЛОМ ТИШИНЫ · МОРЕ БЕЗ БЕРЕГОВ',
      portal: {
        x: ASTRAL.RETURN_PORTAL.x,
        y: ASTRAL.RETURN_PORTAL.y + STAR_PORTAL.Y0_OFF,
        z: ASTRAL.RETURN_PORTAL.z - STAR_PORTAL.VEIL_DZ, // -241.79
        dirZ: -1,
      },
      spawn: ASTRAL.SPAWN,
      isAstral: true,
    },
  };
  let activeDest = destinations.astral_sea;

  if (!hasGL || !necroWaterMesh || !astralSea?.returnVeilMesh) {
    return {
      destinations,
      getActiveDestination: () => activeDest,
      setDestination(id) {
        if (destinations[id]) activeDest = destinations[id];
        return activeDest;
      },
      update() {},
    };
  }

  const rtt = new RenderTargetTexture('portal_live_rtt', { width: 512, height: 640 }, scene, false, true);
  rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYFRAME;
  rtt.ignoreCameraViewport = true;

  const portalCam = new FreeCamera('portal_live_cam', new Vector3(0, 0, 0), scene);
  portalCam.fov = 1.06;
  portalCam.minZ = 0.12;
  portalCam.maxZ = 420;
  rtt.activeCamera = portalCam;

  // Bind live RTT to both portal veil materials
  necroWaterMat.setTexture('uPortalTex', rtt);
  astralSea.returnVeilMat.setTexture('uPortalTex', rtt);

  const astralPreviewList = astralSea.meshes.filter((m) => m !== astralSea.returnVeilMesh && !m.name.startsWith('astral_twin'));
  const cryptPreviewList = (cryptMeshes || []).filter((m) => m && m !== necroWaterMesh);

  let mode = null; // 'to-dest' | 'to-necro' | null
  let savedAstralVisible = false;
  let savedTime = 0;

  // Swap world visibility cleanly around the portal RTT pass without affecting main frame
  const savedEnabled = new Map();
  rtt.onBeforeRenderObservable.add(() => {
    savedEnabled.clear();
    if (mode === 'to-dest') {
      savedEnabled.set(necroWaterMesh, necroWaterMesh.isEnabled());
      necroWaterMesh.setEnabled(false);
      // Temporarily show destination realm meshes (and hide its own twin frame directly in front of camera)
      setAstralVisibility(true);
      if (astralSea.returnVeilMesh) astralSea.returnVeilMesh.setEnabled(false);
      for (const m of astralSea.meshes) {
        if (m.name.startsWith('astral_twin')) m.setEnabled(false);
      }
      astralSea.update(savedTime, portalCam.position);
    } else if (mode === 'to-necro') {
      savedEnabled.set(astralSea.returnVeilMesh, astralSea.returnVeilMesh.isEnabled());
      astralSea.returnVeilMesh.setEnabled(false);
      setAstralVisibility(false);
      savedEnabled.set(necroWaterMesh, necroWaterMesh.isEnabled());
      necroWaterMesh.setEnabled(false);
    }
  });
  rtt.onAfterRenderObservable.add(() => {
    if (mode === 'to-dest') {
      setAstralVisibility(savedAstralVisible);
      astralSea.update(savedTime, scene.activeCamera?.position || portalCam.position);
    } else if (mode === 'to-necro') {
      setAstralVisibility(savedAstralVisible);
    }
    for (const [mesh, was] of savedEnabled.entries()) mesh.setEnabled(was);
    savedEnabled.clear();
  });

  const tmpFwd = new Vector3();
  const tmpTarget = new Vector3();

  function setRttActive(active) {
    const targets = scene.customRenderTargets;
    const idx = targets.indexOf(rtt);
    if (active && idx < 0) targets.push(rtt);
    else if (!active && idx >= 0) targets.splice(idx, 1);
  }

  return {
    destinations,
    getActiveDestination: () => activeDest,
    setDestination(id) {
      if (destinations[id]) activeDest = destinations[id];
      return activeDest;
    },
    update(time, mainCam) {
      savedTime = time;
      if (!mainCam) return;
      const p = mainCam.position;
      savedAstralVisible = isPointInAstralSea(p.x, p.z);
      // Always refresh matrices first (syncFloorReflection skips them while inside the Astral Sea!)
      mainCam.getViewMatrix();
      mainCam.getProjectionMatrix();

      // Measure distance & frustum check against the active portal facing the player
      let nextMode = null;
      if (!savedAstralVisible) {
        const dist = Math.hypot(p.x - necroAnchor.x, p.z - necroAnchor.z);
        if (dist < 22 && p.z > necroAnchor.z - 0.5 && mainCam.isInFrustum(necroWaterMesh)) {
          nextMode = 'to-dest';
        }
      } else {
        const dp = activeDest.portal;
        const dist = Math.hypot(p.x - dp.x, p.z - dp.z);
        if (dist < 24 && p.z < dp.z + 0.5 && mainCam.isInFrustum(astralSea.returnVeilMesh)) {
          nextMode = 'to-necro';
        }
      }

      mode = nextMode;
      necroWaterMat.setFloat('uPortalLive', mode === 'to-dest' ? 1 : 0);
      astralSea.returnVeilMat.setFloat('uPortalLive', mode === 'to-necro' ? 1 : 0);

      if (!mode) {
        setRttActive(false);
        return;
      }

      portalCam.fov = mainCam.fov;
      mainCam.getDirectionToRef(Vector3.Forward(), tmpFwd);
      if (mode === 'to-dest') {
        const dp = activeDest.portal;
        const dx = p.x - necroAnchor.x;
        const dy = p.y - necroAnchor.y;
        const dz = Math.max(0.25, p.z - necroAnchor.z);
        portalCam.position.set(dp.x + dx, dp.y + dy, dp.z + dz);
        tmpTarget.copyFrom(portalCam.position).addInPlace(tmpFwd);
        portalCam.setTarget(tmpTarget);
        rtt.renderList = astralPreviewList;
      } else {
        const dp = activeDest.portal;
        const dx = p.x - dp.x;
        const dy = p.y - dp.y;
        const dz = Math.max(0.25, dp.z - p.z);
        // Step inside the crypt looking south (+Z) across the burial court and glowing braziers
        portalCam.position.set(necroAnchor.x + dx, necroAnchor.y + dy, necroAnchor.z + dz);
        tmpTarget.copyFrom(portalCam.position).addInPlace(tmpFwd);
        portalCam.setTarget(tmpTarget);
        rtt.renderList = cryptPreviewList;
      }
      setRttActive(true);
    },
  };
}

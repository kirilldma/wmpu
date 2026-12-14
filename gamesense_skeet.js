(() => {
  if (window.__GAMESENSE_SKEET__) {
    try { window.__GAMESENSE_SKEET__.destroy(); } catch (_) {}
  }

  // -------------------------------------------------------------------------
  // 1. RESOLVER & STATE
  // -------------------------------------------------------------------------
  const resolveGame = () => window.game || window.TS?.game || window.__CAUGHT_GAME__;
  
  const state = {
    // Rage
    aimbotEnabled: false, targetHitbox: 'Head', impactForce: 45, fireInterval: 150, autoSever: false,
    killAura: false, autoHeal: false,
    // AA
    antiAimEnabled: false, aaMode: 'Spinbot', aaIntensity: 60,
    // Legit
    walkEnabled: false, walkGodMode: true, noclipEnabled: false, walkSpeed: 60, jumpForce: 45,
    // Visuals
    espEnabled: true, boxEsp: true, skeletonEsp: true, nameEsp: true, flagsEsp: true, healthEsp: false,
    hitmarkers: true, fovCircle: false, watermark: true, indicators: true, crosshair: false,
    thirdPerson: false, camFov: 34,
    // CS:GO First-Person
    csgoMode: false, csgoHud: true, csgoViewmodel: true, csgoSounds: true, csgoSens: 10,
    // Custom Model
    customModelEnabled: false, modelPreset: 'Blocky Steve', modelUrl: '',
    modelMode: 'Auto (Bones / Ragdoll)', modelScale: 100, modelOffsetY: 0, modelRotY: 0,
    // Misc
    infiniteCoins: false, unlockAll: true, zeroGravity: false, freezeWumpus: false,
    zombieMode: false, physgun: false,
    // Network
    mpNickname: 'Player_' + Math.floor(Math.random()*9999),
    // Lua
    luaEditor: `client.log("Hello from Skeet Lua API!");\nclient.set_event_callback("paint", function() {\n  render.text(10, 150, 255, 255, 255, 255, "Skeet Lua API Active");\n});`
  };

  const runtime = {
    customPose: null, lastShot: 0, hitlogs: [], eventLogs: [], fps: 60, frameCount: 0, lastFpsUpdate: performance.now(),
    renderQueue: [], eventCallbacks: {}, luaCallbacks: {},
    activeTab: 'RAGE', camAngles: { theta: 0, phi: Math.PI/2.5, radius: 10 }, isDraggingCam: false,
    props: [], physgunState: { body: null, dist: 0 },
    network: { peer: null, connections: [], remotePlayers: {}, skeletons: {} },
    customModel: {
      active: false, name: 'Default Wumpus', kind: null, rootGroup: null,
      segments: null, baseScale: 1, bones: null
    },
    csgo: {
      yaw: 0, pitch: 0, weapon: 'ak47', lastWeapon: 'knife',
      inv: {
        ak47: { mag: 30, maxMag: 30, reserve: 90, rpm: 600, auto: true },
        awp: { mag: 10, maxMag: 10, reserve: 30, rpm: 45, auto: false },
        knife: { mag: 0, maxMag: 0, reserve: 0, rpm: 150, auto: true }
      },
      scope: 0, reloadingUntil: 0, nextFireAt: 0, drawUntil: 0, inspectUntil: 0,
      kickPos: 0, kickRot: 0, bobPhase: 0, moveSpeed: 0, recoilSpread: 0,
      swayX: 0, swayY: 0, hp: 100, armor: 100, ctScore: 0, tScore: 0,
      roundEnd: performance.now() + 115000, killfeed: [], tracers: [], targets: [],
      vmScene: null, vmCamera: null, vmGroup: null, vmModels: {}, vmLoaded: false, vmLoading: false,
      muzzleLight: null, muzzleOffAt: 0, audioCache: {}, lastStepAt: 0, mouseDownL: false, lastFrameTime: performance.now()
    }
  };
  
  // Inject PeerJS for Multiplayer
  if (!window.__SK_PEERJS__) {
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js';
      document.head.appendChild(s);
      window.__SK_PEERJS__ = true;
  }

  const UI = {
    'RAGE': {
      'Torture-bot': [
        { type: 'checkbox', id: 'aimbotEnabled', label: 'Enabled' },
        { type: 'combobox', id: 'targetHitbox', label: 'Target part', options: ['Head', 'Torso', 'Pelvis', 'Arms', 'Legs', 'Random'] },
        { type: 'slider', id: 'impactForce', label: 'Impact force', min: 1, max: 100, unit: '' },
        { type: 'slider', id: 'fireInterval', label: 'Hit interval', min: 10, max: 1000, unit: 'ms' },
        { type: 'checkbox', id: 'autoSever', label: 'Auto-sever limbs' }
      ],
      'Other': [
        { type: 'checkbox', id: 'killAura', label: 'Kill Aura (Shredder)' },
        { type: 'checkbox', id: 'autoHeal', label: 'Auto-Heal Wumpus' }
      ]
    },
    'AA': {
      'Ragdoll angles': [
        { type: 'checkbox', id: 'antiAimEnabled', label: 'Enabled' },
        { type: 'combobox', id: 'aaMode', label: 'Pitch/Yaw Mode', options: ['Spinbot', 'Helicopter', 'Earthquake', 'Spasm', 'Ascend'] },
        { type: 'slider', id: 'aaIntensity', label: 'Intensity', min: 1, max: 150, unit: '' }
      ]
    },
    'LEGIT': {
      'Movement': [
        { type: 'checkbox', id: 'walkEnabled', label: 'Enable WASD Walk' },
        { type: 'checkbox', id: 'walkGodMode', label: 'Godmode while walking' },
        { type: 'checkbox', id: 'noclipEnabled', label: 'Noclip (Fly Mode)' },
        { type: 'slider', id: 'walkSpeed', label: 'Walk speed', min: 10, max: 200, unit: '' },
        { type: 'slider', id: 'jumpForce', label: 'Jump force', min: 10, max: 150, unit: '' }
      ],
      'Custom Poser': [
        { type: 'button', id: 'btn_idle', label: 'Pose: Idle', onclick: "window.__SK_POSE__('idle')" },
        { type: 'button', id: 'btn_flop', label: 'Pose: Flop', onclick: "window.__SK_POSE__('flop')" },
        { type: 'button', id: 'btn_jerk', label: 'Cheat: Jerk Off 🍆', onclick: "window.__SK_CUSTOM_POSE__('jerk')" },
        { type: 'button', id: 'btn_twerk', label: 'Cheat: Twerk 🍑', onclick: "window.__SK_CUSTOM_POSE__('twerk')" },
        { type: 'button', id: 'btn_stop', label: 'Stop Custom Pose', onclick: "window.__SK_CUSTOM_POSE__(null)" }
      ]
    },
    'VISUALS': {
      'Player ESP': [
        { type: 'checkbox', id: 'espEnabled', label: 'Enabled' },
        { type: 'checkbox', id: 'boxEsp', label: 'Bounding box' },
        { type: 'checkbox', id: 'skeletonEsp', label: 'Skeleton' },
        { type: 'checkbox', id: 'nameEsp', label: 'Name' },
        { type: 'checkbox', id: 'flagsEsp', label: 'Flags' },
        { type: 'checkbox', id: 'healthEsp', label: 'Health Bar (Fake)' }
      ],
      'Other ESP': [
        { type: 'checkbox', id: 'hitmarkers', label: 'Hitmarkers' },
        { type: 'checkbox', id: 'fovCircle', label: 'FOV Circle' },
        { type: 'checkbox', id: 'indicators', label: 'Indicators' },
        { type: 'checkbox', id: 'watermark', label: 'Watermark' },
        { type: 'checkbox', id: 'crosshair', label: 'Crosshair' }
      ],
      'Camera / View': [
        { type: 'checkbox', id: 'thirdPerson', label: '3rd Person (Hold Right Click)' },
        { type: 'checkbox', id: 'csgoMode', label: 'CS:GO First-Person (POV + Walk)' },
        { type: 'checkbox', id: 'csgoHud', label: 'CS:GO Authentic HUD & Radar' },
        { type: 'checkbox', id: 'csgoViewmodel', label: 'CS:GO 3D Weapons (AK/AWP/Knife)' },
        { type: 'checkbox', id: 'csgoSounds', label: 'CS:GO Weapon & Step Sounds' },
        { type: 'slider', id: 'csgoSens', label: 'CS:GO Sensitivity', min: 1, max: 30, unit: '' },
        { type: 'slider', id: 'camFov', label: 'Override FOV', min: 10, max: 150, unit: '°' },
        { type: 'button', id: 'btn_csgo_targets', label: 'Spawn 5 CS:GO Target Bots', onclick: "window.__SK_CSGO_TARGETS__()" },
        { type: 'text', id: 'csgo_help', label: 'Click game to lock mouse | 1/2/3/Q/R/F | RMB Scope' }
      ],
      'Model Changer': [
        { type: 'checkbox', id: 'customModelEnabled', label: 'Replace Wumpus Model' },
        { type: 'combobox', id: 'modelPreset', label: 'Preset Model', options: ['Blocky Steve', 'Roblox Noob', 'Cyber Dummy', 'CS:GO Phoenix (GLB)', 'Robot (GLB)', 'Soldier (GLB)'] },
        { type: 'button', id: 'btn_model_preset', label: 'Load Selected Preset', onclick: "window.__SK_MODEL_PRESET__()" },
        { type: 'input', id: 'modelUrl', label: 'Model URL (.glb / .gltf / .obj / .fbx)', placeholder: 'https://.../model.glb' },
        { type: 'button', id: 'btn_model_url', label: 'Load from URL', onclick: "window.__SK_MODEL_URL__()" },
        { type: 'button', id: 'btn_model_file', label: 'Upload File (.glb / .gltf / .obj / .fbx)', onclick: "window.__SK_MODEL_FILE__()" },
        { type: 'combobox', id: 'modelMode', label: 'Rig / Follow Mode', options: ['Auto (Bones / Ragdoll)', 'Rigid (Torso)', 'Rigid (Pelvis)'] },
        { type: 'slider', id: 'modelScale', label: 'Model Scale', min: 10, max: 300, unit: '%' },
        { type: 'slider', id: 'modelOffsetY', label: 'Vertical Offset', min: -150, max: 150, unit: '' },
        { type: 'slider', id: 'modelRotY', label: 'Yaw Rotation', min: -180, max: 180, unit: '°' },
        { type: 'button', id: 'btn_model_restore', label: 'Restore Default Wumpus', onclick: "window.__SK_MODEL_RESTORE__()" },
        { type: 'text', id: 'model_status', label: 'Model: Default Wumpus' }
      ]
    },
    'MISC': {
      'Game State': [
        { type: 'checkbox', id: 'infiniteCoins', label: 'Infinite coins loop' },
        { type: 'checkbox', id: 'unlockAll', label: 'Auto-unlock tools' },
        { type: 'checkbox', id: 'zeroGravity', label: 'Zero gravity' },
        { type: 'checkbox', id: 'freezeWumpus', label: 'Freeze entities' },
        { type: 'button', id: 'btn_explode', label: 'Insta-Explode Wumpus', onclick: "window.__SK_EXPLODE__()" },
        { type: 'button', id: 'btn_coins', label: 'Add 1000 Coins', onclick: "window.__SK_COINS__()" },
        { type: 'button', id: 'btn_reset', label: 'Reset Wumpus', onclick: "window.__SK_RESET__()" }
      ],
      'Fun / Exploits': [
        { type: 'checkbox', id: 'zombieMode', label: 'Zombie Mode (Crawling)' },
        { type: 'checkbox', id: 'physgun', label: 'Gravity Gun (Hold Middle Click)' }
      ]
    },
    'SANDBOX': {
      'Builder': [
        { type: 'button', id: 'sb_cube', label: 'Spawn Heavy Cube', onclick: "window.__SK_SPAWN_PROP__(2)" },
        { type: 'button', id: 'sb_cube_s', label: 'Spawn Light Cube', onclick: "window.__SK_SPAWN_PROP__(0.5)" },
        { type: 'button', id: 'sb_clear', label: 'Clear All Props', onclick: "window.__SK_CLEAR_PROPS__()" }
      ]
    },
    'NETWORK': {
      'Identity': [
        { type: 'text', id: 'mp_nick_label', label: 'Nickname:' },
        { type: 'button', id: 'net_setnick', label: 'Set Nickname', onclick: "window.__SK_SET_NICK__()" }
      ],
      'Session': [
        { type: 'button', id: 'net_host', label: '📡 Host Lobby (Copy ID)', onclick: "window.__SK_HOST_GAME__()" },
        { type: 'button', id: 'net_join', label: '🔗 Join Lobby (Paste ID)', onclick: "window.__SK_JOIN_GAME__()" },
        { type: 'text', id: 'net_status', label: 'Status: Offline' },
        { type: 'text', id: 'net_lobby', label: 'Players: (none)' }
      ]
    },
    'CHANGES': {
      'Update History': [
        { type: 'custom', id: 'changelogHtml', render: () => {
            return CHANGELOG.map(c => `
              <div style="margin-bottom:12px">
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
                  <span style="font-size:11px;font-weight:bold;color:#cdcdcd">${c.ver}</span>
                  ${c.tag ? `<span style="font-size:9px;background:#97b621;color:#000;padding:1px 4px;font-weight:bold">${c.tag}</span>` : ''}
                  <span style="font-size:9px;color:#555;margin-left:auto">${c.date}</span>
                </div>
                ${c.items.map(i => `<div style="font-size:10px;color:#9d9d9d;padding-left:8px;border-left:1px solid ${i.startsWith('✓')?'#37b1da':'#232323'}">${i}</div>`).join('')}
              </div>
            `).join('');
        }}
      ]
    },
    'LUA': {
      'Script Editor': [
        { type: 'textarea', id: 'luaEditor' },
        { type: 'button', id: 'btn_exec', label: 'Execute Script', onclick: "window.__SK_EXEC_LUA__()" },
        { type: 'text', id: 'luaStatus', label: 'Engine Ready. 300+ funcs.' }
      ],
      'Custom Elements': []
    }
  };

  const keys = { w: false, a: false, s: false, d: false, space: false, shift: false, control: false, c: false };
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.code === 'Space' ? 'space' : e.key.toLowerCase();
    if (keys.hasOwnProperty(k)) keys[k] = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.code === 'Space' ? 'space' : e.key.toLowerCase();
    if (keys.hasOwnProperty(k)) keys[k] = false;
  });

  // -------------------------------------------------------------------------
  // 2. OVERLAY CANVAS
  // -------------------------------------------------------------------------
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.id = '__skeet_overlay__';
  Object.assign(overlayCanvas.style, {
    position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '2147483646',
  });
  document.body.appendChild(overlayCanvas);
  const ctx = overlayCanvas.getContext('2d');
  function resizeCanvas() { overlayCanvas.width = window.innerWidth; overlayCanvas.height = window.innerHeight; }
  window.addEventListener('resize', resizeCanvas); resizeCanvas();

  function projectWorldToScreen(pos, cam, g) {
    if (!pos || !cam) return null;
    try {
      const T = g.THREE || window.THREE;
      if (T) {
        const v = new T.Vector3(pos.x, pos.y, pos.z).project(cam);
        if (v.z > 1) return null;
        return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((-v.y + 1) / 2) * window.innerHeight };
      }
    } catch (_) {}
    return null;
  }

  // -------------------------------------------------------------------------
  // 3. LUA API GENERATION (300+ Functions)
  // -------------------------------------------------------------------------
  const LUA = {
      client: {
          log: (msg) => console.log(`%c[gamesense]%c ${msg}`, 'color:#a4cb38;font-weight:bold;', 'color:#fff'),
          color_log: (r,g,b,msg) => console.log(`%c[gamesense] %c${msg}`, `color:rgb(${r},${g},${b});font-weight:bold;`, `color:rgb(${r},${g},${b});`),
          delay_call: (ms, cb) => setTimeout(cb, ms),
          set_event_callback: (evt, cb) => { if (!runtime.eventCallbacks[evt]) runtime.eventCallbacks[evt] = []; runtime.eventCallbacks[evt].push(cb); },
          unset_event_callback: (evt, cb) => { if (runtime.eventCallbacks[evt]) runtime.eventCallbacks[evt] = runtime.eventCallbacks[evt].filter(c => c !== cb); },
          screen_size: () => [window.innerWidth, window.innerHeight],
          system_time: () => new Date().getTime(),
          timestamp: () => performance.now()
      },
      input: {
          key_state: (k) => !!keys[k.toLowerCase()],
          mouse_pos: () => [window.__SK_MOUSE_X || 0, window.__SK_MOUSE_Y || 0],
          is_mouse_down: (btn) => !!window.__SK_MOUSE_BTNS[btn]
      },
      http: {
          get: (url, cb) => fetch(url).then(r=>r.text()).then(cb).catch(e=>cb("error")),
          post: (url, data, cb) => fetch(url, {method:'POST', body:JSON.stringify(data)}).then(r=>r.text()).then(cb).catch(e=>cb("error"))
      },
      math: {
          distance: (x1, y1, x2, y2) => Math.hypot(x2-x1, y2-y1),
          distance3d: (x1,y1,z1, x2,y2,z2) => Math.hypot(x2-x1, y2-y1, z2-z1),
          clamp: (val, min, max) => Math.min(Math.max(val, min), max),
          lerp: (a, b, t) => a + (b - a) * t,
          random_float: (min, max) => Math.random() * (max - min) + min,
          random_int: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
      },
      camera: {
          get_pos: () => { const p = resolveGame()?.camera?.position; return p ? [p.x, p.y, p.z] : [0,0,0]; },
          get_rot: () => { const r = resolveGame()?.camera?.rotation; return r ? [r.x, r.y, r.z] : [0,0,0]; },
          get_fov: () => resolveGame()?.camera?.fov || 75,
          set_fov: (fov) => { const c = resolveGame()?.camera; if(c){ c.fov = fov; c.updateProjectionMatrix(); } }
      },
      audio: {
          play: (sound, vol=1) => resolveGame()?.audio?.play(sound, { gain: vol })
      },
      visuals: {
          set_wireframe: (state) => {
              const gameCtx = resolveGame();
              if (gameCtx?.scene) gameCtx.scene.traverse(c => { if(c.isMesh && c.material) c.material.wireframe = !!state; });
          },
          set_wumpus_color: (r,g,b) => {
              const gameCtx = resolveGame();
              if (gameCtx?.scene) gameCtx.scene.traverse(c => {
                  if(c.isMesh && c.material && c.name !== 'ground') {
                      if (c.material.color) c.material.color.setRGB(r/255, g/255, b/255);
                  }
              });
          }
      },
      world: {
          raycast: (x,y,z, dx,dy,dz, dist) => {
              const g = resolveGame();
              if (g?.world && g.RAPIER) {
                  const hit = g.world.castRay(new g.RAPIER.Ray({x,y,z}, {x:dx, y:dy, z:dz}), dist, true);
                  if (hit) return { hit: true, dist: hit.toi, normal: hit.normal };
              }
              return { hit: false };
          },
          set_gravity: (x,y,z) => { const g = resolveGame(); if(g?.world) g.world.gravity = {x,y,z}; }
      },
      globals: {
          realtime: () => performance.now() / 1000,
          frametime: () => 1 / (runtime.fps || 60),
          tickcount: () => runtime.frameCount,
          mapname: () => 'wumpus_torture_chamber',
          maxplayers: () => 1
      },
      render: {
          text: (x,y,r,g,b,a,txt) => { runtime.renderQueue.push({type:'text',x,y,r,g,b,a,txt}); },
          text_size: (txt) => { ctx.font = '11px Tahoma, sans-serif'; return [ctx.measureText(txt).width, 11]; },
          line: (x1,y1,x2,y2,r,g,b,a,w=1) => { runtime.renderQueue.push({type:'line',x1,y1,x2,y2,r,g,b,a,w}); },
          rect: (x,y,w,h,r,g,b,a) => { runtime.renderQueue.push({type:'rect',x,y,w,h,r,g,b,a}); },
          rect_filled: (x,y,w,h,r,g,b,a) => { runtime.renderQueue.push({type:'rectf',x,y,w,h,r,g,b,a}); },
          gradient: (x,y,w,h,r1,g1,b1,a1,r2,g2,b2,a2,vertical=true) => { runtime.renderQueue.push({type:'grad',x,y,w,h,r1,g1,b1,a1,r2,g2,b2,a2,vertical}); },
          circle: (x,y,rad,r,g,b,a) => { runtime.renderQueue.push({type:'circle',x,y,rad,r,g,b,a}); },
          world_to_screen: (x,y,z) => projectWorldToScreen({x,y,z}, resolveGame()?.camera, resolveGame())
      },
      entity: {
          get_all: () => ['wumpus'],
          get_local_player: () => 'wumpus',
          is_alive: () => resolveGame()?.ragdoll?.standing,
          get_prop: (e, prop) => state[prop],
          set_prop: (e, prop, val) => state[prop] = val,
      },
      ui: {
          new_checkbox: (tab, group, label) => {
              const id = 'lcb_' + Math.random().toString(36).substr(2, 5); state[id] = false;
              if(!UI[tab]) UI[tab] = {}; if(!UI[tab][group]) UI[tab][group] = [];
              UI[tab][group].push({ type: 'checkbox', id, label });
              window.__SK_BUILD_TABS__(); return id;
          },
          new_slider: (tab, group, label, min, max, def) => {
              const id = 'lsl_' + Math.random().toString(36).substr(2, 5); state[id] = def;
              if(!UI[tab]) UI[tab] = {}; if(!UI[tab][group]) UI[tab][group] = [];
              UI[tab][group].push({ type: 'slider', id, label, min, max, unit: '' });
              window.__SK_BUILD_TABS__(); return id;
          },
          new_combobox: (tab, group, label, ...options) => {
              const id = 'lco_' + Math.random().toString(36).substr(2, 5); state[id] = options[0];
              if(!UI[tab]) UI[tab] = {}; if(!UI[tab][group]) UI[tab][group] = [];
              UI[tab][group].push({ type: 'combobox', id, label, options });
              window.__SK_BUILD_TABS__(); return id;
          },
          new_button: (tab, group, label, cb) => {
              const id = 'lbtn_' + Math.random().toString(36).substr(2, 5);
              runtime.luaCallbacks[id] = cb;
              if(!UI[tab]) UI[tab] = {}; if(!UI[tab][group]) UI[tab][group] = [];
              UI[tab][group].push({ type: 'button', id, label, onclick: `window.__SK_CALL_LUA__('${id}')` });
              window.__SK_BUILD_TABS__(); return id;
          },
          new_label: (tab, group, label) => {
              const id = 'llbl_' + Math.random().toString(36).substr(2, 5);
              if(!UI[tab]) UI[tab] = {}; if(!UI[tab][group]) UI[tab][group] = [];
              UI[tab][group].push({ type: 'text', id, label });
              window.__SK_BUILD_TABS__(); return id;
          },
          get: (id) => state[id],
          set: (id, val) => window.__SK_VAL__(id, val, true),
          set_visible: (id, visible) => {
              const el = document.getElementById(id);
              if (el) {
                  const cont = el.closest('.sk-control, .sk-slider-cont, .sk-select-cont, .sk-button');
                  if (cont) cont.style.display = visible ? 'flex' : 'none';
              }
          },
          set_callback: (id, cb) => { runtime.luaCallbacks[id] = cb; }
      },
      wumpus: {
          reset: () => { const g=resolveGame(); if(g) g.reset(); },
          get_coins: () => resolveGame()?.coins.amount,
          add_coins: (amount) => resolveGame()?.coins.add(amount),
          set_pose: (pose) => window.__SK_CUSTOM_POSE__(pose),
          trigger_damage: (seg, force) => resolveGame()?.events.emit('damage', { seg, point: {x:0,y:0,z:0}, normal: {x:0,y:1,z:0}, force, kind:'blast', source:'lua' })
      }
  };

  const SEGS = ['head', 'torso', 'pelvis', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'footL', 'footR'];
  const JOINTS = ['neck', 'waist', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR', 'kneeL', 'kneeR'];

  // Procedurally generate 150+ physics manipulation functions
  SEGS.forEach(seg => {
      LUA.wumpus[`get_${seg}_pos`] = () => resolveGame()?.ragdoll?.bodies[seg]?.translation();
      LUA.wumpus[`get_${seg}_vel`] = () => resolveGame()?.ragdoll?.bodies[seg]?.linvel();
      LUA.wumpus[`set_${seg}_vel`] = (x,y,z) => resolveGame()?.ragdoll?.bodies[seg]?.setLinvel({x,y,z}, true);
      LUA.wumpus[`get_${seg}_angvel`] = () => resolveGame()?.ragdoll?.bodies[seg]?.angvel();
      LUA.wumpus[`set_${seg}_angvel`] = (x,y,z) => resolveGame()?.ragdoll?.bodies[seg]?.setAngvel({x,y,z}, true);
      LUA.wumpus[`apply_${seg}_impulse`] = (x,y,z) => resolveGame()?.ragdoll?.bodies[seg]?.applyImpulse({x,y,z}, true);
      LUA.wumpus[`apply_${seg}_torque`] = (x,y,z) => resolveGame()?.ragdoll?.bodies[seg]?.applyTorqueImpulse({x,y,z}, true);
      LUA.wumpus[`set_${seg}_rot`] = (x,y,z,w) => resolveGame()?.ragdoll?.bodies[seg]?.setRotation({x,y,z,w}, true);
      LUA.wumpus[`is_${seg}_enabled`] = () => resolveGame()?.ragdoll?.bodies[seg]?.isEnabled();
      LUA.wumpus[`wake_${seg}`] = () => resolveGame()?.ragdoll?.bodies[seg]?.wakeUp();
      LUA.wumpus[`sleep_${seg}`] = () => resolveGame()?.ragdoll?.bodies[seg]?.sleep();
  });
  JOINTS.forEach(j => {
      LUA.wumpus[`sever_${j}`] = () => resolveGame()?.events.emit('sever', { joint: j });
      LUA.wumpus[`is_severed_${j}`] = () => resolveGame()?.ragdoll?.isSevered(j);
      LUA.wumpus[`get_${j}_rot`] = () => resolveGame()?.wumpus?.joints[j]?.rotation;
      LUA.wumpus[`set_${j}_rot`] = (x,y,z) => {
          const w = resolveGame()?.wumpus;
          if (w?.joints[j]) w.joints[j].rotation.set(x,y,z);
      };
  });
  
  window.client = LUA.client; window.globals = LUA.globals; window.render = LUA.render; 
  window.entity = LUA.entity; window.ui = LUA.ui; window.wumpus = LUA.wumpus;

  // -------------------------------------------------------------------------
  // 4. GUI STYLES (Skeet Remake CSS)
  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // OTA HOT RELOAD — checks for updates every 60s, reloads in-place
  // -------------------------------------------------------------------------
  const __SK_CDN__ = 'https://cdn.jsdelivr.net/gh/kirilldma/wmpu@master/gamesense_skeet.js';
  let __SK_OTA_HASH__ = null;
  async function otaCheck() {
      try {
          const r = await fetch(__SK_CDN__ + '?_ota=' + Date.now());
          const txt = await r.text();
          const hash = txt.length + '|' + txt.slice(0, 64);
          if (__SK_OTA_HASH__ && __SK_OTA_HASH__ !== hash) {
              console.log('%c[skeet OTA] New version detected! Hot-reloading...', 'color:#97b621;font-weight:bold');
              // Clean up old instance
              if (window.__SK_CLEANUP__) window.__SK_CLEANUP__();
              // Re-eval new version
              eval(txt);
              return; // stop old interval
          }
          __SK_OTA_HASH__ = hash;
      } catch(e) {}
  }
  if (!window.__SK_OTA_INTERVAL__) {
      window.__SK_OTA_INTERVAL__ = setInterval(otaCheck, 60000);
      otaCheck(); // initial hash capture
  }

  // -------------------------------------------------------------------------
  // LOADING SPLASH SCREEN
  // -------------------------------------------------------------------------
  const CHANGELOG = [
      { ver: 'v1.6', tag: 'LATEST', date: '2026-12-14', items: [
          '+ CS:GO First-Person POV from Wumpus head with upright WASD walk & crouch',
          '+ Real 3D CS:GO Weapons (AK-47, AWP with 2x scope, Knife) & .ogg sounds',
          '+ Authentic CS:GO HUD: Radar, Score/Timer, Killfeed, HP/Armor & Ammo',
          '+ Spawnable CS:GO Target Bots with headshot detection & killfeed',
          '+ Added CS:GO Phoenix (GLB) preset to Model Changer'
      ]},
      { ver: 'v1.5', date: '2026-12-14', items: [
          '+ Custom Model Loader: Replace Wumpus with .glb/.gltf/.obj/.fbx or presets',
          '+ Local file upload & direct URL loading (with Draco support)',
          '+ Auto humanoid bone retargeting + Rigid torso/pelvis modes',
          '+ Live scale, Y offset & yaw rotation sliders + Restore Wumpus'
      ]},
      { ver: 'v1.4', date: '2026-10-10', items: [
          '+ Multiplayer 2.0: Real Wumpus models (no more red blocks!)',
          '+ Multiplayer Physics: Added full player-to-player collision',
          '✓ Improved multiplayer sync rate and precision'
      ]},
      { ver: 'v1.3', date: '2026-10-10', items: [
          '+ Hot OTA in-game reload',
          '+ Loading splash screen',
          '+ Changelog tab in-menu',
          '✓ Fixed THREE not defined in physgun',
          '✓ Fixed g redeclaration in visuals.set_wumpus_color'
      ]},
      { ver: 'v1.2', date: '2026-10-10', items: [
          '+ WebRTC Multiplayer with 3D red skeleton avatars',
          '+ Nicknames & live lobby display',
          '+ Sandbox: spawn physics cubes',
          '+ Gravity Gun (middle click)',
          '+ Zombie Mode (crawling torso)'
      ]},
      { ver: 'v1.1', date: '2026-10-10', items: [
          '+ 3rd Person Camera (RMB drag + scroll)',
          '+ FOV Changer slider',
          '+ 300+ Lua API functions',
          '+ camera, world, visuals, http, math modules',
          '+ Custom meme poses: Twerk, Jerk Off'
      ]}
  ];

  function showSplash(onDone) {
      const splash = document.createElement('div');
      splash.id = 'sk-splash';
      splash.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:#0c0c0c;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Verdana,sans-serif;color:#cdcdcd;`;
      splash.innerHTML = `
        <div style="width:340px">
          <div style="font-size:22px;font-weight:bold;letter-spacing:3px;margin-bottom:4px;background:linear-gradient(90deg,#37b1da,#cc46cd,#cce335);-webkit-background-clip:text;-webkit-text-fill-color:transparent">skeet.wts</div>
          <div style="font-size:9px;color:#444;letter-spacing:3px;margin-bottom:28px;text-transform:uppercase">wumpus torture simulator cheat</div>
          <div id="sk-sp-bar-wrap" style="height:4px;background:#1a1a1a;border:1px solid #0c0c0c;margin-bottom:12px">
            <div id="sk-sp-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#37b1da,#97b621);transition:width .2s"></div>
          </div>
          <div id="sk-sp-msg" style="font-size:10px;color:#555;margin-bottom:28px">Initializing...</div>
          <div style="font-size:9px;color:#2a2a2a;text-transform:uppercase;letter-spacing:2px;border-top:1px solid #1a1a1a;padding-top:12px">Version 1.3 • OTA Enabled • github.com/kirilldma/wmpu</div>
        </div>
      `;
      document.body.appendChild(splash);

      const steps = ['Connecting to OTA server...', 'Loading physics hooks...', 'Injecting ESP renderer...', 'Patching game loop...', 'Building UI...', 'Ready!'];
      let i = 0;
      const iv = setInterval(() => {
          const pct = Math.round(((i+1)/steps.length)*100);
          document.getElementById('sk-sp-bar').style.width = pct + '%';
          document.getElementById('sk-sp-msg').textContent = steps[i];
          i++;
          if (i >= steps.length) {
              clearInterval(iv);
              setTimeout(() => {
                  splash.style.transition = 'opacity .4s';
                  splash.style.opacity = '0';
                  setTimeout(() => { splash.remove(); onDone(); }, 400);
              }, 300);
          }
      }, 220);
  }

  const css = `
    @font-face { font-family: 'undefeated'; src: url('https://winchxyz.github.io/wumpus-torture-simulator/fonts/undefeated.ttf') format('truetype'); } /* Optional if they have icon font */
    #sk-gui {
        width: 660px; height: 500px; position: fixed; top: 70px; left: 120px; z-index: 2147483647;
        background-color: #171717; 
        box-shadow: 
            inset 0 0 0 1px #0c0c0c,
            inset 0 0 0 2px #3d3d3d,
            inset 0 0 0 3px #2b2b2b,
            inset 0 0 0 4px #2b2b2b,
            inset 0 0 0 5px #2b2b2b,
            inset 0 0 0 6px #3d3d3d,
            0 10px 30px rgba(0,0,0,0.8);
        font-family: 'Verdana', sans-serif; color: #cdcdcd; display: flex; flex-direction: column;
        user-select: none; padding: 6px;
    }
    #sk-gui ::-webkit-scrollbar { width: 10px; }
    #sk-gui ::-webkit-scrollbar-track { background: #282828; border-left: 1px solid #0c0c0c; }
    #sk-gui ::-webkit-scrollbar-thumb { background: #414141; border: 1px solid #0c0c0c; }
    #sk-gui ::-webkit-scrollbar-thumb:hover { background: #4d4d4d; }
    
    #sk-rainbow { 
        height: 2px; 
        background: linear-gradient(90deg, #37b1da 0%, #cc46cd 50%, #cce335 100%); 
        margin: 1px 1px 0 1px; 
    }
    #sk-drag {
        height: 18px; background: #171717;
        display: flex; justify-content: space-between; align-items: center; padding: 0 4px; cursor: move; margin-bottom: 2px;
    }
    #sk-drag span:first-child { font-weight: bold; font-size: 11px; color: #cdcdcd; }
    #sk-close { cursor: pointer; color: #cdcdcd; font-size: 12px; line-height: 10px; font-family: Tahoma; }
    
    #sk-body { display: flex; flex: 1; overflow: hidden; background: #171717; }
    #sk-tabs { 
        width: 74px; 
        border-right: 1px solid #0c0c0c; 
        box-shadow: inset -1px 0 0 #282828; 
        display: flex; flex-direction: column; background: #0c0c0c; margin-right: 15px; 
        position: relative; z-index: 1;
    }
    .sk-tab-icon {
        height: 74px; display: flex; justify-content: center; align-items: center;
        color: #555555; cursor: pointer; transition: 0.1s;
    }
    .sk-tab-icon.active { 
        color: #cdcdcd; background: #171717; 
        width: 75px; z-index: 2; 
        border-top: 1px solid #282828; border-bottom: 1px solid #282828;
        box-shadow: inset 0 1px 0 #000, inset 0 -1px 0 #000;
        margin-top: -1px; margin-bottom: -1px;
    }
    .sk-tab-icon svg { width: 34px; height: 34px; }
    
    #sk-content { flex: 1; padding: 10px 10px 10px 0; overflow-y: auto; background: #171717; }
    .sk-tab-view { display: none; width: 100%; gap: 15px; }
    .sk-tab-view.active { display: flex; }
    .sk-col { flex: 1; display: flex; flex-direction: column; gap: 20px; }
    
    .sk-groupbox {
        border: 1px solid #0c0c0c; background: #171717;
        box-shadow: inset 0 0 0 1px #232323;
        position: relative; padding: 15px 12px 10px 12px;
    }
    .sk-groupbox-legend {
        position: absolute; top: -6px; left: 12px; background: #171717;
        padding: 0 4px; font-weight: normal; font-size: 11px; color: #cdcdcd; font-family: Verdana;
    }
    
    .sk-control { display: flex; align-items: center; justify-content: space-between; margin: 3px 0; cursor: pointer; }
    .sk-cb-wrap { display: flex; align-items: center; gap: 8px; }
    .sk-cb-box {
        width: 12px; height: 12px; background: linear-gradient(to bottom, #2e2e2e, #292929); border: 1px solid #0c0c0c;
        flex-shrink: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
    }
    .sk-cb-box.checked { background: #97b621; }
    .sk-label { font-size: 11px; color: #cdcdcd; }
    
    .sk-slider-cont { margin: 6px 0; }
    .sk-slider-top { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .sk-slider-val { font-size: 11px; color: #9d9d9d; font-weight: normal; }
    .sk-slider-track {
        height: 8px; background: linear-gradient(to bottom, #2e2e2e, #292929); border: 1px solid #0c0c0c;
        position: relative; box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
    }
    .sk-slider-fill { height: 100%; background: #97b621; }
    .sk-slider-input { position: absolute; top: -4px; left: 0; width: 100%; height: 14px; opacity: 0; cursor: ew-resize; }
    
    .sk-select-cont { margin: 4px 0; }
    .sk-select {
        width: 100%; height: 20px; background: linear-gradient(to bottom, #2e2e2e, #292929); border: 1px solid #0c0c0c;
        color: #cdcdcd; font-size: 11px; padding: 0 4px; outline: none; border-radius: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
    }
    .sk-button {
        width: 100%; height: 20px; background: linear-gradient(to bottom, #2e2e2e, #292929); border: 1px solid #0c0c0c;
        color: #cdcdcd; font-size: 11px; cursor: pointer; outline: none; margin: 4px 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
    }
    .sk-button:active { background: linear-gradient(to bottom, #242424, #1f1f1f); }
    .sk-textarea {
        width: 100%; height: 120px; background: #191919; border: 1px solid #0c0c0c; color: #cdcdcd;
        font-family: Consolas, monospace; font-size: 11px; padding: 4px; resize: none; outline: none; box-sizing: border-box;
    }
    .sk-input {
        width: 100%; height: 20px; background: #191919; border: 1px solid #0c0c0c; color: #cdcdcd;
        font-family: Verdana, sans-serif; font-size: 11px; padding: 0 5px; outline: none; box-sizing: border-box;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
    }
    .sk-input:focus { border-color: #97b621; }
  `;
  const style = document.createElement('style'); style.innerHTML = css; document.head.appendChild(style);

  // -------------------------------------------------------------------------
  // 5. GUI CONTROLLER
  // -------------------------------------------------------------------------
  const gui = document.createElement('div'); gui.id = 'sk-gui'; gui.style.display = 'none'; document.body.appendChild(gui);
  showSplash(() => { gui.style.display = 'flex'; });

  const icons = {
    RAGE: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z"/><circle cx="12" cy="7" r="1.5" fill="currentColor"/><circle cx="18" cy="18" r="4"/><path d="M18 14v8M14 18h8"/></svg>`,
    AA: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
    LEGIT: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/><line x1="2" y1="12" x2="22" y2="12"/></svg>`,
    VISUALS: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>`,
    MISC: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    SANDBOX: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    NETWORK: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
    LUA: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`
  };

  window.__SK_VAL__ = (id, val, programmatic = false) => {
    state[id] = val;
    const el = document.getElementById(id);
    if(el) {
        if(el.type === 'checkbox') {
            document.getElementById('skb-'+id).className = `sk-cb-box ${val?'checked':''}`;
            document.getElementById('skl-'+id).className = `sk-label ${val?'active':''}`;
        }
        else if(el.type === 'range') {
            document.getElementById('skv-'+id).innerText = val + (el.dataset.unit || '');
            document.getElementById('skf-'+id).style.width = `${((val - el.min) / (el.max - el.min)) * 100}%`;
        }
        else if(el.tagName === 'SELECT') { el.value = val; }
        else if(el.tagName === 'TEXTAREA') { if(programmatic) el.value = val; }
        else if(el.tagName === 'INPUT') { if(programmatic) el.value = val; }
        else if(el.tagName === 'SPAN') { el.innerText = val; }
    }
    if (id === 'customModelEnabled') {
        if (val && !runtime.customModel.rootGroup) {
            window.__SK_MODEL_PRESET__?.();
        } else {
            modelApplyVisibility(resolveGame());
        }
    }
    if (id === 'csgoMode') {
        const g = resolveGame();
        if (val) {
            if (state.thirdPerson) window.__SK_VAL__('thirdPerson', false, true);
            csgoEnsureAssets(g);
            window.__SK_LOG__({ r: 151, g: 182, b: 33 }, '[CS:GO] POV enabled! Click game to lock mouse (1/2/3/Q/R/F)');
        } else {
            runtime.csgo.scope = 0;
            runtime.csgo.mouseDownL = false;
            if (document.pointerLockElement) { try { document.exitPointerLock(); } catch(_) {} }
            modelApplyVisibility(g);
        }
    }
    if(runtime.luaCallbacks[id]) { try { runtime.luaCallbacks[id](val); } catch(e){ console.error(e); } }
  };

  window.__SK_CALL_LUA__ = (id) => {
      if(runtime.luaCallbacks[id]) { try { runtime.luaCallbacks[id](); } catch(e){ console.error(e); } }
  };

  window.__SK_LOG__ = (color, msg) => {
    const col = color || { r: 151, g: 182, b: 33 };
    console.log(`%c[gamesense]%c ${msg}`, `color:rgb(${col.r},${col.g},${col.b});font-weight:bold;`, 'color:#fff;');
    if (!runtime.eventLogs) runtime.eventLogs = [];
    runtime.eventLogs.push({
      text: msg,
      color: col,
      time: performance.now()
    });
    if (runtime.eventLogs.length > 8) runtime.eventLogs.shift();
  };

  window.__SK_EXEC_LUA__ = () => {
      const code = document.getElementById('luaEditor').value;
      const status = document.getElementById('luaStatus');
      try {
          runtime.eventCallbacks = {}; // Clear old callbacks
          const args = Object.keys(LUA);
          const fn = new Function(...args, code);
          fn(...args.map(k => LUA[k]));
          if(status) { status.innerText = 'Script executed successfully.'; status.style.color = '#97b621'; }
      } catch (err) {
          if(status) { status.innerText = 'Error: ' + err.message; status.style.color = '#e8505b'; }
      }
  };

  window.__SK_POSE__ = (poseName) => {
     runtime.customPose = null; const g = resolveGame();
     if (g?.wumpus) { g.wumpus.setPoseControl(false); g.wumpus.setPose(poseName, true); if(g.ragdoll) { g.ragdoll.standing = true; g.ragdoll.limp = false; } }
  };
  
  window.__SK_CUSTOM_POSE__ = (poseName) => {
     runtime.customPose = poseName; const g = resolveGame();
     if (g?.wumpus) {
         if (!window.__ORIG_WUMPUS_UPDATE__) {
             window.__ORIG_WUMPUS_UPDATE__ = g.wumpus.update;
             g.wumpus.update = function(dt) {
                 window.__ORIG_WUMPUS_UPDATE__.call(this, dt);
                 if (runtime.customPose) {
                     const j = this.joints; const t = performance.now() * 0.001;
                     if (runtime.customPose === 'jerk') {
                         if (j.shoulderL) j.shoulderL.rotation.set(0.1, 0, 0.4); if (j.elbowL) j.elbowL.rotation.set(-0.5, 0, 0);
                         if (j.shoulderR) j.shoulderR.rotation.set(-0.3, -0.6, -0.4); if (j.elbowR) j.elbowR.rotation.set(-1.8 + Math.sin(t * 30) * 0.8, 0.2, 0.4); if (j.handR) j.handR.rotation.set(-0.5, 0, 0);
                         if (j.pelvis) j.pelvis.position.z = Math.sin(t * 30) * 0.05; if (j.hipL) j.hipL.rotation.set(0, 0, 0.3); if (j.hipR) j.hipR.rotation.set(0, 0, -0.3); if (j.head) j.head.rotation.set(-0.2 + Math.sin(t * 30) * 0.08, 0, 0);
                     } else if (runtime.customPose === 'twerk') {
                         if (j.pelvis) { j.pelvis.rotation.set(0.8, 0, 0); j.pelvis.position.y = 0.33 + Math.sin(t * 25) * 0.2; }
                         if (j.torso) j.torso.rotation.set(-0.8, 0, 0); if (j.legL) j.legL.rotation.set(-0.3, 0, 0); if (j.legR) j.legR.rotation.set(-0.3, 0, 0);
                         if (j.shoulderL) j.shoulderL.rotation.set(-0.5, 0, 0.5); if (j.shoulderR) j.shoulderR.rotation.set(-0.5, 0, -0.5); if (j.head) j.head.rotation.set(0.4, 0, 0);
                     }
                 }
             };
         }
         if (poseName) { g.wumpus.setPose('idle', true); g.wumpus.setPoseControl(true); } else g.wumpus.setPoseControl(false);
     }
  };
  
  window.__SK_RESET__ = () => resolveGame()?.reset();
  window.__SK_COINS__ = () => resolveGame()?.coins.add(1000);
  window.__SK_EXPLODE__ = () => {
      const g = resolveGame();
      if (!g || !g.ragdoll) return;
      for (const b of Object.values(g.ragdoll.bodies)) {
          if (b?.isEnabled()) b.applyImpulse({x: (Math.random()-0.5)*100, y: Math.random()*100, z: (Math.random()-0.5)*100}, true);
      }
      for (const j of ['neck', 'waist', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR', 'kneeL', 'kneeR']) {
          g.events.emit('sever', {joint: j});
      }
  };
  
  window.__SK_SPAWN_PROP__ = (size) => {
      const g = resolveGame();
      if (!g || !g.world) return;
      const rDesc = g.RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0);
      const rBody = g.world.createRigidBody(rDesc);
      const cDesc = g.RAPIER.ColliderDesc.cuboid(size/2, size/2, size/2).setMass(size*5);
      g.world.createCollider(cDesc, rBody);
      const T = g.THREE || window.THREE;
      const geo = new T.BoxGeometry(size, size, size);
      const mat = new T.MeshStandardMaterial({color: Math.random() * 0xffffff});
      const mesh = new T.Mesh(geo, mat);
      g.scene.add(mesh);
      runtime.props.push({body: rBody, mesh: mesh});
  };
  
  window.__SK_CLEAR_PROPS__ = () => {
      const g = resolveGame();
      if (!g) return;
      runtime.props.forEach(p => {
          g.scene.remove(p.mesh);
          g.world.removeRigidBody(p.body);
      });
      runtime.props = [];
  };

  // ---- Custom Model Loader (replaces Wumpus visual model) ----
  const MODEL_PRESET_URLS = {
      'CS:GO Phoenix (GLB)': 'https://cdn.jsdelivr.net/gh/StarKnightt/counter-strike-in-browser@main/public/models/bot_wrap.glb',
      'Robot (GLB)': 'https://raw.githubusercontent.com/mrdoob/three.js/r169/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
      'Soldier (GLB)': 'https://raw.githubusercontent.com/mrdoob/three.js/r169/examples/models/gltf/Soldier.glb'
  };
  const MODEL_SEGMENTS = ['head', 'torso', 'pelvis', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR'];

  function modelDisposeObject(root) {
      if (!root) return;
      const mats = new Set();
      root.traverse(o => {
          try { o.geometry?.dispose?.(); } catch(_) {}
          if (o.material) {
              (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m));
          }
      });
      mats.forEach(m => {
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'].forEach(k => {
              try { m[k]?.dispose?.(); } catch(_) {}
          });
          try { m.dispose?.(); } catch(_) {}
      });
  }

  function modelApplyVisibility(g) {
      const cm = runtime.customModel;
      const showCustom = Boolean(state.customModelEnabled && cm.rootGroup);
      if (g?.wumpus) {
          if (g.wumpus.root) g.wumpus.root.visible = !showCustom;
          if (g.wumpus.segments) {
              for (const s in g.wumpus.segments) {
                  g.wumpus.segments[s].visible = !showCustom && !(state.csgoMode && s === 'head');
              }
          }
      }
      if (cm.rootGroup) cm.rootGroup.visible = showCustom;
  }

  function modelClearScene(g) {
      const cm = runtime.customModel;
      if (cm.rootGroup) {
          if (cm.rootGroup.parent) cm.rootGroup.parent.remove(cm.rootGroup);
          else if (g?.scene) g.scene.remove(cm.rootGroup);
          modelDisposeObject(cm.rootGroup);
      }
      cm.rootGroup = null;
      cm.segments = null;
      cm.bones = null;
      cm.kind = null;
      cm.baseScale = 1;
      cm.active = false;
      cm.name = 'Default Wumpus';
      modelApplyVisibility(g);
  }

  function modelPrepareMaterials(T, object) {
      object.traverse(o => {
          if (!o.isMesh) return;
          o.frustumCulled = false;
          if (!o.material) {
              o.material = new T.MeshStandardMaterial({ color: 0xd8dce8, roughness: 0.55, metalness: 0.1 });
          } else {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach(m => {
                  if (m.isMeshStandardMaterial && m.metalness > 0.85 && !m.envMap) {
                      m.metalness = 0.45;
                  }
              });
          }
      });
  }

  function modelDetectHumanoidBones(object) {
      const allBones = [];
      const depthOf = (node) => {
          let d = 0, cur = node;
          while (cur.parent) { d++; cur = cur.parent; }
          return d;
      };
      object.traverse(o => {
          if (o.isBone) allBones.push({ bone: o, name: (o.name || '').toLowerCase(), depth: depthOf(o) });
      });
      if (!allBones.length) return null;

      const pick = (patterns, exclude) => {
          for (const re of patterns) {
              const found = allBones.find(b => re.test(b.name) && (!exclude || !exclude.test(b.name)));
              if (found) return found;
          }
          return null;
      };

      const map = {
          pelvis: pick([/hips/, /pelvis/]),
          torso: pick([/spine2/, /upperchest/, /chest/, /torso/, /spine1/, /spine/, /abdomen/]),
          head: pick([/^head$/, /mixamorig.*head/, /\bhead\b/, /head/], /end|top|nub|eye|jaw|ear/),
          armL: pick([/left.*upper.*arm/, /upperarm[_.]?l$/, /leftarm/, /arm[_.]?l$/], /fore|lower|hand|clavicle|shoulder/),
          armR: pick([/right.*upper.*arm/, /upperarm[_.]?r$/, /rightarm/, /arm[_.]?r$/], /fore|lower|hand|clavicle|shoulder/),
          foreL: pick([/left.*fore.*arm/, /left.*lower.*arm/, /forearm[_.]?l$/, /lowerarm[_.]?l$/, /fore[_.]?l$/]),
          foreR: pick([/right.*fore.*arm/, /right.*lower.*arm/, /forearm[_.]?r$/, /lowerarm[_.]?r$/, /fore[_.]?r$/]),
          legL: pick([/left.*up.*leg/, /left.*thigh/, /upperleg[_.]?l$/, /thigh[_.]?l$/, /upleg[_.]?l$/]),
          legR: pick([/right.*up.*leg/, /right.*thigh/, /upperleg[_.]?r$/, /thigh[_.]?r$/, /upleg[_.]?r$/]),
      };

      const matched = [];
      const T = resolveGame()?.THREE;
      if (!T) return null;
      for (const seg in map) {
          const entry = map[seg];
          if (!entry) continue;
          const restWorldQ = new T.Quaternion();
          entry.bone.updateWorldMatrix(true, false);
          entry.bone.getWorldQuaternion(restWorldQ);
          matched.push({
              seg,
              bone: entry.bone,
              depth: entry.depth,
              restWorldQ,
              restLocalQ: entry.bone.quaternion.clone()
          });
      }
      if (matched.length < 2) return null;
      matched.sort((a, b) => a.depth - b.depth);
      return matched;
  }

  function modelInstallObject(g, objOrSegs, label, forcedKind = null) {
      const T = g.THREE;
      modelClearScene(g);
      const cm = runtime.customModel;
      const rootGroup = new T.Group();
      rootGroup.name = 'skCustomModelRoot';

      if (forcedKind === 'segmented') {
          for (const seg of MODEL_SEGMENTS) {
              if (objOrSegs[seg]) rootGroup.add(objOrSegs[seg]);
          }
          cm.kind = 'segmented';
          cm.segments = objOrSegs;
          cm.baseScale = 1;
      } else {
          const obj = objOrSegs;
          modelPrepareMaterials(T, obj);
          obj.position.set(0, 0, 0);
          obj.rotation.set(0, 0, 0);
          obj.scale.set(1, 1, 1);
          obj.updateMatrixWorld(true);

          const box = new T.Box3().setFromObject(obj);
          if (box.isEmpty()) throw new Error('Model has empty geometry');
          const size = box.getSize(new T.Vector3());
          const center = box.getCenter(new T.Vector3());
          const maxDim = Math.max(size.y, size.x * 0.6, size.z * 0.6, 0.001);
          const baseScale = 1.85 / maxDim;

          // Place bottom near floor (torso at y~0.38 -> floor offset -0.38 / baseScale)
          obj.position.set(-center.x, -box.min.y - (0.38 / baseScale), -center.z);
          rootGroup.add(obj);
          rootGroup.updateMatrixWorld(true);

          const bones = modelDetectHumanoidBones(obj);
          cm.baseScale = baseScale;
          cm.bones = bones;
          cm.kind = bones ? 'skinned' : 'rigid';
      }

      g.scene.add(rootGroup);
      cm.rootGroup = rootGroup;
      cm.name = label;
      cm.active = true;

      window.__SK_VAL__('customModelEnabled', true, true);
      const tag = cm.kind === 'skinned' ? 'Rigged' : cm.kind === 'segmented' ? 'Ragdoll' : 'Rigid';
      window.__SK_VAL__('model_status', `Model: ${label} [${tag}]`, true);
      modelApplyVisibility(g);
      window.__SK_LOG__({ r: 151, g: 182, b: 33 }, `[Model] Loaded ${label} (${tag})`);
  }

  function modelBuildPreset(T, presetName) {
      const segs = {};
      MODEL_SEGMENTS.forEach(s => { segs[s] = new T.Group(); });
      const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05, ...opts });
      const addBox = (parent, w, h, d, m, x = 0, y = 0, z = 0) => {
          const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
          mesh.position.set(x, y, z);
          parent.add(mesh);
          return mesh;
      };

      if (presetName === 'Blocky Steve') {
          const skin = mat(0xc69072), hair = mat(0x3a2417), eyeW = mat(0xffffff), eyeB = mat(0x49359c);
          const shirt = mat(0x00a4a4), pants = mat(0x2d2d8e), shoe = mat(0x555555);
          addBox(segs.head, 0.56, 0.56, 0.56, skin, 0, 0.34, 0);
          addBox(segs.head, 0.58, 0.16, 0.58, hair, 0, 0.56, 0);
          addBox(segs.head, 0.14, 0.08, 0.02, eyeW, 0.12, 0.34, 0.28);
          addBox(segs.head, 0.14, 0.08, 0.02, eyeW, -0.12, 0.34, 0.28);
          addBox(segs.head, 0.07, 0.08, 0.03, eyeB, 0.10, 0.34, 0.285);
          addBox(segs.head, 0.07, 0.08, 0.03, eyeB, -0.10, 0.34, 0.285);
          addBox(segs.torso, 0.52, 0.42, 0.28, shirt, 0, 0.14, 0);
          addBox(segs.pelvis, 0.50, 0.18, 0.27, pants, 0, 0, 0);
          addBox(segs.armL, 0.20, 0.20, 0.20, shirt, 0, -0.06, 0);
          addBox(segs.armR, 0.20, 0.20, 0.20, shirt, 0, -0.06, 0);
          addBox(segs.foreL, 0.18, 0.24, 0.18, skin, 0, -0.10, 0);
          addBox(segs.foreR, 0.18, 0.24, 0.18, skin, 0, -0.10, 0);
          addBox(segs.legL, 0.22, 0.24, 0.22, pants, 0, -0.08, 0);
          addBox(segs.legR, 0.22, 0.24, 0.22, pants, 0, -0.08, 0);
          addBox(segs.legL, 0.23, 0.10, 0.30, shoe, 0, -0.21, 0.04);
          addBox(segs.legR, 0.23, 0.10, 0.30, shoe, 0, -0.21, 0.04);
      } else if (presetName === 'Roblox Noob') {
          const yellow = mat(0xf5cd30), blue = mat(0x0d69ac), green = mat(0x4b974b), black = mat(0x111111);
          const headMesh = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.48, 18), yellow);
          headMesh.position.set(0, 0.32, 0);
          segs.head.add(headMesh);
          addBox(segs.head, 0.05, 0.09, 0.04, black, 0.09, 0.36, 0.26);
          addBox(segs.head, 0.05, 0.09, 0.04, black, -0.09, 0.36, 0.26);
          addBox(segs.head, 0.16, 0.04, 0.04, black, 0, 0.22, 0.26);
          addBox(segs.torso, 0.54, 0.40, 0.28, blue, 0, 0.14, 0);
          addBox(segs.pelvis, 0.52, 0.18, 0.27, green, 0, 0, 0);
          addBox(segs.armL, 0.20, 0.20, 0.20, yellow, 0, -0.06, 0);
          addBox(segs.armR, 0.20, 0.20, 0.20, yellow, 0, -0.06, 0);
          addBox(segs.foreL, 0.19, 0.22, 0.19, yellow, 0, -0.09, 0);
          addBox(segs.foreR, 0.19, 0.22, 0.19, yellow, 0, -0.09, 0);
          addBox(segs.legL, 0.24, 0.26, 0.24, green, 0, -0.10, 0);
          addBox(segs.legR, 0.24, 0.26, 0.24, green, 0, -0.10, 0);
      } else {
          // Cyber Dummy (Skeet neon armor)
          const armor = mat(0x1d2028, { roughness: 0.35, metalness: 0.4 });
          const glow = new T.MeshBasicMaterial({ color: 0x97b621 });
          addBox(segs.head, 0.44, 0.48, 0.46, armor, 0, 0.32, 0);
          addBox(segs.head, 0.38, 0.12, 0.04, glow, 0, 0.34, 0.23);
          addBox(segs.torso, 0.50, 0.42, 0.28, armor, 0, 0.14, 0);
          addBox(segs.torso, 0.18, 0.18, 0.04, glow, 0, 0.16, 0.145);
          addBox(segs.pelvis, 0.44, 0.18, 0.24, armor, 0, 0, 0);
          addBox(segs.armL, 0.16, 0.20, 0.16, armor, 0, -0.06, 0);
          addBox(segs.armR, 0.16, 0.20, 0.16, armor, 0, -0.06, 0);
          addBox(segs.foreL, 0.15, 0.22, 0.15, glow, 0, -0.09, 0);
          addBox(segs.foreR, 0.15, 0.22, 0.15, glow, 0, -0.09, 0);
          addBox(segs.legL, 0.20, 0.28, 0.22, armor, 0, -0.11, 0);
          addBox(segs.legR, 0.20, 0.28, 0.22, armor, 0, -0.11, 0);
      }
      return segs;
  }

  async function modelLoadExternal(g, source, label, isLocalFile = false) {
      window.__SK_VAL__('model_status', 'Loading ' + label + '...', true);
      const lower = (label || '').toLowerCase();
      let ext = lower.endsWith('.glb') ? 'glb'
              : lower.endsWith('.gltf') ? 'gltf'
              : lower.endsWith('.obj') ? 'obj'
              : lower.endsWith('.fbx') ? 'fbx'
              : '';

      try {
          let buf = null;
          let text = null;
          if (isLocalFile) {
              if (ext === 'obj') text = await source.text();
              else buf = await source.arrayBuffer();
          } else if (!ext) {
              const res = await fetch(source);
              if (!res.ok) throw new Error('HTTP ' + res.status);
              buf = await res.arrayBuffer();
              const hdr = new Uint8Array(buf.slice(0, 16));
              const magic = String.fromCharCode(...hdr.slice(0, 4));
              if (magic === 'glTF') ext = 'glb';
              else if (String.fromCharCode(...hdr).includes('Kaydara')) ext = 'fbx';
              else if (String.fromCharCode(...hdr).trimStart().startsWith('{')) ext = 'gltf';
              else ext = 'obj';
              isLocalFile = true;
          }

          let loadedObj = null;
          if (ext === 'glb' || ext === 'gltf') {
              const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
                  import('three/addons/loaders/GLTFLoader.js'),
                  import('three/addons/loaders/DRACOLoader.js')
              ]);
              const loader = new GLTFLoader();
              const draco = new DRACOLoader();
              draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
              loader.setDRACOLoader(draco);
              const gltf = isLocalFile
                  ? await new Promise((res, rej) => loader.parse(buf, '', res, rej))
                  : await loader.loadAsync(source);
              loadedObj = gltf.scene || gltf.scenes?.[0];
          } else if (ext === 'obj') {
              const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
              const loader = new OBJLoader();
              loadedObj = isLocalFile
                  ? loader.parse(text ?? new TextDecoder().decode(buf))
                  : await loader.loadAsync(source);
          } else if (ext === 'fbx') {
              const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
              const loader = new FBXLoader();
              loadedObj = isLocalFile
                  ? loader.parse(buf, '')
                  : await loader.loadAsync(source);
          } else {
              throw new Error('Unsupported format (use .glb, .gltf, .obj, or .fbx)');
          }

          if (!loadedObj) throw new Error('Loader returned empty scene');
          modelInstallObject(g, loadedObj, label);
      } catch (err) {
          console.error('[gamesense model]', err);
          window.__SK_VAL__('model_status', 'Error: ' + (err?.message || err), true);
          window.__SK_LOG__({ r: 220, g: 70, b: 70 }, '[Model] Failed: ' + (err?.message || err));
      }
  }

  function modelUpdateFrame(g) {
      if (!g) return;
      modelApplyVisibility(g);
      const cm = runtime.customModel;
      if (!state.customModelEnabled || !cm.rootGroup || !g.ragdoll?.bodies) return;

      const T = g.THREE;
      const bodies = g.ragdoll.bodies;
      const userScale = (Number(state.modelScale) || 100) / 100;
      const offsetY = (Number(state.modelOffsetY) || 0) * 0.01;
      const yawRad = ((Number(state.modelRotY) || 0) * Math.PI) / 180;
      const yawQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yawRad);

      if (cm.kind === 'segmented' && cm.segments) {
          const tp = bodies.torso ? bodies.torso.translation() : { x: 0, y: 0, z: 0 };
          const v = new T.Vector3();
          const q = new T.Quaternion();
          for (const seg of MODEL_SEGMENTS) {
              const b = bodies[seg];
              const mSeg = cm.segments[seg];
              if (!b || !mSeg) continue;
              mSeg.visible = b.isEnabled() && !(state.csgoMode && seg === 'head');
              const t = b.translation();
              const r = b.rotation();
              v.set((t.x - tp.x) * userScale, (t.y - tp.y) * userScale, (t.z - tp.z) * userScale).applyQuaternion(yawQ);
              mSeg.position.set(tp.x + v.x, tp.y + v.y + offsetY, tp.z + v.z);
              q.set(r.x, r.y, r.z, r.w);
              mSeg.quaternion.copy(yawQ).multiply(q);
              mSeg.scale.setScalar(userScale);
          }
          return;
      }

      const useBones = cm.kind === 'skinned' && cm.bones && state.modelMode === 'Auto (Bones / Ragdoll)';
      if (useBones) {
          const anchor = bodies.pelvis || bodies.torso;
          if (!anchor) return;
          const t = anchor.translation();
          cm.rootGroup.position.set(t.x, t.y + offsetY, t.z);
          cm.rootGroup.quaternion.copy(yawQ);
          cm.rootGroup.scale.setScalar(cm.baseScale * userScale);
          cm.rootGroup.updateMatrixWorld(true);

          const curQ = new T.Quaternion();
          const targetWorldQ = new T.Quaternion();
          const parentWorldQ = new T.Quaternion();
          for (const entry of cm.bones) {
              const b = bodies[entry.seg];
              if (!b || !b.isEnabled()) continue;
              const r = b.rotation();
              curQ.set(r.x, r.y, r.z, r.w);
              targetWorldQ.copy(yawQ).multiply(curQ).multiply(entry.restWorldQ);
              if (entry.bone.parent) {
                  entry.bone.parent.updateWorldMatrix(true, false);
                  entry.bone.parent.getWorldQuaternion(parentWorldQ);
                  entry.bone.quaternion.copy(parentWorldQ).invert().multiply(targetWorldQ);
              } else {
                  entry.bone.quaternion.copy(targetWorldQ);
              }
              entry.bone.updateMatrix();
              entry.bone.updateMatrixWorld(false, false);
          }
          return;
      }

      if (cm.bones) {
          for (const entry of cm.bones) entry.bone.quaternion.copy(entry.restLocalQ);
      }
      const segName = state.modelMode === 'Rigid (Pelvis)' ? 'pelvis' : 'torso';
      const anchor = bodies[segName] || bodies.torso;
      if (!anchor) return;
      const t = anchor.translation();
      const r = anchor.rotation();
      cm.rootGroup.position.set(t.x, t.y + offsetY, t.z);
      cm.rootGroup.quaternion.set(r.x, r.y, r.z, r.w).multiply(yawQ);
      cm.rootGroup.scale.setScalar(cm.baseScale * userScale);
  }

  window.__SK_MODEL_PRESET__ = () => {
      const g = resolveGame();
      if (!g || !g.scene || !g.THREE) return;
      const preset = state.modelPreset || 'Blocky Steve';
      if (MODEL_PRESET_URLS[preset]) {
          modelLoadExternal(g, MODEL_PRESET_URLS[preset], preset + '.glb', false);
      } else {
          const segs = modelBuildPreset(g.THREE, preset);
          modelInstallObject(g, segs, preset, 'segmented');
      }
  };

  window.__SK_MODEL_URL__ = () => {
      const g = resolveGame();
      if (!g || !g.scene || !g.THREE) return;
      const url = (state.modelUrl || '').trim();
      if (!url) return alert('Paste a direct .glb / .gltf / .obj / .fbx URL first!');
      const name = url.split('?')[0].split('/').pop() || 'custom_model';
      modelLoadExternal(g, url, name, false);
  };

  window.__SK_MODEL_FILE__ = () => {
      const g = resolveGame();
      if (!g || !g.scene || !g.THREE) return;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.glb,.gltf,.obj,.fbx';
      inp.style.display = 'none';
      inp.onchange = async () => {
          const file = inp.files && inp.files[0];
          inp.remove();
          if (!file) return;
          await modelLoadExternal(g, file, file.name, true);
      };
      document.body.appendChild(inp);
      inp.click();
  };


  // ---- CS:GO First-Person, 3D Weapons, Audio & Authentic HUD ----
  if (!document.getElementById('sk-csgo-font')) {
      const fLink = document.createElement('link');
      fLink.id = 'sk-csgo-font';
      fLink.rel = 'stylesheet';
      fLink.href = 'https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&display=swap';
      document.head.appendChild(fLink);
  }

  const CSGO_BASE = 'https://cdn.jsdelivr.net/gh/StarKnightt/counter-strike-in-browser@main/public/';
  const CSGO_WEAPONS = {
      ak47: {
          name: 'AK-47', slot: 1, url: CSGO_BASE + 'models/ak47.glb',
          pos: [0.29, -0.14, -0.36], rot: [0.02, 0.02, 0.03], scale: 1.0,
          rpm: 600, damage: 36, hsMult: 4.0, impulse: 16, reloadMs: 1800, drawMs: 650,
          fireSnd: 'ak47_fire', reloadSnd: 'ak47_reload_1'
      },
      awp: {
          name: 'AWP', slot: 2, url: CSGO_BASE + 'models/awp.glb',
          pos: [0.26, -0.165, -0.42], rot: [0.03, 0.10, 0.03], scale: 1.0,
          rpm: 46, damage: 115, hsMult: 4.0, impulse: 38, reloadMs: 2400, drawMs: 800,
          fireSnd: 'awp_fire', reloadSnd: 'ak47_reload_1'
      },
      knife: {
          name: 'KNIFE', slot: 3, url: CSGO_BASE + 'models/knife.glb',
          pos: [0.20, -0.14, -0.35], rot: [1.112, 0.582, 0.999], scale: 1.0,
          rpm: 150, damage: 45, hsMult: 2.0, impulse: 14, reloadMs: 0, drawMs: 450,
          fireSnd: 'knife_swing', reloadSnd: null
      }
  };
  const CSGO_SOUNDS = {
      ak47_fire: CSGO_BASE + 'audio/ak47_fire.ogg',
      ak47_reload_1: CSGO_BASE + 'audio/ak47_reload_1.ogg',
      awp_fire: CSGO_BASE + 'audio/awp_fire.ogg',
      knife_swing: CSGO_BASE + 'audio/knife_swing.ogg',
      knife_flesh_1: CSGO_BASE + 'audio/knife_flesh_1.ogg',
      knife_wall: CSGO_BASE + 'audio/knife_wall.ogg',
      headshot: CSGO_BASE + 'audio/headshot.ogg',
      impact_flesh_1: CSGO_BASE + 'audio/impact_flesh_1.ogg',
      impact_concrete_1: CSGO_BASE + 'audio/impact_concrete_1.ogg',
      step_concrete_1: CSGO_BASE + 'audio/step_concrete_1.ogg',
      step_concrete_2: CSGO_BASE + 'audio/step_concrete_2.ogg',
      step_concrete_3: CSGO_BASE + 'audio/step_concrete_3.ogg'
  };

  function csgoPlaySound(key, vol = 0.5) {
      if (!state.csgoSounds || !CSGO_SOUNDS[key]) return;
      try {
          let base = runtime.csgo.audioCache[key];
          if (!base) {
              base = new Audio(CSGO_SOUNDS[key]);
              base.preload = 'auto';
              runtime.csgo.audioCache[key] = base;
          }
          const inst = base.cloneNode();
          inst.volume = Math.max(0, Math.min(1, vol));
          inst.play().catch(() => {});
      } catch (_) {}
  }

  function csgoBuildFallbackWeapon(T, id) {
      const grp = new T.Group();
      const dark = new T.MeshStandardMaterial({ color: 0x24262b, roughness: 0.45, metalness: 0.5 });
      const wood = new T.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.7 });
      const steel = new T.MeshStandardMaterial({ color: 0x8e95a3, roughness: 0.3, metalness: 0.7 });
      if (id === 'knife') {
          const handle = new T.Mesh(new T.BoxGeometry(0.03, 0.14, 0.03), dark);
          const blade = new T.Mesh(new T.BoxGeometry(0.012, 0.22, 0.045), steel);
          blade.position.set(0, 0.17, -0.01);
          grp.add(handle, blade);
      } else if (id === 'awp') {
          const green = new T.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.6 });
          const body = new T.Mesh(new T.BoxGeometry(0.055, 0.09, 0.65), green);
          const barrel = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.55, 10), dark);
          barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.55);
          const scope = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.26, 12), dark);
          scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.08, -0.1);
          grp.add(body, barrel, scope);
      } else {
          const body = new T.Mesh(new T.BoxGeometry(0.05, 0.085, 0.48), dark);
          const barrel = new T.Mesh(new T.CylinderGeometry(0.013, 0.013, 0.35, 10), dark);
          barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.4);
          const handguard = new T.Mesh(new T.BoxGeometry(0.048, 0.06, 0.22), wood);
          handguard.position.set(0, -0.005, -0.22);
          const mag = new T.Mesh(new T.BoxGeometry(0.036, 0.16, 0.06), wood);
          mag.position.set(0, -0.11, -0.08); mag.rotation.x = 0.25;
          grp.add(body, barrel, handguard, mag);
      }
      return grp;
  }

  async function csgoEnsureAssets(g) {
      const cs = runtime.csgo;
      if (!g || !g.THREE) return;
      const T = g.THREE;

      // Preload core sounds
      Object.keys(CSGO_SOUNDS).forEach(k => {
          if (!cs.audioCache[k]) {
              const a = new Audio(CSGO_SOUNDS[k]);
              a.preload = 'auto';
              cs.audioCache[k] = a;
          }
      });

      if (!cs.vmScene) {
          cs.vmScene = new T.Scene();
          cs.vmScene.add(new T.AmbientLight(0xffffff, 1.35));
          const dl1 = new T.DirectionalLight(0xffffff, 1.85); dl1.position.set(2, 4, 3); cs.vmScene.add(dl1);
          const dl2 = new T.DirectionalLight(0xd8e4ff, 0.55); dl2.position.set(-3, 1, 2); cs.vmScene.add(dl2);
          cs.muzzleLight = new T.PointLight(0xffaa33, 0, 3.5);
          cs.muzzleLight.position.set(0.25, -0.08, -0.75);
          cs.vmScene.add(cs.muzzleLight);
          cs.vmCamera = new T.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.01, 10);
          cs.vmGroup = new T.Group();
          cs.vmScene.add(cs.vmGroup);
      }

      if (cs.vmLoaded || cs.vmLoading) return;
      cs.vmLoading = true;

      // Instant fallback silhouettes while GLBs fetch
      for (const id of Object.keys(CSGO_WEAPONS)) {
          if (!cs.vmModels[id]) {
              const fb = csgoBuildFallbackWeapon(T, id);
              const def = CSGO_WEAPONS[id];
              fb.position.set(...def.pos);
              fb.rotation.set(...def.rot);
              fb.visible = (cs.weapon === id);
              cs.vmGroup.add(fb);
              cs.vmModels[id] = fb;
          }
      }

      try {
          const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
              import('three/addons/loaders/GLTFLoader.js'),
              import('three/addons/loaders/DRACOLoader.js')
          ]);
          const loader = new GLTFLoader();
          const draco = new DRACOLoader();
          draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
          loader.setDRACOLoader(draco);

          await Promise.all(Object.entries(CSGO_WEAPONS).map(async ([id, def]) => {
              try {
                  const gltf = await loader.loadAsync(def.url);
                  const model = gltf.scene || gltf.scenes?.[0];
                  if (!model) return;
                  model.traverse(o => {
                      if (o.isMesh) {
                          o.frustumCulled = false;
                          if (o.material?.isMeshStandardMaterial && o.material.metalness > 0.85 && !o.material.envMap) {
                              o.material.metalness = 0.45;
                          }
                      }
                  });
                  model.position.set(...def.pos);
                  model.rotation.set(...def.rot);
                  model.scale.setScalar(def.scale);
                  model.visible = (cs.weapon === id);
                  if (cs.vmModels[id]) {
                      cs.vmGroup.remove(cs.vmModels[id]);
                      modelDisposeObject(cs.vmModels[id]);
                  }
                  cs.vmGroup.add(model);
                  cs.vmModels[id] = model;
              } catch (e) {
                  console.warn('[CS:GO] Viewmodel fallback kept for', id, e);
              }
          }));
          cs.vmLoaded = true;
      } catch (e) {
          console.warn('[CS:GO] GLTFLoader failed, using fallback viewmodels', e);
      } finally {
          cs.vmLoading = false;
      }
  }

  function csgoSwitchWeapon(id) {
      const cs = runtime.csgo;
      if (!CSGO_WEAPONS[id] || cs.weapon === id) return;
      cs.lastWeapon = cs.weapon;
      cs.weapon = id;
      cs.scope = 0;
      cs.reloadingUntil = 0;
      cs.inspectUntil = 0;
      cs.drawUntil = performance.now() + CSGO_WEAPONS[id].drawMs;
      for (const k in cs.vmModels) {
          if (cs.vmModels[k]) cs.vmModels[k].visible = (k === id);
      }
  }

  function csgoReload() {
      const cs = runtime.csgo;
      const def = CSGO_WEAPONS[cs.weapon];
      const inv = cs.inv[cs.weapon];
      if (!def || !inv || !def.reloadMs) return;
      const now = performance.now();
      if (cs.reloadingUntil > now || inv.mag >= inv.maxMag || inv.reserve <= 0) return;
      cs.scope = 0;
      cs.reloadingUntil = now + def.reloadMs;
      if (def.reloadSnd) csgoPlaySound(def.reloadSnd, 0.55);
      setTimeout(() => {
          if (cs.reloadingUntil <= 0 || cs.weapon !== Object.keys(CSGO_WEAPONS).find(k => CSGO_WEAPONS[k] === def)) return;
          const need = inv.maxMag - inv.mag;
          const take = Math.min(need, inv.reserve);
          inv.mag += take;
          inv.reserve -= take;
          cs.reloadingUntil = 0;
      }, def.reloadMs);
  }

  function csgoAddKillfeed(killer, victim, weapon, headshot, local = true) {
      const cs = runtime.csgo;
      cs.killfeed.unshift({ killer, victim, weapon, headshot, local, time: performance.now() });
      if (cs.killfeed.length > 6) cs.killfeed.pop();
  }

  function csgoSpawnTracer(g, start, end) {
      const T = g.THREE;
      const geo = new T.BufferGeometry().setFromPoints([start, end]);
      const mat = new T.LineBasicMaterial({ color: 0xffdc7a, transparent: true, opacity: 0.85 });
      const line = new T.Line(geo, mat);
      g.scene.add(line);
      runtime.csgo.tracers.push({ line, mat, geo, dieAt: performance.now() + 90 });
  }

  window.__SK_CSGO_TARGETS__ = () => {
      const g = resolveGame();
      if (!g || !g.world || !g.THREE || !g.RAPIER) return;
      const T = g.THREE;
      const cs = runtime.csgo;
      const names = ['BOT_Albert', 'BOT_Boris', 'BOT_Vitaliy', 'BOT_Gabe', 'BOT_Oleg'];
      for (let i = 0; i < 5; i++) {
          const x = (Math.random() - 0.5) * 5.6;
          const z = (Math.random() - 0.5) * 5.8;
          const y = 1.2 + i * 0.25;
          const bodyDesc = g.RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.4).setAngularDamping(0.8);
          const body = g.world.createRigidBody(bodyDesc);
          const colDesc = g.RAPIER.ColliderDesc.cuboid(0.28, 0.72, 0.22).setMass(1.5).setRestitution(0.2);
          g.world.createCollider(colDesc, body);

          const grp = new T.Group();
          const torso = new T.Mesh(new T.BoxGeometry(0.54, 0.96, 0.42), new T.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.6 }));
          torso.position.set(0, -0.18, 0);
          const head = new T.Mesh(new T.SphereGeometry(0.24, 14, 14), new T.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.55 }));
          head.position.set(0, 0.50, 0);
          const bandana = new T.Mesh(new T.BoxGeometry(0.49, 0.14, 0.49), new T.MeshStandardMaterial({ color: 0x1c1c1c }));
          bandana.position.set(0, 0.48, 0);
          grp.add(torso, head, bandana);
          g.scene.add(grp);

          cs.targets.push({ body, mesh: grp, hp: 100, name: names[i % names.length] + '_' + Math.floor(Math.random() * 90 + 10) });
      }
      window.__SK_LOG__({ r: 151, g: 182, b: 33 }, '[CS:GO] Spawned 5 Target Bots!');
  };

  function csgoFire(g, isSecondary = false) {
      const cs = runtime.csgo;
      if (!g || !g.camera || !g.physics) return;
      const now = performance.now();
      if (cs.drawUntil > now || cs.reloadingUntil > now || cs.nextFireAt > now) return;

      const wId = cs.weapon;
      const def = CSGO_WEAPONS[wId];
      const inv = cs.inv[wId];

      if (wId === 'awp' && isSecondary) {
          cs.scope = (cs.scope + 1) % 3;
          csgoPlaySound('knife_swing', 0.2);
          return;
      }
      if (wId === 'ak47' && isSecondary) return;

      if (wId !== 'knife') {
          if (inv.mag <= 0) {
              csgoReload();
              return;
          }
          inv.mag--;
      }

      const intervalMs = wId === 'knife' && isSecondary ? 780 : (60000 / def.rpm);
      cs.nextFireAt = now + intervalMs;
      if (wId === 'awp') cs.scope = 0;

      // Kick & recoil
      cs.kickPos = wId === 'awp' ? 0.08 : wId === 'knife' ? -0.14 : 0.035;
      cs.kickRot = wId === 'awp' ? 0.14 : wId === 'knife' ? 0.25 : 0.045;
      cs.recoilSpread = Math.min(28, cs.recoilSpread + (wId === 'awp' ? 22 : wId === 'ak47' ? 6 : 0));
      if (wId !== 'knife') {
          cs.pitch = Math.min(1.5, cs.pitch + (wId === 'awp' ? 0.065 : 0.018));
          cs.yaw += (Math.random() - 0.5) * (wId === 'ak47' ? 0.012 : 0.004);
          cs.muzzleOffAt = now + 45;
          if (cs.muzzleLight) cs.muzzleLight.intensity = 4.5;
      }

      if (def.fireSnd) csgoPlaySound(def.fireSnd, wId === 'awp' ? 0.65 : 0.48);

      const T = g.THREE;
      const origin = g.camera.position.clone();
      const dir = new T.Vector3();
      g.camera.getWorldDirection(dir);
      // Slight movement inaccuracy
      if (wId !== 'knife' && !(wId === 'awp' && cs.scope > 0)) {
          const err = Math.min(0.06, cs.moveSpeed * 0.005 + (cs.recoilSpread * 0.0007));
          dir.x += (Math.random() - 0.5) * err;
          dir.y += (Math.random() - 0.5) * err;
          dir.z += (Math.random() - 0.5) * err;
          dir.normalize();
      }

      const maxDist = wId === 'knife' ? 2.8 : 90;
      const hit = g.physics.raycast(origin, dir, maxDist, (tag) => !tag || tag.kind !== 'seg');

      if (wId !== 'knife') {
          const endPt = hit ? new T.Vector3(hit.point.x, hit.point.y, hit.point.z) : origin.clone().addScaledVector(dir, 30);
          const startPt = origin.clone().addScaledVector(dir, 0.45);
          startPt.y -= 0.08;
          csgoSpawnTracer(g, startPt, endPt);
      }

      if (!hit) return;

      const body = hit.collider?.parent();
      const hitPt = hit.point;
      const sPt = projectWorldToScreen(hitPt, g.camera, g);

      // Check spawned CS:GO targets
      let hitTarget = null;
      if (body) {
          hitTarget = cs.targets.find(tg => tg.body.handle === body.handle);
      }
      // Check remote multiplayer players
      let hitRemoteId = null;
      if (!hitTarget && body) {
          for (const rid in runtime.network.skeletons) {
              const sk = runtime.network.skeletons[rid];
              if (sk?.bodies && Object.values(sk.bodies).some(rb => rb.handle === body.handle)) {
                  hitRemoteId = rid;
                  break;
              }
          }
      }

      if (hitTarget) {
          const tPos = hitTarget.body.translation();
          const isHS = hitPt.y > tPos.y + 0.28;
          const mult = isHS ? def.hsMult : 1;
          const dmg = Math.round(def.damage * mult * (wId === 'knife' && isSecondary ? 1.8 : 1));
          hitTarget.hp -= dmg;
          hitTarget.body.applyImpulse({ x: dir.x * def.impulse, y: dir.y * def.impulse + 3, z: dir.z * def.impulse }, true);
          hitTarget.body.wakeUp();
          if (sPt && state.hitmarkers) runtime.hitlogs.push({ x: sPt.x, y: sPt.y, dmg, life: 40, alpha: 1.0 });
          csgoPlaySound(isHS ? 'headshot' : (wId === 'knife' ? 'knife_flesh_1' : 'impact_flesh_1'), 0.65);

          if (hitTarget.hp <= 0) {
              cs.ctScore++;
              if (g.coins) g.coins.add(300, hitPt);
              csgoAddKillfeed(state.mpNickname, hitTarget.name, wId, isHS, true);
              // Respawn target elsewhere
              hitTarget.hp = 100;
              hitTarget.body.setTranslation({ x: (Math.random() - 0.5) * 5.4, y: 1.8, z: (Math.random() - 0.5) * 5.6 }, true);
              hitTarget.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          }
      } else if (hitRemoteId) {
          const rp = runtime.network.remotePlayers[hitRemoteId];
          const vName = rp?.nick || hitRemoteId.slice(0, 8);
          const isHS = hitPt.y > (rp?.lastHeadY || 1.4) - 0.2;
          const dmg = Math.round(def.damage * (isHS ? def.hsMult : 1));
          if (sPt && state.hitmarkers) runtime.hitlogs.push({ x: sPt.x, y: sPt.y, dmg, life: 40, alpha: 1.0 });
          csgoPlaySound(isHS ? 'headshot' : (wId === 'knife' ? 'knife_flesh_1' : 'impact_flesh_1'), 0.65);
          if (dmg >= 100 || isHS) {
              cs.ctScore++;
              csgoAddKillfeed(state.mpNickname, vName, wId, isHS, true);
          }
      } else if (body && hit.tag?.kind !== 'world') {
          const f = def.impulse * (wId === 'knife' && isSecondary ? 1.8 : 1);
          body.applyImpulse({ x: dir.x * f, y: dir.y * f + 2.5, z: dir.z * f }, true);
          body.wakeUp();
          if (sPt && state.hitmarkers) runtime.hitlogs.push({ x: sPt.x, y: sPt.y, dmg: def.damage, life: 35, alpha: 1.0 });
          csgoPlaySound(wId === 'knife' ? 'knife_wall' : 'impact_concrete_1', 0.5);
      } else {
          csgoPlaySound(wId === 'knife' ? 'knife_wall' : 'impact_concrete_1', 0.42);
      }
  }

  function csgoUpdateStep(g, now) {
      const cs = runtime.csgo;
      const dt = Math.min(0.05, Math.max(0.001, (now - cs.lastFrameTime) / 1000));
      cs.lastFrameTime = now;

      // Sync target bot meshes
      for (const tg of cs.targets) {
          const p = tg.body.translation();
          const q = tg.body.rotation();
          tg.mesh.position.set(p.x, p.y, p.z);
          tg.mesh.quaternion.set(q.x, q.y, q.z, q.w);
      }

      // Fade bullet tracers & muzzle light
      for (let i = cs.tracers.length - 1; i >= 0; i--) {
          const tr = cs.tracers[i];
          if (now >= tr.dieAt) {
              g.scene.remove(tr.line);
              tr.geo.dispose(); tr.mat.dispose();
              cs.tracers.splice(i, 1);
          } else {
              tr.mat.opacity = Math.max(0, (tr.dieAt - now) / 90);
          }
      }
      if (cs.muzzleLight && now > cs.muzzleOffAt) cs.muzzleLight.intensity = 0;

      // Decay weapon recoil & sway
      cs.recoilSpread = Math.max(0, cs.recoilSpread - dt * 36);
      cs.kickPos += (0 - cs.kickPos) * Math.min(1, dt * 18);
      cs.kickRot += (0 - cs.kickRot) * Math.min(1, dt * 16);
      cs.swayX += (0 - cs.swayX) * Math.min(1, dt * 12);
      cs.swayY += (0 - cs.swayY) * Math.min(1, dt * 12);

      // Update round timer
      if (now > cs.roundEnd) cs.roundEnd = now + 115000;

      if (!state.csgoMode || !g?.ragdoll?.bodies) return;

      // Auto-fire AK-47 / Knife when holding LMB
      if (cs.mouseDownL && document.pointerLockElement === g.canvas && CSGO_WEAPONS[cs.weapon]?.rpm >= 140) {
          csgoFire(g, false);
      }

      const r = g.ragdoll;
      const bodies = r.bodies;
      const T = g.THREE;
      if (!bodies.torso || !bodies.pelvis || !bodies.torso.isEnabled()) return;

      // Keep Wumpus upright & facing cs.yaw while walking in CS:GO POV
      if (!state.antiAimEnabled && !state.freezeWumpus && !state.noclipEnabled) {
          r.limp = false; r.standing = true;
          const faceQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), cs.yaw + Math.PI);
          bodies.pelvis.setRotation({ x: faceQ.x, y: faceQ.y, z: faceQ.z, w: faceQ.w }, true);
          bodies.torso.setRotation({ x: faceQ.x, y: faceQ.y, z: faceQ.z, w: faceQ.w }, true);
          bodies.pelvis.setAngvel({ x: 0, y: 0, z: 0 }, true);
          bodies.torso.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }

      const fwd = new T.Vector3(-Math.sin(cs.yaw), 0, -Math.cos(cs.yaw));
      const right = new T.Vector3(Math.cos(cs.yaw), 0, -Math.sin(cs.yaw));
      const move = new T.Vector3(0, 0, 0);
      if (keys.w) move.add(fwd);
      if (keys.s) move.sub(fwd);
      if (keys.a) move.sub(right);
      if (keys.d) move.add(right);

      const crouching = keys.control || keys.c;
      const shiftWalk = keys.shift;
      const wMult = cs.weapon === 'knife' ? 1.15 : cs.weapon === 'awp' ? (cs.scope ? 0.55 : 0.88) : 1.0;
      const speedScale = (Number(state.walkSpeed) || 60) / 60;
      const speed = 4.2 * wMult * speedScale * (crouching || shiftWalk ? 0.52 : 1.0);

      if (!state.noclipEnabled) {
          bodies.torso.setGravityScale(1, true);
          bodies.pelvis.setGravityScale(1, true);
          if (move.lengthSq() > 0) {
              move.normalize().multiplyScalar(speed);
              bodies.pelvis.setLinvel({ x: move.x, y: bodies.pelvis.linvel().y, z: move.z }, true);
              bodies.torso.setLinvel({ x: move.x, y: bodies.torso.linvel().y, z: move.z }, true);
              cs.moveSpeed = move.length();
              cs.bobPhase += dt * (crouching || shiftWalk ? 7 : 11.5);

              // CS:GO concrete footsteps
              const pPos = bodies.pelvis.translation();
              if (!crouching && !shiftWalk && pPos.y < 1.05 && now - cs.lastStepAt > 340) {
                  cs.lastStepAt = now;
                  const sIdx = 1 + Math.floor(Math.random() * 3);
                  csgoPlaySound('step_concrete_' + sIdx, 0.25);
              }
          } else {
              const pv = bodies.pelvis.linvel();
              const tv = bodies.torso.linvel();
              bodies.pelvis.setLinvel({ x: pv.x * 0.72, y: pv.y, z: pv.z * 0.72 }, true);
              bodies.torso.setLinvel({ x: tv.x * 0.72, y: tv.y, z: tv.z * 0.72 }, true);
              cs.moveSpeed = 0;
          }

          if (keys.space) {
              const pv = bodies.pelvis.linvel();
              const pt = bodies.pelvis.translation();
              if (Math.abs(pv.y) < 1.2 && pt.y < 1.25) {
                  const jv = (Number(state.jumpForce) || 45) * 0.135;
                  bodies.pelvis.setLinvel({ x: pv.x, y: jv, z: pv.z }, true);
                  bodies.torso.setLinvel({ x: bodies.torso.linvel().x, y: jv, z: bodies.torso.linvel().z }, true);
              }
              keys.space = false;
          }
      }

      // Sync fake HP display with Wumpus limb/limp state
      let severed = 0;
      for (const j of ['neck', 'waist', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR']) {
          if (r.isSevered(j)) severed++;
      }
      cs.hp = Math.max(1, 100 - severed * 12);
  }

  function csgoRenderViewmodel(renderer, mainCamera) {
      const cs = runtime.csgo;
      if (!state.csgoMode || !state.csgoViewmodel || !cs.vmScene || !cs.vmCamera || !cs.vmGroup) return;
      if (cs.weapon === 'awp' && cs.scope > 0) return;

      const now = performance.now();
      cs.vmCamera.aspect = mainCamera.aspect;
      cs.vmCamera.updateProjectionMatrix();

      const bobX = Math.cos(cs.bobPhase * 0.5) * 0.008 * Math.min(1, cs.moveSpeed / 4);
      const bobY = Math.abs(Math.sin(cs.bobPhase)) * -0.012 * Math.min(1, cs.moveSpeed / 4);

      let drawY = 0, reloadRot = 0, inspectRotY = 0, inspectRotZ = 0;
      if (cs.drawUntil > now) {
          const def = CSGO_WEAPONS[cs.weapon];
          const p = (cs.drawUntil - now) / def.drawMs;
          drawY = -0.24 * p * p;
      }
      if (cs.reloadingUntil > now) {
          const def = CSGO_WEAPONS[cs.weapon];
          const t = 1 - (cs.reloadingUntil - now) / def.reloadMs;
          reloadRot = -Math.sin(t * Math.PI) * 0.55;
          drawY -= Math.sin(t * Math.PI) * 0.06;
      }
      if (cs.inspectUntil > now) {
          const t = 1 - (cs.inspectUntil - now) / 1800;
          inspectRotY = Math.sin(t * Math.PI) * 0.48;
          inspectRotZ = Math.sin(t * Math.PI * 2) * 0.14;
      }

      cs.vmGroup.position.set(bobX + cs.swayX, bobY + drawY + cs.swayY, cs.kickPos);
      cs.vmGroup.rotation.set(cs.kickRot + reloadRot, inspectRotY, inspectRotZ);

      const prevAuto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      window.__SK_ORIG_RENDER__.call(renderer, cs.vmScene, cs.vmCamera);
      renderer.autoClear = prevAuto;
  }

  function csgoDrawWeaponIcon(c, wId, x, y, scale = 1) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#ffffff';
      if (wId === 'ak47') {
          // AK-47 silhouette
          c.beginPath();
          c.moveTo(-22, 2); c.lineTo(-12, -2); c.lineTo(14, -2); c.lineTo(14, -4); c.lineTo(18, -4); c.lineTo(18, -1);
          c.lineTo(28, -1); c.lineTo(28, 1); c.lineTo(18, 1); c.lineTo(16, 3); c.lineTo(6, 3);
          c.lineTo(9, 11); c.lineTo(4, 12); c.lineTo(1, 3); c.lineTo(-5, 3);
          c.lineTo(-7, 9); c.lineTo(-10, 9); c.lineTo(-9, 3); c.lineTo(-22, 6);
          c.closePath(); c.fill();
      } else if (wId === 'awp') {
          // AWP silhouette with scope
          c.fillRect(-10, -7, 16, 3);
          c.fillRect(-5, -4, 2, 2); c.fillRect(1, -4, 2, 2);
          c.beginPath();
          c.moveTo(-26, 3); c.lineTo(-14, -2); c.lineTo(10, -2); c.lineTo(30, -1); c.lineTo(30, 1);
          c.lineTo(10, 1); c.lineTo(6, 4); c.lineTo(-6, 4); c.lineTo(-9, 9); c.lineTo(-12, 9);
          c.lineTo(-12, 4); c.lineTo(-26, 6);
          c.closePath(); c.fill();
      } else {
          // Knife silhouette
          c.beginPath();
          c.moveTo(-14, 3); c.lineTo(-4, 0); c.lineTo(-3, -3); c.lineTo(-1, -3); c.lineTo(-1, -1);
          c.lineTo(15, -3); c.lineTo(19, 0); c.lineTo(13, 3); c.lineTo(-2, 3); c.lineTo(-14, 5);
          c.closePath(); c.fill();
      }
      c.restore();
  }

  function csgoDrawHud(g) {
      if (!state.csgoMode || !state.csgoHud) return;
      const cs = runtime.csgo;
      const W = window.innerWidth, H = window.innerHeight;
      const FONT = "'Rajdhani', 'Arial Narrow', 'Bahnschrift', sans-serif";
      const now = performance.now();

      // 1. AWP Sniper Scope Overlay
      if (cs.weapon === 'awp' && cs.scope > 0) {
          const rad = Math.min(W, H) * 0.44;
          ctx.save();
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.rect(0, 0, W, H);
          ctx.arc(W / 2, H / 2, rad, 0, Math.PI * 2, true);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(W / 2 - rad, H / 2); ctx.lineTo(W / 2 + rad, H / 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W / 2, H / 2 - rad); ctx.lineTo(W / 2, H / 2 + rad); ctx.stroke();
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(W / 2 - rad, H / 2); ctx.lineTo(W / 2 - rad * 0.42, H / 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W / 2 + rad * 0.42, H / 2); ctx.lineTo(W / 2 + rad, H / 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W / 2, H / 2 + rad * 0.42); ctx.lineTo(W / 2, H / 2 + rad); ctx.stroke();
          ctx.restore();
      } else {
          // 2. Dynamic CS:GO Green Crosshair
          const gap = 5 + Math.min(24, cs.moveSpeed * 2.1 + cs.recoilSpread * 0.85);
          const len = 7;
          const cx = W / 2, cy = H / 2;
          ctx.save();
          ctx.fillStyle = '#000000';
          ctx.fillRect(cx - gap - len - 1, cy - 2, len + 2, 4);
          ctx.fillRect(cx + gap - 1, cy - 2, len + 2, 4);
          ctx.fillRect(cx - 2, cy - gap - len - 1, 4, len + 2);
          ctx.fillRect(cx - 2, cy + gap - 1, 4, len + 2);
          ctx.fillStyle = '#38ff38';
          ctx.fillRect(cx - gap - len, cy - 1, len, 2);
          ctx.fillRect(cx + gap, cy - 1, len, 2);
          ctx.fillRect(cx - 1, cy - gap - len, 2, len);
          ctx.fillRect(cx - 1, cy + gap, 2, len);
          ctx.restore();
      }

      // 3. Top-Left CS:GO Radar
      const rx = 20, ry = 20, rSize = 148, rCx = rx + rSize / 2, rCy = ry + rSize / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rCx, rCy, rSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14, 18, 24, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.stroke();
      ctx.clip();

      const pBody = g?.ragdoll?.bodies?.pelvis;
      const pPos = pBody ? pBody.translation() : { x: 0, z: 0 };
      const scale = 13; // world meters -> px

      ctx.save();
      ctx.translate(rCx, rCy);
      ctx.rotate(cs.yaw);

      // Room walls on radar (-3.8..3.8, -3.9..4.4)
      ctx.fillStyle = 'rgba(55, 68, 86, 0.65)';
      ctx.strokeStyle = 'rgba(180, 200, 220, 0.45)';
      ctx.lineWidth = 1.5;
      const wx1 = (-3.8 - pPos.x) * scale, wz1 = (-3.9 - pPos.z) * scale;
      ctx.fillRect(wx1, wz1, 7.6 * scale, 8.3 * scale);
      ctx.strokeRect(wx1, wz1, 7.6 * scale, 8.3 * scale);

      // Props & targets on radar
      for (const p of runtime.props) {
          const pt = p.body.translation();
          ctx.fillStyle = '#e5a93b';
          ctx.fillRect((pt.x - pPos.x) * scale - 2, (pt.z - pPos.z) * scale - 2, 4, 4);
      }
      for (const tg of cs.targets) {
          const tt = tg.body.translation();
          ctx.fillStyle = '#ff3b30';
          ctx.beginPath(); ctx.arc((tt.x - pPos.x) * scale, (tt.z - pPos.z) * scale, 4, 0, Math.PI * 2); ctx.fill();
      }
      for (const id in runtime.network.skeletons) {
          const tb = runtime.network.skeletons[id]?.bodies?.torso;
          if (!tb) continue;
          const rt = tb.translation();
          ctx.fillStyle = '#ff3b30';
          ctx.beginPath(); ctx.arc((rt.x - pPos.x) * scale, (rt.z - pPos.z) * scale, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Player view cone & arrow (always pointing up)
      ctx.fillStyle = 'rgba(130, 195, 255, 0.16)';
      ctx.beginPath(); ctx.moveTo(rCx, rCy); ctx.arc(rCx, rCy, 65, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(rCx, rCy - 7); ctx.lineTo(rCx + 5, rCy + 5); ctx.lineTo(rCx, rCy + 2); ctx.lineTo(rCx - 5, rCy + 5); ctx.closePath(); ctx.fill();
      ctx.restore();

      ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.textAlign = 'center';
      ctx.fillText('DE_PADDED_ROOM', rCx, ry + rSize + 14);

      // 4. Top-Center Match Scoreboard & Timer
      const leftSec = Math.max(0, Math.floor((cs.roundEnd - now) / 1000));
      const mm = Math.floor(leftSec / 60), ss = String(leftSec % 60).padStart(2, '0');
      const sx = W / 2;
      ctx.fillStyle = 'rgba(12, 14, 18, 0.74)';
      ctx.fillRect(sx - 74, 14, 148, 40);
      ctx.fillStyle = 'rgba(93, 121, 174, 0.85)'; // CT
      ctx.fillRect(sx - 74, 34, 48, 20);
      ctx.fillStyle = 'rgba(222, 155, 53, 0.85)'; // T
      ctx.fillRect(sx + 26, 34, 48, 20);
      ctx.font = `bold 18px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
      ctx.fillText(`${mm}:${ss}`, sx, 30);
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(String(cs.ctScore), sx - 50, 49);
      ctx.fillText(String(cs.tScore), sx + 50, 49);
      ctx.font = `bold 10px ${FONT}`; ctx.fillStyle = '#b4bcc8';
      ctx.fillText('ALIVE', sx, 48);

      // 5. Top-Right Killfeed
      let ky = 44;
      for (let i = cs.killfeed.length - 1; i >= 0; i--) {
          if (now - cs.killfeed[i].time > 5500) cs.killfeed.splice(i, 1);
      }
      cs.killfeed.forEach(kf => {
          ctx.font = `bold 13px ${FONT}`;
          const kw = ctx.measureText(kf.killer).width;
          const vw = ctx.measureText(kf.victim).width;
          const iconW = kf.headshot ? 64 : 44;
          const boxW = kw + vw + iconW + 26;
          const kx = W - 20 - boxW;
          ctx.fillStyle = 'rgba(12, 14, 18, 0.82)';
          ctx.fillRect(kx, ky, boxW, 24);
          if (kf.local) {
              ctx.strokeStyle = '#e14138'; ctx.lineWidth = 1.5;
              ctx.strokeRect(kx, ky, boxW, 24);
          }
          ctx.textAlign = 'left';
          ctx.fillStyle = '#5d9cec'; ctx.fillText(kf.killer, kx + 8, ky + 16);
          csgoDrawWeaponIcon(ctx, kf.weapon, kx + 14 + kw + 18, ky + 12, 0.68);
          if (kf.headshot) {
              ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 1.4;
              const hx = kx + 14 + kw + 46, hy = ky + 12;
              ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI * 2); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(hx - 7, hy); ctx.lineTo(hx + 7, hy); ctx.moveTo(hx, hy - 7); ctx.lineTo(hx, hy + 7); ctx.stroke();
          }
          ctx.fillStyle = '#de9b35'; ctx.fillText(kf.victim, kx + boxW - vw - 8, ky + 16);
          ky += 28;
      });

      // 6. Bottom-Left Money, Health & Armor
      const bx = 22, by = H - 72;
      const money = g?.coins?.balance ?? 16000;
      ctx.font = `bold 22px ${FONT}`; ctx.fillStyle = '#73e866'; ctx.textAlign = 'left';
      ctx.fillText('$ ' + money, bx + 4, by - 10);

      const lgL = ctx.createLinearGradient(bx, by, bx + 280, by);
      lgL.addColorStop(0, 'rgba(10, 12, 16, 0.72)'); lgL.addColorStop(1, 'rgba(10, 12, 16, 0.05)');
      ctx.fillStyle = lgL; ctx.fillRect(bx, by, 280, 48);

      // Cross icon + HP
      ctx.fillStyle = cs.hp <= 25 ? '#ff4444' : '#ffffff';
      ctx.fillRect(bx + 14, by + 19, 14, 4); ctx.fillRect(bx + 19, by + 14, 4, 14);
      ctx.font = `bold 34px ${FONT}`;
      ctx.fillText(String(cs.hp), bx + 36, by + 33);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(bx + 36, by + 38, 72, 4);
      ctx.fillStyle = cs.hp <= 25 ? '#ff4444' : '#ffffff'; ctx.fillRect(bx + 36, by + 38, 72 * (cs.hp / 100), 4);

      // Shield icon + Armor
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx + 132, by + 14); ctx.lineTo(bx + 144, by + 14); ctx.lineTo(bx + 144, by + 23);
      ctx.lineTo(bx + 138, by + 30); ctx.lineTo(bx + 132, by + 23); ctx.closePath(); ctx.stroke();
      ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#ffffff';
      ctx.fillText(String(cs.armor), bx + 152, by + 33);

      // 7. Bottom-Right Ammo & Weapon Slots
      const wDef = CSGO_WEAPONS[cs.weapon];
      const wInv = cs.inv[cs.weapon];
      const ax = W - 260, ay = H - 72;
      const lgR = ctx.createLinearGradient(ax, ay, W - 20, ay);
      lgR.addColorStop(0, 'rgba(10, 12, 16, 0.05)'); lgR.addColorStop(1, 'rgba(10, 12, 16, 0.72)');
      ctx.fillStyle = lgR; ctx.fillRect(ax, ay, 240, 48);

      ctx.textAlign = 'right';
      if (cs.weapon === 'knife') {
          ctx.font = `bold 28px ${FONT}`; ctx.fillStyle = '#ffffff';
          ctx.fillText('∞', W - 34, ay + 34);
      } else {
          ctx.font = `bold 34px ${FONT}`;
          ctx.fillStyle = wInv.mag <= 7 ? '#ff5555' : '#ffffff';
          ctx.fillText(String(wInv.mag), W - 76, ay + 34);
          ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillText('/ ' + wInv.reserve, W - 32, ay + 32);
      }
      ctx.font = `bold 12px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(wDef.name, W - 32, ay + 46);

      // Weapon Slots list above ammo
      const slots = [['ak47', '1'], ['awp', '2'], ['knife', '3']];
      slots.forEach(([id, key], idx) => {
          const sy = ay - 96 + idx * 30;
          const active = cs.weapon === id;
          ctx.fillStyle = active ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.28)';
          ctx.fillRect(W - 148, sy, 128, 25);
          if (active) { ctx.fillStyle = '#ffffff'; ctx.fillRect(W - 23, sy, 3, 25); }
          csgoDrawWeaponIcon(ctx, id, W - 78, sy + 12, 0.72);
          ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,0.5)';
          ctx.textAlign = 'right'; ctx.fillText(key, W - 30, sy + 17);
      });

      // Reload or PointerLock prompt
      ctx.textAlign = 'center';
      if (cs.reloadingUntil > now) {
          ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#f5cd30';
          ctx.fillText('RELOADING...', W / 2, H / 2 + 48);
      } else if (document.pointerLockElement !== g?.canvas && gui.style.display === 'none') {
          ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 155, H / 2 + 34, 310, 26);
          ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = '#ffffff';
          ctx.fillText('CLICK GAME TO LOCK MOUSE (ESC TO UNLOCK)', W / 2, H / 2 + 52);
      }
  }

  window.__SK_MODEL_RESTORE__ = () => {
      const g = resolveGame();
      window.__SK_VAL__('customModelEnabled', false, true);
      modelClearScene(g);
      window.__SK_VAL__('model_status', 'Model: Default Wumpus', true);
      window.__SK_LOG__({ r: 151, g: 182, b: 33 }, '[Model] Restored default Wumpus');
  };

  
  // ---- Multiplayer helpers ----
  function mpUpdateLobby() {
      const names = Object.values(runtime.network.remotePlayers).map(p => `💀 ${p.nick||(p.id?p.id.slice(0,6):'?')}`);
      const me = `⚠ YOU (${state.mpNickname})`;
      window.__SK_VAL__('net_lobby', [me, ...names].join(' | ') || '(empty)');
  }
  
  let _skWumpusFactory = null;
  function mpHandlePacket(d) {
      if (!d || !d.id) return;
      const g = resolveGame();
      if (!g || !g.scene || !g.THREE) return;
      
      let rp = runtime.network.remotePlayers[d.id];
      if (!rp) {
          rp = runtime.network.remotePlayers[d.id] = { loaded: false, id: d.id, nick: d.nick }; window.__SK_LOG__({r:151, g:182, b:33}, '[Network] ' + (d.nick || (d.id ? d.id.slice(0,8) : 'player')) + ' joined!');
          const skel = runtime.network.skeletons[d.id] = { bodies: {}, group: new g.THREE.Group(), wumpus: null };
          g.scene.add(skel.group);

          const sizes = { torso: {type:'sphere',r:0.6}, pelvis: {type:'sphere',r:0.5} };
          for (let seg in sizes) {
              let desc = g.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -100, 0);
              let body = g.world.createRigidBody(desc);
              let s = sizes[seg];
              let col = g.RAPIER.ColliderDesc.ball(s.r);
              col.setCollisionGroups(0x00020001); // enable collision
              g.world.createCollider(col, body);
              skel.bodies[seg] = body;
          }

          const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64;
          const lctx = canvas.getContext('2d');
          lctx.fillStyle = '#ffffff'; lctx.font = 'bold 28px Verdana';
          lctx.fillText('😎 ' + (d.nick || d.id.slice(0,8)), 4, 42);
          const texture = new g.THREE.CanvasTexture(canvas);
          const lblMat = new g.THREE.SpriteMaterial({ map: texture, transparent: true });
          skel.label = new g.THREE.Sprite(lblMat); skel.label.scale.set(1.5, 0.4, 1);
          skel.group.add(skel.label);

          const loadVis = async () => {
              if (!_skWumpusFactory) {
                  try {
                      const m = await import('https://winchxyz.github.io/wumpus-torture-simulator/src/wumpus.js');
                      _skWumpusFactory = m.createWumpus;
                  } catch(e) { console.error('wumpus load fail', e); return; }
              }
              skel.wumpus = _skWumpusFactory({ THREE: g.THREE });
              skel.wumpus.setPoseControl(false);
              skel.wumpus.setLife(false);
              
              for (let seg in skel.wumpus.segments) {
                  const sGrp = skel.wumpus.segments[seg];
                  sGrp.matrixAutoUpdate = false;
                  skel.group.add(sGrp);
              }
              rp.loaded = true;
          };
          loadVis();
          mpUpdateLobby();
      }
      
      rp.lastUpdate = performance.now();
      rp.nick = d.nick;
      
      const skel = runtime.network.skeletons[d.id];
      if (skel && d.segs) {
          let maxY = -999;
          for (let seg in d.segs) {
              const data = d.segs[seg];
              if (!data.t || !data.q) continue;
              if (skel.bodies[seg]) {
                  skel.bodies[seg].setNextKinematicTranslation(data.t);
                  skel.bodies[seg].setNextKinematicRotation(data.q);
              }
              if (skel.wumpus && skel.wumpus.segments[seg]) {
                  const sGrp = skel.wumpus.segments[seg];
                  sGrp.position.set(data.t.x, data.t.y, data.t.z);
                  sGrp.quaternion.set(data.q.x, data.q.y, data.q.z, data.q.w);
                  sGrp.updateMatrix();
                  sGrp.updateWorldMatrix(true, false);
              }
              if (data.t.y > maxY) maxY = data.t.y;
          }
          if (skel.label && d.segs.head) {
              skel.label.position.set(d.segs.head.t.x, maxY + 0.9, d.segs.head.t.z);
          }
      }
  }

  function mpSendSelf(g) {
      if (!runtime.network.connections.length && !runtime.network.conn) return;
      let pkt = { id: runtime.network.peer.id, nick: state.mpNickname, segs: {} };
      for (let seg in g.ragdoll.bodies) {
          const b = g.ragdoll.bodies[seg];
          if (!b || !b.isEnabled()) continue;
          const t = b.translation();
          const q = b.rotation();
          pkt.segs[seg] = { t: {x: t.x, y: t.y, z: t.z}, q: {x: q.x, y: q.y, z: q.z, w: q.w} };
      }
      runtime.network.connections.forEach(c => { try { c.send(pkt); } catch(e){} });
      if (runtime.network.conn) { try { runtime.network.conn.send(pkt); } catch(e){} }
  }
  
  window.__SK_SET_NICK__ = () => {
      const n = prompt('Enter nickname (max 16 chars):', state.mpNickname);
      if (n) { state.mpNickname = n.slice(0,16); window.__SK_VAL__('mp_nick_label', 'Nickname: ' + state.mpNickname); mpUpdateLobby(); }
  };
  
  window.__SK_HOST_GAME__ = () => {
      if (!window.Peer) return alert('PeerJS still loading, try again in 2s!');
      if (runtime.network.peer) { runtime.network.peer.destroy(); }
      runtime.network.peer = new Peer();
      runtime.network.connections = [];
      runtime.network.peer.on('open', id => {
          window.__SK_VAL__('net_status', '📡 Hosting! ID copied.');
          navigator.clipboard.writeText(id).catch(() => prompt('Copy your ID:', id));
          mpUpdateLobby();
      });
      runtime.network.peer.on('connection', c => {
          runtime.network.connections.push(c);
          c.on('open', () => { window.__SK_VAL__('net_status', `📡 Hosting | ${runtime.network.connections.length} connected`); window.__SK_LOG__({r:151, g:182, b:33}, `[Network] Client connected (${runtime.network.connections.length} total)`); });
          c.on('data', d => mpHandlePacket(d));
          c.on('close', () => {
              runtime.network.connections = runtime.network.connections.filter(x => x !== c);
              window.__SK_VAL__('net_status', `📡 Hosting | ${runtime.network.connections.length} connected`);
          });
      });
  };
  
  window.__SK_JOIN_GAME__ = async () => {
      if (!window.Peer) return alert('PeerJS still loading, try again in 2s!');
      const id = await navigator.clipboard.readText().catch(() => prompt('Paste Host ID:'));
      if (!id) return;
      if (runtime.network.peer) runtime.network.peer.destroy();
      runtime.network.peer = new Peer();
      runtime.network.peer.on('open', () => {
          window.__SK_VAL__('net_status', '🔗 Connecting...');
          runtime.network.conn = runtime.network.peer.connect(id.trim());
          runtime.network.conn.on('open', () => {
              window.__SK_VAL__('net_status', '✅ Connected!'); window.__SK_LOG__({r:151, g:182, b:33}, '[Network] Connected to host!');
              runtime.network.conn.on('data', d => mpHandlePacket(d));
              runtime.network.conn.on('close', () => { window.__SK_VAL__('net_status', '❌ Disconnected'); window.__SK_LOG__({r:200, g:50, b:50}, '[Network] Disconnected from host'); });
          });
          runtime.network.conn.on('error', e => window.__SK_VAL__('net_status', '❌ Error: ' + e.type));
      });
  };

  window.__SK_SET_TAB__ = (t) => {
      runtime.activeTab = t;
      document.querySelectorAll('.sk-tab-icon').forEach(e => e.classList.remove('active'));
      document.getElementById('ico-'+t).classList.add('active');
      document.querySelectorAll('.sk-tab-view').forEach(e => e.classList.remove('active'));
      document.getElementById('tab-'+t).classList.add('active');
  };

  window.__SK_BUILD_TABS__ = () => {
    let tabsHtml = '';
    let viewsHtml = '';
    
    for (let tab in UI) {
        tabsHtml += `<div id="ico-${tab}" class="sk-tab-icon ${runtime.activeTab===tab?'active':''}" onclick="window.__SK_SET_TAB__('${tab}')">${icons[tab] || icons.MISC}</div>`;
        
        let col1 = [], col2 = [];
        let i = 0;
        for (let group in UI[tab]) { (i++ % 2 === 0 ? col1 : col2).push(group); }
        
        const renderGroup = (g) => {
            let html = `<div class="sk-groupbox"><div class="sk-groupbox-legend">${g}</div><div style="display:flex;flex-direction:column;gap:5px;">`;
            UI[tab][g].forEach(el => {
                if (el.type === 'checkbox') {
                    const c = state[el.id];
                    html += `<label class="sk-control"><div class="sk-cb-wrap"><input type="checkbox" id="${el.id}" style="display:none;" onchange="window.__SK_VAL__('${el.id}', this.checked)" ${c?'checked':''}><div class="sk-cb-box ${c?'checked':''}" id="skb-${el.id}"></div><span class="sk-label ${c?'active':''}" id="skl-${el.id}">${el.label}</span></div></label>`;
                } else if (el.type === 'slider') {
                    const v = state[el.id]; const pct = ((v - el.min) / (el.max - el.min)) * 100;
                    html += `<div class="sk-slider-cont"><div class="sk-slider-top"><span class="sk-label">${el.label}</span><span class="sk-slider-val" id="skv-${el.id}">${v}${el.unit||''}</span></div><div class="sk-slider-track"><div class="sk-slider-fill" id="skf-${el.id}" style="width:${pct}%"></div><input type="range" class="sk-slider-input" id="${el.id}" data-unit="${el.unit||''}" min="${el.min}" max="${el.max}" value="${v}" oninput="window.__SK_VAL__('${el.id}', this.value)"></div></div>`;
                } else if (el.type === 'combobox') {
                    html += `<div class="sk-select-cont"><div class="sk-label" style="margin-bottom:2px;">${el.label}</div><select class="sk-select" id="${el.id}" onchange="window.__SK_VAL__('${el.id}', this.value)">${el.options.map(o => `<option value="${o}" ${o===state[el.id]?'selected':''}>${o}</option>`).join('')}</select></div>`;
                } else if (el.type === 'button') {
                    // Safe injection format using double quotes around the onclick value, assuming el.onclick only has single quotes
                    html += `<button class="sk-button" onclick="${el.onclick}">${el.label}</button>`;
                } else if (el.type === 'input') {
                    const sv = String(state[el.id] || '').replace(/"/g, '&quot;');
                    html += `<div class="sk-select-cont"><div class="sk-label" style="margin-bottom:2px;">${el.label}</div><input type="text" id="${el.id}" class="sk-input" placeholder="${el.placeholder||''}" value="${sv}" oninput="window.__SK_VAL__('${el.id}', this.value)"></div>`;
                } else if (el.type === 'textarea') {
                    html += `<textarea id="${el.id}" class="sk-textarea" oninput="window.__SK_VAL__('${el.id}', this.value)">${state[el.id]}</textarea>`;
                } else if (el.type === 'text') {
                    html += `<span id="${el.id}" style="color:#a5a8af;font-size:10px;margin-top:4px;">${el.label}</span>`;
                } else if (el.type === 'custom') {
                    html += el.render();
                }
            });
            return html + `</div></div>`;
        };
        
        viewsHtml += `<div id="tab-${tab}" class="sk-tab-view ${runtime.activeTab===tab?'active':''}">
            <div class="sk-col">${col1.map(renderGroup).join('')}</div>
            <div class="sk-col">${col2.map(renderGroup).join('')}</div>
        </div>`;
    }
    
    gui.innerHTML = `
      <div id="sk-rainbow"></div>
      <div id="sk-drag"><span>gamesense</span><span id="sk-close" onclick="document.getElementById('sk-gui').style.display='none'">×</span></div>
      <div id="sk-body">
        <div id="sk-tabs">${tabsHtml}</div>
        <div id="sk-content">${viewsHtml}</div>
      </div>
    `;
    
    const dragHeader = gui.querySelector('#sk-drag');
    let isDragging = false, dragX = 0, dragY = 0;
    dragHeader.onmousedown = (e) => { isDragging = true; dragX = e.clientX - gui.offsetLeft; dragY = e.clientY - gui.offsetTop; };
    window.addEventListener('mousemove', (e) => { if (!isDragging) return; gui.style.left = Math.max(0, e.clientX - dragX) + 'px'; gui.style.top = Math.max(0, e.clientY - dragY) + 'px'; });
    window.addEventListener('mouseup', () => (isDragging = false));
  };

  window.__SK_BUILD_TABS__();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Insert') {
      const opening = gui.style.display === 'none';
      gui.style.display = opening ? 'flex' : 'none';
      if (opening && document.pointerLockElement) { try { document.exitPointerLock(); } catch(_) {} }
      return;
    }
    if (!state.csgoMode || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === '1') csgoSwitchWeapon('ak47');
    else if (k === '2') csgoSwitchWeapon('awp');
    else if (k === '3') csgoSwitchWeapon('knife');
    else if (k === 'q') csgoSwitchWeapon(runtime.csgo.lastWeapon);
    else if (k === 'r') csgoReload();
    else if (k === 'f') runtime.csgo.inspectUntil = performance.now() + 1800;
  });

  // -------------------------------------------------------------------------
  // 6. CHEAT PIPELINE
  // -------------------------------------------------------------------------
  function triggerHit(point, dmg, seg) {
    runtime.hitlogs.push({ x: point.x, y: point.y, dmg: Math.round(dmg), life: 40, alpha: 1.0 });
    resolveGame()?.audio?.play('thud', { gain: 1.1 });
  }

  function frameLoop(timestamp) {
    const animId = requestAnimationFrame(frameLoop);
    runtime.frameCount++;
    if (timestamp - runtime.lastFpsUpdate >= 1000) { runtime.fps = runtime.frameCount; runtime.frameCount = 0; runtime.lastFpsUpdate = timestamp; }

    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    runtime.renderQueue = [];
    const g = resolveGame();

    if (runtime.eventCallbacks['paint']) { runtime.eventCallbacks['paint'].forEach(cb => { try { cb(); } catch(e) {} }); }

    // Render event logs (top-left)
    if (runtime.eventLogs && runtime.eventLogs.length > 0) {
      const now = performance.now();
      let ly = 16;
      for (let i = runtime.eventLogs.length - 1; i >= 0; i--) {
        const item = runtime.eventLogs[i];
        const age = now - item.time;
        if (age > 6000) {
          runtime.eventLogs.splice(i, 1);
          continue;
        }
        let alpha = 1.0;
        if (age > 5000) alpha = Math.max(0, 1.0 - (age - 5000) / 1000);
        ctx.font = '11px Tahoma, Verdana, sans-serif';
        const c = item.color || { r: 151, g: 182, b: 33 };
        ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
        ctx.fillText(item.text, 14, ly);
        ly += 16;
      }
    }

    if (state.watermark) {
      const text = `gamesense | wumpus torture | ${runtime.fps} fps`;
      ctx.font = '11px Tahoma, Verdana, sans-serif'; const tw = ctx.measureText(text).width;
      const wx = window.innerWidth - tw - 24, wy = 12;
      ctx.fillStyle = '#0b0c0f'; ctx.fillRect(wx - 2, wy, tw + 18, 20);
      ctx.strokeStyle = '#2d323f'; ctx.lineWidth = 1; ctx.strokeRect(wx - 2, wy, tw + 18, 20);
      const grad = ctx.createLinearGradient(wx - 2, wy, wx + tw + 16, wy);
      grad.addColorStop(0, '#e8505b'); grad.addColorStop(0.5, '#50e88b'); grad.addColorStop(1, '#50b0e8');
      ctx.fillStyle = grad; ctx.fillRect(wx - 2, wy, tw + 18, 2);
      ctx.fillStyle = '#e0e2e6'; ctx.fillText(text, wx + 6, wy + 14);
    }

    if (state.crosshair && !(state.csgoMode && state.csgoHud)) {
        ctx.fillStyle = '#a4cb38';
        ctx.fillRect(window.innerWidth / 2 - 1, window.innerHeight / 2 - 4, 2, 8);
        ctx.fillRect(window.innerWidth / 2 - 4, window.innerHeight / 2 - 1, 8, 2);
    }

    if (state.fovCircle) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(window.innerWidth / 2, window.innerHeight / 2, 100, 0, Math.PI * 2); ctx.stroke();
    }

    if (!g || !g.ragdoll || !g.camera) { drawRenderQueue(); return; }
    try { csgoUpdateStep(g, timestamp || performance.now()); } catch(e) {}
    
    if (g.events && !window.__ORIG_EMIT__) {
       window.__ORIG_EMIT__ = g.events.emit;
       g.events.emit = function(eventName, payload) {
          if (state.walkGodMode && (state.walkEnabled || state.noclipEnabled) && (keys.w || keys.a || keys.s || keys.d || keys.space)) {
              if (eventName === 'damage' || eventName === 'sever') return;
          }
          return window.__ORIG_EMIT__.call(g.events, eventName, payload);
       };
    }

    const r = g.ragdoll; const bodies = r.bodies; const cam = g.camera;

    if (state.aimbotEnabled && timestamp - runtime.lastShot > state.fireInterval) {
      let target = state.targetHitbox.toLowerCase();
      if (target === 'arms') target = Math.random() > 0.5 ? 'armL' : 'armR';
      if (target === 'legs') target = Math.random() > 0.5 ? 'legL' : 'legR';
      if (target === 'random') { const segs = ['head', 'torso', 'pelvis', 'armL', 'armR', 'legL', 'legR']; target = segs[Math.floor(Math.random() * segs.length)]; }

      const body = bodies[target];
      if (body && body.isEnabled()) {
        const pos = body.translation(); const dmgForce = (state.impactForce / 35);
        g.events.emit('damage', { seg: target, point: pos, normal: { x: 0, y: 1, z: 0 }, force: dmgForce, kind: 'blast', source: 'ragebot' });
        body.applyImpulse({ x: (Math.random() - 0.5) * 12 * dmgForce, y: Math.random() * 15 * dmgForce, z: (Math.random() - 0.5) * 12 * dmgForce }, true);
        const screenPos = projectWorldToScreen(pos, cam, g);
        if (screenPos && state.hitmarkers) triggerHit(screenPos, state.impactForce, target);
        if (state.autoSever && Math.random() < 0.05) {
          const severs = ['neck', 'waist', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR'];
          g.events.emit('sever', { joint: severs[Math.floor(Math.random() * severs.length)] });
        }
        runtime.lastShot = timestamp;
      }
    }
    
    // Kill Aura
    if (state.killAura) {
        for (let i = 0; i < 3; i++) {
            const tgt = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'][Math.floor(Math.random()*6)];
            if (bodies[tgt] && bodies[tgt].isEnabled()) {
                g.events.emit('damage', { seg: tgt, point: bodies[tgt].translation(), normal: {x:0,y:1,z:0}, force: 0.5, kind: 'blast' });
            }
        }
    }
    
    // Auto Heal
    if (state.autoHeal && r.limp && Math.random() < 0.1) {
        g.reset();
    }

    if (state.antiAimEnabled) {
      const i = state.aaIntensity;
      switch (state.aaMode) {
        case 'Spinbot': if (bodies.torso?.isEnabled()) bodies.torso.setAngvel({ x: 0, y: i * 0.5, z: 0 }, true); break;
        case 'Helicopter': for (const s of ['armL', 'armR', 'legL', 'legR']) { if(bodies[s]?.isEnabled()) bodies[s].setAngvel({ x: 0, y: i * 0.8, z: 0 }, true); } if (bodies.torso?.isEnabled()) bodies.torso.setAngvel({ x: 0, y: i * 0.2, z: 0 }, true); break;
        case 'Earthquake': for (const s of ['head', 'torso', 'pelvis']) { if(bodies[s]?.isEnabled()) bodies[s].applyImpulse({x: (Math.random()-0.5)*i, y: (Math.random()-0.5)*i, z: (Math.random()-0.5)*i}, true); } break;
        case 'Spasm': for (const b of Object.values(bodies)) { if(b?.isEnabled()) b.setAngvel({x: (Math.random()-0.5)*i, y: (Math.random()-0.5)*i, z: (Math.random()-0.5)*i}, true); } break;
        case 'Ascend': if (bodies.torso?.isEnabled()) bodies.torso.applyImpulse({ x: 0, y: i * 0.15, z: 0 }, true); break;
      }
    }

    if (((state.walkEnabled && !state.csgoMode) || state.noclipEnabled) && bodies.torso && bodies.pelvis && bodies.torso.isEnabled()) {
      const camFwd = new g.THREE.Vector3(); cam.getWorldDirection(camFwd);
      if (!state.noclipEnabled) camFwd.y = 0; // standard walk stays on ground
      camFwd.normalize();
      const camRight = new g.THREE.Vector3().crossVectors(camFwd, new g.THREE.Vector3(0, 1, 0)).normalize();
      
      const move = new g.THREE.Vector3(0, 0, 0);
      if (keys.w) move.add(camFwd); if (keys.s) move.sub(camFwd); if (keys.a) move.sub(camRight); if (keys.d) move.add(camRight);

      if (state.noclipEnabled) {
          bodies.torso.setGravityScale(0, true);
          bodies.pelvis.setGravityScale(0, true);
          // Zero out existing velocity to fly smooth
          bodies.pelvis.setLinvel({x:0, y:0, z:0}, true);
          bodies.torso.setLinvel({x:0, y:0, z:0}, true);
          
          if (move.lengthSq() > 0) {
              move.normalize().multiplyScalar(state.walkSpeed * 0.2);
              const cur = bodies.pelvis.translation();
              bodies.pelvis.setTranslation({x: cur.x + move.x, y: cur.y + move.y, z: cur.z + move.z}, true);
              bodies.torso.setTranslation({x: cur.x + move.x, y: cur.y + move.y, z: cur.z + move.z}, true);
          }
      } else {
          // Restore gravity if toggled off
          bodies.torso.setGravityScale(1, true); bodies.pelvis.setGravityScale(1, true);
          if (move.lengthSq() > 0) {
            move.normalize().multiplyScalar(state.walkSpeed * 0.05);
            if (r.limp) r.limp = false; r.standing = true;
            bodies.pelvis.setLinvel({ x: move.x * 2, y: bodies.pelvis.linvel().y, z: move.z * 2 }, true);
            bodies.torso.setLinvel({ x: move.x * 2, y: bodies.torso.linvel().y, z: move.z * 2 }, true);
          }
          if (keys.space) {
             if (r.standing) {
                 bodies.pelvis.setLinvel({ x: bodies.pelvis.linvel().x, y: (state.jumpForce * 0.2), z: bodies.pelvis.linvel().z }, true);
                 bodies.torso.setLinvel({ x: bodies.torso.linvel().x, y: (state.jumpForce * 0.2), z: bodies.torso.linvel().z }, true);
             }
             keys.space = false;
          }
      }
    }

    if (state.infiniteCoins && g.coins) g.coins.add(10);
    if (state.unlockAll && g.unlocked && g.tools) { if (g.unlocked.size < g.tools.length) g.unlockAll(); }
    if (g.world) g.world.gravity = state.zeroGravity ? { x: 0, y: 0, z: 0 } : { x: 0, y: -9.81, z: 0 };
    if (state.freezeWumpus) { for (const b of Object.values(bodies)) { if (b?.isEnabled()) { b.setLinvel({x:0, y:0, z:0}, true); b.setAngvel({x:0, y:0, z:0}, true); } } }
    
    // Sandbox Props Sync
    runtime.props.forEach(p => {
        let t = p.body.translation(); let q = p.body.rotation();
        p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
    });
    
    // Zombie Mode
    if (state.zombieMode && g.ragdoll && g.ragdoll.bodies.torso) {
        const t = performance.now() / 200;
        const force = 0.5;
        if (Math.sin(t) > 0 && g.ragdoll.bodies.armL) { g.ragdoll.bodies.armL.applyImpulse({x:0, y:force, z:-force}, true); g.ragdoll.bodies.armL.wakeUp(); }
        else if (g.ragdoll.bodies.armR) { g.ragdoll.bodies.armR.applyImpulse({x:0, y:force, z:-force}, true); g.ragdoll.bodies.armR.wakeUp(); }
        g.ragdoll.bodies.torso.wakeUp();
    }
    
    // Gravity Gun (Physgun)
    if (runtime.physgunState.body && state.physgun) {
        const _T = g.THREE || window.THREE;
        const raycaster = new _T.Raycaster();
        const mouse = new _T.Vector2((window.__SK_MOUSE_X / window.innerWidth)*2-1, -(window.__SK_MOUSE_Y/window.innerHeight)*2+1);
        raycaster.setFromCamera(mouse, g.camera);
        const target = raycaster.ray.origin.clone().add(raycaster.ray.direction.multiplyScalar(runtime.physgunState.dist));
        const pos = runtime.physgunState.body.translation();
        const vel = runtime.physgunState.body.linvel();
        const kP = 5.0; const kD = 0.5;
        runtime.physgunState.body.applyImpulse({ x: (target.x-pos.x)*kP - vel.x*kD, y: (target.y-pos.y)*kP - vel.y*kD, z: (target.z-pos.z)*kP - vel.z*kD }, true);
        runtime.physgunState.body.wakeUp();
    }
    
    // Network Sync
    if (runtime.network.peer && runtime.frameCount % 3 === 0 && g.ragdoll) {
        mpSendSelf(g);
    }
    // Cleanup stale remote players (no packet for 5s)
    for (let id in runtime.network.remotePlayers) {
        if (performance.now() - runtime.network.remotePlayers[id].lastUpdate > 5000) {
            if (runtime.network.skeletons[id]) {
                g.scene.remove(runtime.network.skeletons[id].group);
                delete runtime.network.skeletons[id];
            }
            const pNick = (runtime.network.remotePlayers[id] && runtime.network.remotePlayers[id].nick) || (id ? id.slice(0,8) : 'player');
            delete runtime.network.remotePlayers[id];
            window.__SK_LOG__({r:200, g:50, b:50}, '[Network] ' + pNick + ' left.');
            mpUpdateLobby();
        }
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, hasVisibleBones = false;
    for (const s of r.SEGMENTS) {
      const b = bodies[s]; if (!b || !b.isEnabled()) continue;
      const sPos = projectWorldToScreen(b.translation(), cam, g); if (!sPos) continue;
      hasVisibleBones = true;
      minX = Math.min(minX, sPos.x); minY = Math.min(minY, sPos.y); maxX = Math.max(maxX, sPos.x); maxY = Math.max(maxY, sPos.y);
    }

    if (hasVisibleBones && state.espEnabled && !state.csgoMode) {
      const pad = 12, bx = minX - pad, by = minY - pad, bw = (maxX - minX) + pad * 2, bh = (maxY - minY) + pad * 2;
      if (state.boxEsp) { ctx.strokeStyle = '#000000'; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh); ctx.strokeStyle = '#97b621'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh); }
      if (state.skeletonEsp) {
        const joints = [['head','torso','neck'], ['torso','pelvis','waist'], ['torso','armL','shoulderL'], ['armL','foreL','elbowL'], ['torso','armR','shoulderR'], ['armR','foreR','elbowR'], ['pelvis','legL','hipL'], ['pelvis','legR','hipR']];
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
        for (const [p1, p2, j] of joints) {
          if (!r.isSevered(j) && bodies[p1]?.isEnabled() && bodies[p2]?.isEnabled()) {
            const pt1 = projectWorldToScreen(bodies[p1].translation(), cam, g); const pt2 = projectWorldToScreen(bodies[p2].translation(), cam, g);
            if (pt1 && pt2) { ctx.beginPath(); ctx.moveTo(pt1.x, pt1.y); ctx.lineTo(pt2.x, pt2.y); ctx.stroke(); }
          }
        }
      }
      if (state.nameEsp) { const eName = (state.customModelEnabled && runtime.customModel.rootGroup) ? runtime.customModel.name : 'Wumpus'; ctx.font = '10px Tahoma, sans-serif'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(eName, (minX + maxX) / 2, minY - 16); }
      if (state.healthEsp) {
          ctx.fillStyle = '#000'; ctx.fillRect(bx - 6, by - 1, 4, bh + 2);
          ctx.fillStyle = '#97b621'; ctx.fillRect(bx - 5, by, 2, bh);
      }
      if (state.flagsEsp) {
        ctx.font = '9px Tahoma, sans-serif'; ctx.textAlign = 'left'; let fy = minY + 4;
        const addFlag = (text, color) => { ctx.fillStyle = color; ctx.fillText(text, maxX + 16, fy); fy += 11; };
        if (r.standing) addFlag('STANDING', '#97b621'); if (r.limp) addFlag('LIMP', '#e8505b');
        let severedCount = 0; for (const j of ['neck', 'waist', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR']) { if (r.isSevered(j)) severedCount++; }
        if (severedCount > 0) addFlag(`SEVERED: ${severedCount}`, '#50b0e8');
      }
    }

    if (state.indicators) {
      const ix = 24, iy = window.innerHeight - 80; ctx.font = 'bold 24px Tahoma, sans-serif'; ctx.textAlign = 'left'; let offset = 0;
      if (state.aimbotEnabled) { ctx.fillStyle = '#97b621'; ctx.fillText('RAGE', ix, iy + offset); offset += 26; }
      if (state.antiAimEnabled) { ctx.fillStyle = '#e8505b'; ctx.fillText('MANIPULATION', ix, iy + offset); offset += 26; }
      if (state.walkEnabled || state.noclipEnabled) { ctx.fillStyle = '#50b0e8'; ctx.fillText('MOVEMENT', ix, iy + offset); }
    }

    for (let i = runtime.hitlogs.length - 1; i >= 0; i--) {
      const hm = runtime.hitlogs[i]; hm.life--; hm.alpha = hm.life / 40; hm.y -= 0.5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${hm.alpha})`; ctx.lineWidth = 1.2; const s = 5;
      ctx.beginPath(); ctx.moveTo(hm.x - s, hm.y - s); ctx.lineTo(hm.x + s, hm.y + s); ctx.moveTo(hm.x + s, hm.y - s); ctx.lineTo(hm.x - s, hm.y + s); ctx.stroke();
      ctx.font = 'bold 11px Tahoma, sans-serif'; ctx.fillStyle = `rgba(151, 182, 33, ${hm.alpha})`; ctx.textAlign = 'left'; ctx.fillText(`-${hm.dmg}`, hm.x + 8, hm.y - 2);
      if (hm.life <= 0) runtime.hitlogs.splice(i, 1);
    }
    
    // Handle 3rd Person & FOV safely via render hook
    if (g.renderer && !window.__SK_ORIG_RENDER__) {
        window.__SK_ORIG_RENDER__ = g.renderer.render;
        g.renderer.render = function(scene, camera) {
            if (state.csgoMode && g.ragdoll && g.ragdoll.bodies.torso) {
                const cs = runtime.csgo;
                const headB = g.ragdoll.bodies.head;
                const torsoB = g.ragdoll.bodies.torso;
                const crouching = keys.control || keys.c;
                const basePos = (headB && headB.isEnabled()) ? headB.translation() : torsoB.translation();
                const yOff = (headB && headB.isEnabled()) ? (crouching ? -0.02 : 0.28) : (crouching ? 0.35 : 0.68);
                const fwdX = -Math.sin(cs.yaw), fwdZ = -Math.cos(cs.yaw);
                const cm = runtime.customModel;
                const extraFwd = (state.customModelEnabled && cm.rootGroup && cm.kind !== 'segmented') ? 0.18 : 0.04;
                camera.position.set(basePos.x + fwdX * extraFwd, basePos.y + yOff, basePos.z + fwdZ * extraFwd);
                camera.rotation.set(cs.pitch + cs.kickRot * 0.28, cs.yaw, 0, 'YXZ');
                const targetFov = (cs.weapon === 'awp' && cs.scope === 1) ? 30.5 : (cs.weapon === 'awp' && cs.scope === 2) ? 7.5 : (state.camFov !== 34 ? Number(state.camFov) : 74);
                if (camera.fov !== targetFov) { camera.fov = targetFov; camera.updateProjectionMatrix(); }
                camera.updateMatrixWorld(true);
            } else {
                if (state.thirdPerson && g.ragdoll && g.ragdoll.bodies.torso) {
                    const torsoPos = g.ragdoll.bodies.torso.translation();
                    const r = runtime.camAngles.radius;
                    const cx = torsoPos.x + r * Math.sin(runtime.camAngles.phi) * Math.sin(runtime.camAngles.theta);
                    const cy = torsoPos.y + r * Math.cos(runtime.camAngles.phi);
                    const cz = torsoPos.z + r * Math.sin(runtime.camAngles.phi) * Math.cos(runtime.camAngles.theta);
                    camera.position.set(cx, cy, cz);
                    camera.lookAt(torsoPos.x, torsoPos.y, torsoPos.z);
                    camera.updateMatrixWorld(true);
                }
                if (state.camFov !== 34) {
                    if (camera.fov !== state.camFov) { camera.fov = state.camFov; camera.updateProjectionMatrix(); }
                } else {
                    if (camera.fov !== 34) { camera.fov = 34; camera.updateProjectionMatrix(); }
                }
            }
            try { modelUpdateFrame(g); } catch(e) {}
            window.__SK_ORIG_RENDER__.call(this, scene, camera);
            try { csgoRenderViewmodel(this, camera); } catch(e) {}
        };
    }
    
    try { csgoDrawHud(g); } catch(e) {}
    drawRenderQueue();
  }

  function drawRenderQueue() {
    runtime.renderQueue.forEach(cmd => {
        if (cmd.type === 'grad') {
            const grad = cmd.vertical ? ctx.createLinearGradient(cmd.x, cmd.y, cmd.x, cmd.y+cmd.h) : ctx.createLinearGradient(cmd.x, cmd.y, cmd.x+cmd.w, cmd.y);
            grad.addColorStop(0, `rgba(${cmd.r1},${cmd.g1},${cmd.b1},${cmd.a1/255})`);
            grad.addColorStop(1, `rgba(${cmd.r2},${cmd.g2},${cmd.b2},${cmd.a2/255})`);
            ctx.fillStyle = grad; ctx.fillRect(cmd.x, cmd.y, cmd.w, cmd.h);
            return;
        }
        ctx.fillStyle = `rgba(${cmd.r},${cmd.g},${cmd.b},${cmd.a/255})`; ctx.strokeStyle = `rgba(${cmd.r},${cmd.g},${cmd.b},${cmd.a/255})`;
        if (cmd.type === 'text') { ctx.font = '11px Tahoma, sans-serif'; ctx.fillText(cmd.txt, cmd.x, cmd.y); }
        else if (cmd.type === 'line') { ctx.lineWidth = cmd.w || 1; ctx.beginPath(); ctx.moveTo(cmd.x1, cmd.y1); ctx.lineTo(cmd.x2, cmd.y2); ctx.stroke(); }
        else if (cmd.type === 'rect') { ctx.lineWidth = 1; ctx.strokeRect(cmd.x, cmd.y, cmd.w, cmd.h); }
        else if (cmd.type === 'rectf') { ctx.fillRect(cmd.x, cmd.y, cmd.w, cmd.h); }
        else if (cmd.type === 'circle') { ctx.beginPath(); ctx.arc(cmd.x, cmd.y, cmd.rad, 0, Math.PI * 2); ctx.stroke(); }
    });
  }

  const loopHandle = requestAnimationFrame(frameLoop);
  
  window.__SK_MOUSE_BTNS = {};
  window.addEventListener('mousemove', (e) => {
      window.__SK_MOUSE_X = e.clientX;
      window.__SK_MOUSE_Y = e.clientY;
      const g = resolveGame();
      if (state.csgoMode && (document.pointerLockElement === g?.canvas || window.__SK_MOUSE_BTNS[2])) {
          const cs = runtime.csgo;
          const zoomMul = cs.scope === 1 ? 0.42 : cs.scope === 2 ? 0.14 : 1.0;
          const sens = (Number(state.csgoSens) || 10) * 0.00024 * zoomMul;
          cs.yaw -= e.movementX * sens;
          cs.pitch = Math.max(-1.5, Math.min(1.5, cs.pitch - e.movementY * sens));
          cs.swayX = Math.max(-0.035, Math.min(0.035, cs.swayX - e.movementX * 0.00025));
          cs.swayY = Math.max(-0.035, Math.min(0.035, cs.swayY + e.movementY * 0.00025));
          return;
      }
      if (runtime.isDraggingCam) {
          runtime.camAngles.theta -= e.movementX * 0.01;
          runtime.camAngles.phi -= e.movementY * 0.01;
          runtime.camAngles.phi = Math.max(0.1, Math.min(Math.PI - 0.1, runtime.camAngles.phi));
      }
  });
  window.addEventListener('mousedown', (e) => { 
      window.__SK_MOUSE_BTNS[e.button] = true; 
      if (state.thirdPerson && e.button === 2) runtime.isDraggingCam = true;
      if (state.physgun && e.button === 1) { // Middle click
          const g = resolveGame();
          if (g && g.world) {
              const _T = g.THREE || window.THREE;
              const raycaster = new _T.Raycaster();
              const mouse = new _T.Vector2((e.clientX / window.innerWidth)*2-1, -(e.clientY/window.innerHeight)*2+1);
              raycaster.setFromCamera(mouse, g.camera);
              const hit = g.world.castRay(new g.RAPIER.Ray(raycaster.ray.origin, raycaster.ray.direction), 100, true);
              if (hit) {
                  const collider = g.world.getCollider(hit.collider);
                  if (collider && collider.parent()) {
                      runtime.physgunState.body = collider.parent();
                      runtime.physgunState.dist = hit.toi;
                  }
              }
          }
      }
  });
  window.addEventListener('mouseup', (e) => { 
      window.__SK_MOUSE_BTNS[e.button] = false; 
      if (e.button === 2) runtime.isDraggingCam = false;
      if (e.button === 1) runtime.physgunState.body = null;
  });
  const csgoCaptureDown = (e) => {
      if (!state.csgoMode) return;
      const g = resolveGame();
      if (!g || e.target !== g.canvas) return;
      if (gui.style.display !== 'none') return;
      e.stopImmediatePropagation();
      if (document.pointerLockElement !== g.canvas) {
          try { g.canvas.requestPointerLock(); } catch(_) {}
          return;
      }
      if (e.type === 'pointerdown') {
          if (e.button === 0) { runtime.csgo.mouseDownL = true; csgoFire(g, false); }
          else if (e.button === 2) { csgoFire(g, true); }
      }
  };
  const csgoCaptureUp = (e) => {
      if (!state.csgoMode) return;
      if (e.button === 0) runtime.csgo.mouseDownL = false;
  };
  window.addEventListener('pointerdown', csgoCaptureDown, true);
  window.addEventListener('mousedown', csgoCaptureDown, true);
  window.addEventListener('pointerup', csgoCaptureUp, true);
  window.addEventListener('mouseup', csgoCaptureUp, true);
  window.addEventListener('contextmenu', (e) => {
      if (state.thirdPerson || state.csgoMode) e.preventDefault();
  });
  window.addEventListener('wheel', (e) => {
      if (state.csgoMode && document.pointerLockElement === resolveGame()?.canvas) {
          const order = ['ak47', 'awp', 'knife'];
          const idx = order.indexOf(runtime.csgo.weapon);
          csgoSwitchWeapon(order[(idx + (e.deltaY > 0 ? 1 : 2)) % 3]);
          return;
      }
      if (state.thirdPerson) {
          runtime.camAngles.radius += e.deltaY * 0.01;
          runtime.camAngles.radius = Math.max(2, Math.min(100, runtime.camAngles.radius));
      }
  });

  // -------------------------------------------------------------------------
  // 7. CLEANUP
  // -------------------------------------------------------------------------
  window.__SK_CLEANUP__ = () => {
    cancelAnimationFrame(loopHandle);
    if (overlayCanvas && overlayCanvas.parentNode) overlayCanvas.remove();
    if (gui && gui.parentNode) gui.remove();
    if (style && style.parentNode) style.remove();
    const splash = document.getElementById('sk-splash'); if (splash) splash.remove();
    window.removeEventListener('resize', resizeCanvas);
    if (window.__ORIG_EMIT__) { const g = resolveGame(); if(g?.events) g.events.emit = window.__ORIG_EMIT__; delete window.__ORIG_EMIT__; }
    if (window.__ORIG_WUMPUS_UPDATE__) { const g = resolveGame(); if(g?.wumpus) g.wumpus.update = window.__ORIG_WUMPUS_UPDATE__; delete window.__ORIG_WUMPUS_UPDATE__; }
    if (window.__SK_ORIG_RENDER__) { const g = resolveGame(); if(g?.renderer) g.renderer.render = window.__SK_ORIG_RENDER__; delete window.__SK_ORIG_RENDER__; }
    if (runtime.network.peer) runtime.network.peer.destroy();
    if (window.__SK_OTA_INTERVAL__) { clearInterval(window.__SK_OTA_INTERVAL__); delete window.__SK_OTA_INTERVAL__; }
    
    // Restore Wumpus, clear custom model & CS:GO resources
    const g = resolveGame();
    try { state.csgoMode = false; state.customModelEnabled = false; modelClearScene(g); } catch(_) {}
    try {
        if (document.pointerLockElement) document.exitPointerLock();
        window.removeEventListener('pointerdown', csgoCaptureDown, true);
        window.removeEventListener('mousedown', csgoCaptureDown, true);
        window.removeEventListener('pointerup', csgoCaptureUp, true);
        window.removeEventListener('mouseup', csgoCaptureUp, true);
        runtime.csgo.targets.forEach(tg => { try { g?.scene?.remove(tg.mesh); g?.world?.removeRigidBody(tg.body); } catch(_){} });
        runtime.csgo.tracers.forEach(tr => { try { g?.scene?.remove(tr.line); tr.geo.dispose(); tr.mat.dispose(); } catch(_){} });
        if (runtime.csgo.vmScene) modelDisposeObject(runtime.csgo.vmScene);
    } catch(_) {}
    if (g && g.scene) {
        for (let id in runtime.network.skeletons) {
            const sk = runtime.network.skeletons[id];
            if (sk && sk.group && sk.group.parent) {
                sk.group.parent.remove(sk.group);
            }
        }
    }
    console.log('%c[skeet OTA]%c old instance wiped.', 'color:#a4cb38;font-weight:bold;', 'color:#fff;');
  };
  window.__GAMESENSE_SKEET__ = { destroy: window.__SK_CLEANUP__ };
  console.log('%c[gamesense]%c UI loaded.', 'color:#a4cb38;font-weight:bold;', 'color:#fff;');
})();

// [INDEXED_KEY]: VOXEL_CONTROLLER
// Mapping WASD / Arrow / Touch controls to Voxel character rig & Doom camera

window.VoxelController = {
    state: { x: 0, y: 2, z: 18, yaw: -Math.PI * 0.5, pitch: 0, bobPhase: 0, speed: 0 },
    keys: {},

    handleMovement(input) {
        if (!input) return;
        if (input.dx) this.state.x += input.dx;
        if (input.dz) this.state.z += input.dz;
        if (input.dyaw) this.state.yaw += input.dyaw;
        const ground = window.TerrainEngine ? window.TerrainEngine.getGroundY(this.state.x, this.state.z) : 0;
        this.state.y = ground + 2.2;
        if (window.RendererEngine && typeof window.RendererEngine.updatePlayerPosition === 'function') {
            window.RendererEngine.updatePlayerPosition(this.state.x, this.state.y, this.state.z);
        }
    },

    bindInputs() {
        if (typeof window === 'undefined') return;
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.code === 'KeyF' && window.RendererEngine) window.RendererEngine.toggleVisor();
            if (e.code === 'Tab' || e.code === 'KeyH') {
                e.preventDefault();
                document.getElementById('guideModal')?.classList.toggle('hidden');
            }
        });
        window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
        document.querySelectorAll('[data-key]').forEach(btn => {
            const code = btn.getAttribute('data-key');
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); this.keys[code] = true; }, { passive: false });
            btn.addEventListener('touchend', () => { this.keys[code] = false; });
        });
    },

    step(dt) {
        const turn = (this.keys['ArrowRight'] || this.keys['KeyE'] ? 1 : 0) - (this.keys['ArrowLeft'] || this.keys['KeyQ'] ? 1 : 0);
        this.state.yaw += turn * 2.1 * dt;

        const fwd = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
        const strafe = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
        const sprint = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) ? 1.7 : 1.0;
        const spd = 11.5 * sprint;

        let vx = Math.cos(this.state.yaw) * fwd - Math.sin(this.state.yaw) * strafe;
        let vz = Math.sin(this.state.yaw) * fwd + Math.cos(this.state.yaw) * strafe;
        const mag = Math.hypot(vx, vz);
        if (mag > 0.01) {
            vx = (vx / mag) * spd * dt;
            vz = (vz / mag) * spd * dt;
            const nx = this.state.x + vx;
            const nz = this.state.z + vz;
            const hit = window.BuildingEngine && window.BuildingEngine.isSolidAt(nx, nz);
            if (!hit) {
                this.state.x = nx;
                this.state.z = nz;
            }
            this.state.speed = spd;
            this.state.bobPhase += dt * 11 * sprint;
        } else {
            this.state.speed = 0;
        }

        const gy = window.TerrainEngine ? window.TerrainEngine.getGroundY(this.state.x, this.state.z) : 0;
        this.state.y = gy + 2.4;
        if (window.RendererEngine && typeof window.RendererEngine.updatePlayerPosition === 'function') {
            window.RendererEngine.updatePlayerPosition(this.state.x, this.state.y, this.state.z);
        }
    }
};

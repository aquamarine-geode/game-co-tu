/**
 * GAME SYNC - DATA PERSISTENCE & CROSS-FILE NAVIGATION
 * Hỗ trợ lưu trữ và đồng bộ hóa tiến trình người chơi giữa Sảnh (lobby.html / chap1.html) 
 * và các Minigame (minigame1.html, minigame2.html, minigame3.html, minigame4.html)
 */
(function (window) {
    'use strict';

    const STORAGE_KEY = 'cotrangbichan_gameKtu_save_v1';
    const DEVICE_MODE_KEY = 'cotu_device_mode_v1';
    const DEVICE_SESSION_KEY = 'cotu_device_picked_session_v1';
    const CLOUD_SESSION_KEY = 'cotu_supabase_session_v1';
    const SUPABASE_URL = 'https://gvpvwbotujutbbcwvlrh.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_5VaaBa2hyRRcejVxYbQTcA_k5vVZgFm';

    const defaultState = {
        mora: 0,
        inventory: {
            fireBolts: 0,
            sanityHerbs: 0,
            raftTraps: 2,
            fragment5: false,
            wovenShield: false,
            eternalLantern: false,
            brocadeCloak: false,
            spiritBell: false,
            spiritBead: false,
            taVatBrew: 0,
            herbPotion: 0,
            sulfurPowder: 0,
            forestThread: 0,
            stickyRiceTreat: 0
        },
        ruoiFragments: 0,
        flags: {
            miniGame1Completed: false,
            miniGame2Completed: false,
            miniGame3Completed: false,
            miniGame4Completed: false,
            ruoiFragment4Collected: false,
            ruoiFragment5Collected: false
        },
        chests: {}, // id -> boolean
        returnPos: {
            x: 900,
            y: 4450,
            zone: 'cave'
        },
        returnFile: 'lobby.html',
        lastCompletedGame: null,
        dayNight: {
            cycleTime: 0,
            dayCount: 1,
            totalElapsed: 0
        },
        briuDebrief: {
            pendingMinigame: null,
            debriefed: { 1: false, 2: false, 3: false, 4: false },
            timeAdvanced: { 1: false, 2: false, 3: false, 4: false }
        },
        villageDefense: {
            damageCount: 0,
            maxDamage: 3,
            nightsSurvived: 0,
            bossesDefeated: 0,
            destroyed: false
        },
        codex: {
            unlocked: {},
            claimed: {},
            lastUnlockedId: null
        }
    };

    const GameSync = {
        STORAGE_KEY: STORAGE_KEY,

        load: function () {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return JSON.parse(JSON.stringify(defaultState));
                const data = JSON.parse(raw);
                const def = JSON.parse(JSON.stringify(defaultState));
                const rawDebrief = data.briuDebrief || {};
                const rawCodex = data.codex || {};
                return Object.assign({}, def, data, {
                    inventory: Object.assign({}, def.inventory, data.inventory || {}),
                    flags: Object.assign({}, def.flags, data.flags || {}),
                    chests: Object.assign({}, def.chests, data.chests || {}),
                    dayNight: Object.assign({}, def.dayNight, data.dayNight || {}),
                    briuDebrief: {
                        pendingMinigame: (rawDebrief.pendingMinigame !== undefined) ? rawDebrief.pendingMinigame : def.briuDebrief.pendingMinigame,
                        debriefed: Object.assign({}, def.briuDebrief.debriefed, rawDebrief.debriefed || {}),
                        timeAdvanced: Object.assign({}, def.briuDebrief.timeAdvanced, rawDebrief.timeAdvanced || {})
                    },
                    villageDefense: Object.assign({}, def.villageDefense, data.villageDefense || {}),
                    codex: {
                        unlocked: Object.assign({}, def.codex.unlocked, rawCodex.unlocked || {}),
                        claimed: Object.assign({}, def.codex.claimed, rawCodex.claimed || {}),
                        lastUnlockedId: (rawCodex.lastUnlockedId !== undefined) ? rawCodex.lastUnlockedId : def.codex.lastUnlockedId
                    }
                });
            } catch (e) {
                console.error("GameSync.load error:", e);
                return JSON.parse(JSON.stringify(defaultState));
            }
        },

        save: function (state) {
            if (window.__gameResetting) return;
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
                if (window.CloudSync && typeof window.CloudSync.schedulePush === 'function') {
                    window.CloudSync.schedulePush(state);
                }
            } catch (e) {
                console.error("GameSync.save error:", e);
            }
        },

        consumeItem: function (key, amount) {
            const amt = Math.max(1, Number(amount) || 1);
            const st = this.load();
            if (!st.inventory || (Number(st.inventory[key]) || 0) < amt) return false;
            st.inventory[key] = Math.max(0, (Number(st.inventory[key]) || 0) - amt);
            this.save(st);
            return true;
        },

        update: function (patch) {
            if (window.__gameResetting) return this.load();
            const current = this.load();
            const updated = Object.assign({}, current, patch);
            if (patch.inventory) updated.inventory = Object.assign({}, current.inventory, patch.inventory);
            if (patch.flags) updated.flags = Object.assign({}, current.flags, patch.flags);
            if (patch.chests) updated.chests = Object.assign({}, current.chests, patch.chests);
            if (patch.dayNight) updated.dayNight = Object.assign({}, current.dayNight, patch.dayNight);
            if (patch.briuDebrief) {
                const curB = current.briuDebrief || defaultState.briuDebrief;
                const patB = patch.briuDebrief;
                updated.briuDebrief = Object.assign({}, curB, patB, {
                    debriefed: Object.assign({}, curB.debriefed || {}, patB.debriefed || {}),
                    timeAdvanced: Object.assign({}, curB.timeAdvanced || {}, patB.timeAdvanced || {})
                });
            }
            if (patch.villageDefense) updated.villageDefense = Object.assign({}, current.villageDefense, patch.villageDefense);
            if (patch.codex) {
                const curC = current.codex || defaultState.codex;
                const patC = patch.codex;
                updated.codex = {
                    unlocked: Object.assign({}, curC.unlocked || {}, patC.unlocked || {}),
                    claimed: Object.assign({}, curC.claimed || {}, patC.claimed || {}),
                    lastUnlockedId: (patC.lastUnlockedId !== undefined) ? patC.lastUnlockedId : (curC.lastUnlockedId || null)
                };
            }
            this.save(updated);
            if (patch.flags && patch.flags.finalBossDefeated === true && !(current.flags && current.flags.finalBossDefeated)) {
                if (window.CloudSync && typeof window.CloudSync.submitLeaderboard === 'function') {
                    window.CloudSync.submitLeaderboard(true);
                }
            }
            return updated;
        },

        isMinigameUnlocked: function (gameNumber) {
            const state = this.load();
            const flags = state.flags || {};
            const debriefed = (state.briuDebrief && state.briuDebrief.debriefed) ? state.briuDebrief.debriefed : {};
            if (gameNumber === 1) return true;
            if (gameNumber === 2) return !!flags.miniGame1Completed && !!debriefed[1];
            if (gameNumber === 3) return !!flags.miniGame2Completed && !!debriefed[2];
            if (gameNumber === 4) return !!(flags.miniGame3Completed || flags.ruoiFragment4Collected) && !!debriefed[3];
            return false;
        },

        enterMinigame: function (gameNumber, returnPos) {
            const state = this.load();
            if (returnPos) {
                state.returnPos = returnPos;
            }
            const rawFile = window.location.pathname.split('/').pop() || '';
            const currentFile = rawFile.toLowerCase().endsWith('.html') ? rawFile : (rawFile.includes('chap1') ? 'chap1.html' : 'lobby.html');
            state.returnFile = currentFile;
            this.save(state);
            window.location.href = `minigame${gameNumber}.html`;
        },

        completeMinigame: function (gameNumber, rewards) {
            const state = this.load();
            state.lastCompletedGame = gameNumber;
            if (gameNumber === 1) {
                state.flags.miniGame1Completed = true;
                state.ruoiFragments = Math.max(state.ruoiFragments || 0, 2);
                if (rewards && rewards.mora) state.mora = (state.mora || 0) + rewards.mora;
            } else if (gameNumber === 2) {
                state.flags.miniGame2Completed = true;
                state.ruoiFragments = Math.max(state.ruoiFragments || 0, 3);
                state.mora = (state.mora || 0) + (rewards && rewards.mora ? rewards.mora : 120);
            } else if (gameNumber === 3) {
                state.flags.miniGame3Completed = true;
                state.flags.ruoiFragment4Collected = true;
                state.ruoiFragments = Math.max(state.ruoiFragments || 0, 4);
                state.mora = (state.mora || 0) + (rewards && rewards.mora ? rewards.mora : 150);
            } else if (gameNumber === 4) {
                state.flags.miniGame4Completed = true;
                state.flags.ruoiFragment5Collected = true;
                if (!state.inventory) state.inventory = {};
                state.inventory.fragment5 = true;
                state.ruoiFragments = Math.max(state.ruoiFragments || 0, 5);
                state.mora = (state.mora || 0) + (rewards && rewards.mora ? rewards.mora : 180);
            }

            const isValidMg = (gameNumber >= 1 && gameNumber <= 4);
            const postBoss = !!(state.flags && (state.flags.finalBossDefeated || state.flags.mq04Completed));
            if (isValidMg && !postBoss) {
                if (!state.briuDebrief) {
                    state.briuDebrief = JSON.parse(JSON.stringify(defaultState.briuDebrief));
                }
                if (!state.briuDebrief.debriefed[gameNumber]) {
                    state.briuDebrief.pendingMinigame = gameNumber;
                }
                if (!state.briuDebrief.timeAdvanced[gameNumber]) {
                    const dn = state.dayNight || { cycleTime: 0, dayCount: 1, totalElapsed: 0 };
                    const nextSum = (Number(dn.cycleTime) || 0) + 120;
                    const daysAdded = Math.floor(nextSum / 240);
                    dn.cycleTime = ((nextSum % 240) + 240) % 240;
                    dn.dayCount = Math.max(1, (Number(dn.dayCount) || 1) + daysAdded);
                    dn.totalElapsed = (Number(dn.totalElapsed) || 0) + 120;
                    state.dayNight = dn;
                    state.briuDebrief.timeAdvanced[gameNumber] = true;
                }
            }

            this.save(state);
            return state;
        },

        returnToLobby: function () {
            const state = this.load();
            const target = state.returnFile || 'lobby.html';
            window.location.href = target;
        },

        setTrackedCodex: function (id) {
            const st = this.load();
            st.trackedCodexId = id || null;
            this.save(st);
            if (window.CulturalCodexUI && typeof window.CulturalCodexUI.refresh === 'function') {
                window.CulturalCodexUI.refresh();
            }
            return st.trackedCodexId;
        },

        getTrackedCodex: function () {
            const st = this.load();
            return st.trackedCodexId || null;
        },

        getDeviceMode: function () {
            try {
                const m = localStorage.getItem(DEVICE_MODE_KEY);
                return (m === 'mobile' || m === 'pc') ? m : null;
            } catch (e) {
                return null;
            }
        },

        isMobileMode: function () {
            return this.getDeviceMode() === 'mobile';
        },

        getResponsiveCanvasSize: function (rawW, rawH, mobTargetH) {
            const w = Math.max(320, Number(rawW) || window.innerWidth || 1280);
            const h = Math.max(240, Number(rawH) || window.innerHeight || 720);
            const targetH = Number(mobTargetH) || 720;
            if (this.isMobileMode() && h < targetH) {
                const targetW = Math.max(320, Math.round(targetH * (w / h)));
                return { width: targetW, height: targetH };
            }
            return { width: Math.round(w), height: Math.round(h) };
        },

        hasPickedDeviceThisSession: function () {
            try {
                return sessionStorage.getItem(DEVICE_SESSION_KEY) === '1';
            } catch (e) {
                return false;
            }
        },

        setDeviceMode: function (mode) {
            const normalized = (mode === 'mobile') ? 'mobile' : 'pc';
            try {
                localStorage.setItem(DEVICE_MODE_KEY, normalized);
                sessionStorage.setItem(DEVICE_SESSION_KEY, '1');
            } catch (e) { }
            if (window.DeviceModeManager && typeof window.DeviceModeManager.applyMode === 'function') {
                window.DeviceModeManager.applyMode(normalized);
            }
            try { window.dispatchEvent(new Event('resize')); } catch (e) { }
            return normalized;
        },

        promptDeviceSelection: function (onChosen) {
            if (window.DeviceModeManager && typeof window.DeviceModeManager.promptSelection === 'function') {
                window.DeviceModeManager.promptSelection(onChosen);
            } else if (typeof onChosen === 'function') {
                onChosen(this.getDeviceMode() || 'pc');
            }
        },

        resetAll: function (redirectToChap0 = true) {
            if (redirectToChap0) {
                window.__gameResetting = true;
            }
            let preservedDevice = null;
            let preservedSession = null;
            let preservedCloud = null;
            try {
                preservedDevice = localStorage.getItem(DEVICE_MODE_KEY);
                preservedSession = sessionStorage.getItem(DEVICE_SESSION_KEY);
                preservedCloud = localStorage.getItem(CLOUD_SESSION_KEY);
                localStorage.removeItem(STORAGE_KEY);
                localStorage.clear();
                sessionStorage.clear();
                if (preservedDevice === 'mobile' || preservedDevice === 'pc') {
                    localStorage.setItem(DEVICE_MODE_KEY, preservedDevice);
                }
                if (preservedCloud) {
                    localStorage.setItem(CLOUD_SESSION_KEY, preservedCloud);
                }
                if (!redirectToChap0 && preservedSession === '1') {
                    sessionStorage.setItem(DEVICE_SESSION_KEY, '1');
                }
            } catch (e) {
                console.error("GameSync.resetAll error:", e);
            }
            if (redirectToChap0) {
                window.location.href = 'chap0.html';
            }
        }
    };


    // =========================================================================
    // CHEAT SYSTEM: CTRL + SHIFT + A (QUICK LEVEL / MINIGAME SKIP)
    // =========================================================================
    function playCheatChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.07);
                gain.gain.setValueAtTime(0.18, now + idx * 0.07);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.07);
                osc.stop(now + idx * 0.07 + 0.4);
            });
        } catch (e) { }
    }

    function showCheatBanner(title, detail) {
        try {
            let toast = document.getElementById('cheatNotificationToast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'cheatNotificationToast';
                toast.style.cssText = [
                    'position: fixed',
                    'top: 24px',
                    'left: 50%',
                    'transform: translateX(-50%) translateY(-20px)',
                    'z-index: 9999999',
                    'background: rgba(15, 23, 42, 0.94)',
                    'border: 2px solid #f59e0b',
                    'box-shadow: 0 0 25px rgba(245, 158, 11, 0.55), inset 0 0 15px rgba(245, 158, 11, 0.2)',
                    'color: #fef08a',
                    'padding: 12px 28px',
                    'border-radius: 14px',
                    'font-family: VT323, monospace, sans-serif',
                    'text-align: center',
                    'pointer-events: none',
                    'opacity: 0',
                    'transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                ].join(';');
                document.body.appendChild(toast);
            }
            toast.innerHTML = `
                <div style="font-size: 22px; font-weight: bold; letter-spacing: 1px; color: #fbbf24; text-shadow: 0 0 10px rgba(251, 191, 36, 0.8);">
                    ⚡ CHEAT VƯỢT MÀN: ${title || ''}
                </div>
                ${detail ? `<div style="font-size: 15px; color: #67e8f9; margin-top: 4px; text-shadow: 0 0 8px rgba(103, 232, 249, 0.6);">${detail}</div>` : ''}
            `;
            requestAnimationFrame(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateX(-50%) translateY(0)';
            });
            if (toast._hideTimeout) clearTimeout(toast._hideTimeout);
            toast._hideTimeout = setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(-50%) translateY(-20px)';
            }, 3000);
        } catch (e) {
            console.log("Cheat banner error:", e);
        }
    }

    GameSync.showCheatBanner = showCheatBanner;
    GameSync.playCheatChime = playCheatChime;

    GameSync.triggerSkipCheat = function () {
        playCheatChime();
        const rawFile = (window.location.pathname.split('/').pop() || '').toLowerCase();
        const isChap0 = rawFile.includes('chap0');
        const isFinalBoss = rawFile.includes('final_boss');
        const isMG1 = rawFile.includes('minigame1');
        const isMG2 = rawFile.includes('minigame2');
        const isMG3 = rawFile.includes('minigame3');
        const isMG4 = rawFile.includes('minigame4');

        // 1. CHAPTER 0 (PROLOGUE CAVE FALL)
        if (isChap0) {
            showCheatBanner("VƯỢT QUA CHAPTER 0", "Bỏ qua màn rơi xuống hang ngầm -> Tiến vào Chapter 1!");
            if (typeof window.showEndingModal === 'function') {
                window.showEndingModal();
            } else {
                setTimeout(() => { window.location.href = 'chap1.html'; }, 500);
            }
            return;
        }

        // 2. MINIGAME 1: ĐÀO THOÁT HANG ĐỘNG
        if (isMG1) {
            GameSync.completeMinigame(1, { mora: 100 });
            showCheatBanner("VƯỢT QUA MINI-GAME 1", "Nhận Mảnh Nêu 1 (+100 Mora)! Mở khóa Nhà 2.");
            if (typeof window.triggerEscapeVictory === 'function') {
                window.triggerEscapeVictory();
            } else if (window.escapeState) {
                window.escapeState.victory = true;
                const m = document.getElementById('escapeVictoryModal');
                if (m) m.classList.remove('hidden');
            }
            return;
        }

        // 3. MINIGAME 2: HỘ TỐNG BÈ TRE
        if (isMG2) {
            GameSync.completeMinigame(2, { mora: 150 });
            showCheatBanner("VƯỢT QUA MINI-GAME 2", "Nhận Mảnh Nêu 2 (+150 Mora)! Mở khóa Nhà 3.");
            if (typeof window.triggerRaftVictory === 'function') {
                window.triggerRaftVictory();
            } else if (window.RaftEscort) {
                window.RaftEscort.victory = true;
                const m = document.getElementById('raftVictoryModal');
                if (m) m.classList.remove('hidden');
            }
            return;
        }

        // 4. MINIGAME 3: THỦ THÀNH CÂY NÊU
        if (isMG3) {
            GameSync.completeMinigame(3, { mora: 200 });
            showCheatBanner("VƯỢT QUA MINI-GAME 3", "Nhận Mảnh Nêu 3 (+200 Mora)! Mở khóa Nhà 4.");
            if (typeof window.triggerPillarVictory === 'function') {
                window.triggerPillarVictory();
            } else if (window.PillarDefense) {
                window.PillarDefense.victory = true;
                const m = document.getElementById('pillarVictoryModal');
                if (m) m.classList.remove('hidden');
            }
            return;
        }

        // 5. MINIGAME 4 & PHASE 2 CELLAR
        const isMG4_P2 = rawFile.includes('minigame4_phase2');
        if (isMG4_P2) {
            GameSync.completeMinigame(4, { mora: 180 });
            showCheatBanner("VƯỢT QUA CĂN HẦM PHASE 2", "Đoạt Mảnh Nêu 4 (+180 Mora)! Đào thoát an toàn về buôn làng.");
            if (typeof window.triggerVictory === 'function') {
                window.triggerVictory();
            } else if (window.CellarGame) {
                window.CellarGame.victory = true;
                const m = document.getElementById('victoryModal');
                if (m) m.classList.remove('hidden');
            }
            return;
        }

        if (isMG4) {
            // Jump to Phase 2 Catacomb
            showCheatBanner("TIẾN VÀO CĂN HẦM PHASE 2", "Nền đất sụp đổ! Bắt đầu đào thoát khỏi căn hầm...");
            setTimeout(() => {
                window.location.href = 'minigame4_phase2.html';
            }, 600);
            return;
        }

        // 6. FINAL BOSS: ĐẠI CHIẾN VỰC SÂU
        if (isFinalBoss) {
            GameSync.completeMinigame(4, { mora: 500 });
            GameSync.update({
                flags: {
                    finalBossDefeated: true,
                    goodEnding1Unlocked: true,
                    mq04Completed: true
                }
            });
            showCheatBanner("HẠ GỤC FINAL BOSS", "Chiến thắng trận chiến vực sâu! Khôi phục ánh sáng buôn làng.");
            if (typeof window.triggerGoodEnding === 'function') {
                window.triggerGoodEnding();
            } else if (window.Game) {
                window.Game.boss.hp = 0;
                window.Game.isVictory = true;
                window.Game.boss.isDissolving = true;
                const modal = document.getElementById('victoryModal');
                if (modal) modal.classList.remove('hidden');
            }
            return;
        }

        // 7. CHAPTER 1 / LOBBY (CHAP1.HTML / LOBBY.HTML)
        const gs = window.gameState;
        const pl = window.player;

        // 7.0 Check if any embedded minigame mode is active
        if (gs && gs.mode === 'metroidvania_escape') {
            GameSync.completeMinigame(1, { mora: 100 });
            showCheatBanner("VƯỢT QUA MINI-GAME 1", "Nhận Mảnh Nêu 1 (+100 Mora)!");
            if (typeof window.triggerEscapeVictory === 'function') window.triggerEscapeVictory();
            return;
        }
        if (gs && gs.mode === 'raft_escort') {
            GameSync.completeMinigame(2, { mora: 150 });
            showCheatBanner("VƯỢT QUA MINI-GAME 2", "Nhận Mảnh Nêu 2 (+150 Mora)!");
            if (typeof window.triggerRaftVictory === 'function') window.triggerRaftVictory();
            return;
        }
        if (gs && gs.mode === 'pillar_defense') {
            GameSync.completeMinigame(3, { mora: 200 });
            showCheatBanner("VƯỢT QUA MINI-GAME 3", "Nhận Mảnh Nêu 3 (+200 Mora)!");
            if (typeof window.triggerPillarVictory === 'function') window.triggerPillarVictory();
            return;
        }
        if (gs && gs.mode === 'firefly_maze') {
            GameSync.completeMinigame(4, { mora: 250 });
            showCheatBanner("VƯỢT QUA MINI-GAME 4", "Nhận Mảnh Nêu 4 (+250 Mora)!");
            if (typeof window.triggerMazeVictory === 'function') window.triggerMazeVictory();
            return;
        }

        // 7.1 In Cave (MQ-01) -> Teleport / Transition to Village
        if (gs && gs.zone === 'cave') {
            showCheatBanner("HOÀN THÀNH MQ-01", "Vượt qua hang đá ngầm -> Bước ra buôn làng Cơ Tu!");
            if (typeof window.triggerZoneTransition === 'function') {
                window.triggerZoneTransition('village');
            } else {
                gs.zone = 'village';
                if (pl) { pl.x = 900; pl.y = 3300; pl.facing = 'up'; }
            }
            return;
        }

        // 7.2 In Village, MQ-02 (Talk to Già Làng Briu)
        const flags = (gs && gs.flags) ? gs.flags : (GameSync.load().flags || {});
        const briuDone = !!(flags.briuTalked || flags.mq02Completed || (gs && gs.housesActivated));
        if (!briuDone) {
            if (gs) {
                if (!gs.flags) gs.flags = {};
                gs.flags.briuTalked = true;
                gs.flags.mq02Completed = true;
                gs.housesActivated = true;
                gs.completedQuests = Math.max(gs.completedQuests || 0, 4);
                if (pl) { pl.x = 900; pl.y = 1520; pl.facing = 'up'; }
                if (window.camera) { window.camera.x = 900; window.camera.y = 1520; }
            }
            GameSync.update({
                flags: { briuTalked: true, mq02Completed: true }
            });
            showCheatBanner("HOÀN THÀNH MQ-02 (GẶP GIÀ LÀNG)", "Đã kích hoạt 4 Ngôi Nhà chứa Mini-game (1, 2, 3, 4)!");
            if (window.addFloatingText && pl) {
                window.addFloatingText(pl.x, pl.y - 30, "Đã mở khóa 4 Nhà Mini-game!", "#fbbf24");
            }
            return;
        }

        // 7.3 MQ-03: 4 Mảnh Nêu (1 -> 4)
        const currentFragments = (typeof window.getMirrorFragmentsCount === 'function') ? window.getMirrorFragmentsCount() : (GameSync.load().ruoiFragments || 0);
        if (currentFragments < 4) {
            const nextFrag = currentFragments + 1;
            GameSync.completeMinigame(nextFrag, { mora: 100 * nextFrag });
            if (gs) {
                if (!gs.flags) gs.flags = {};
                if (nextFrag === 1) gs.flags.miniGame1Completed = true;
                if (nextFrag === 2) gs.flags.miniGame2Completed = true;
                if (nextFrag === 3) { gs.flags.miniGame3Completed = true; gs.flags.ruoiFragment4Collected = true; }
                if (nextFrag === 4) { gs.flags.miniGame4Completed = true; gs.flags.ruoiFragment5Collected = true; if (!gs.inventory) gs.inventory = {}; gs.inventory.fragment5 = true; }
            }
            if (typeof window.syncFromGameSync === 'function') window.syncFromGameSync();
            showCheatBanner(`MỞ KHÓA MẢNH NÊU ${nextFrag}/4!`, `Hoàn tất thử thách Nhà ${nextFrag}! ${nextFrag === 4 ? 'Đã đủ 4 Mảnh Nêu để phục hồi Cây Nêu!' : 'Bấm Ctrl+Shift+A tiếp để lấy mảnh tiếp theo.'}`);
            if (window.addFloatingText && pl) {
                window.addFloatingText(pl.x, pl.y - 30, `+ Mảnh Nêu ${nextFrag}/4 (Cheat)`, "#38bdf8");
            }
            return;
        }

        // 7.4 Has 4/4 Fragments, MQ-04 Not Started -> Teleport to Cây Nêu & Start Plaza Battle
        const mq04 = window.mq04State;
        if (!mq04 || !mq04.active) {
            if (pl) { pl.x = 900; pl.y = 2050; pl.facing = 'up'; }
            if (window.camera) { window.camera.x = 900; window.camera.y = 2050; }
            showCheatBanner("KÍCH HOẠT CÂY NÊU THẦN", "Bắt đầu MQ-04: Đại Chiến Quảng Trường Sân Lễ!");
            if (typeof window.startMQ04Phase1 === 'function') {
                window.startMQ04Phase1();
            }
            return;
        }

        // 7.5 In MQ-04 Phase 1 (Ghost wave) -> Clear Ghosts & Open Abyss Rift
        if (mq04.active && mq04.phase === 1) {
            mq04.defeatedGhosts = mq04.totalGhosts;
            mq04.ghosts = [];
            mq04.phase = 2;
            mq04.time = 0;
            mq04.rift.active = true;
            if (window.camera) window.camera.shake = 18;
            if (window.sound && window.sound.playThunder) window.sound.playThunder();
            showCheatBanner("QUÉT SẠCH QUÁI BÓNG TỐI", "Mở Khe Nứt Vực Sâu (MQ-04 Phase 2)!");
            return;
        }

        // 7.6 In MQ-04 Phase 2 (Abyss rift chasm) -> Jump into Final Boss
        if (mq04.active && mq04.phase === 2) {
            showCheatBanner("XUỐNG VỰC SÂU FINAL BOSS", "Tiến vào lãnh địa Chúa Tể Vực Sâu...");
            setTimeout(() => {
                window.location.href = 'final_boss.html';
            }, 400);
            return;
        }

        // Fallback
        showCheatBanner("CHEAT VƯỢT MÀN", "Tiến trình trò chơi đã được cập nhật thành công!");
    };

    // Attach Capture-phase keydown event listener for Ctrl + Shift + A (also supports Ctrl + Shift + N)
    window.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.code === 'KeyA' || e.key === 'A' || e.key === 'a' || e.code === 'KeyN' || e.key === 'N' || e.key === 'n')) {
            e.preventDefault();
            e.stopPropagation();
            GameSync.triggerSkipCheat();
        }
    }, true);

    // Global console exports
    window.cheatSkipLevel = function () {
        return GameSync.triggerSkipCheat();
    };
    window.cheatSkip = window.cheatSkipLevel;

    // Mobile Skip Cheat: Tap the Run/Sprint/Dash button 5 times in a row rapidly
    (function initMobileRunCheatTap() {
        if (window.__cotuMobileRunCheatBound) return;
        window.__cotuMobileRunCheatBound = true;
        const RUN_BTN_SELECTOR = '#btnRunAction, #mgpBtnSprint, #mgpBtnSprintMg2, #mgpBtnSprintMg3, #mgpBtnSprintP2, #mgpBtnBossDash, #btnInteractAction';
        let tapCount = 0;
        let lastTapAt = 0;
        let lastBtnId = '';
        let lastTriggeredAt = 0;

        document.addEventListener('pointerdown', function (e) {
            if (!GameSync.isMobileMode || !GameSync.isMobileMode()) return;
            const target = e.target && e.target.closest ? e.target.closest(RUN_BTN_SELECTOR) : null;
            if (!target) return;

            const rawFile = (window.location.pathname.split('/').pop() || '').toLowerCase();
            const isMg1Active = rawFile.includes('minigame1') || (window.gameState && window.gameState.mode === 'metroidvania_escape');
            // On minigame1, #btnRunAction is NHẢY while #btnInteractAction is LƯỚT (Dash)
            if (target.id === 'btnInteractAction' && !isMg1Active) return;
            if (target.id === 'btnRunAction' && isMg1Active) return;

            const now = Date.now();
            if (now - lastTriggeredAt < 900) return;
            if (target.id !== lastBtnId || (now - lastTapAt) > 1200) {
                tapCount = 1;
            } else {
                tapCount += 1;
            }
            lastBtnId = target.id;
            lastTapAt = now;

            if (tapCount >= 5) {
                tapCount = 0;
                lastTapAt = 0;
                lastBtnId = '';
                lastTriggeredAt = now;
                if (typeof GameSync.triggerSkipCheat === 'function') {
                    GameSync.triggerSkipCheat();
                }
            }
        }, true);
    })();

    /**
     * Global 3-second lock per dialogue/cutscene segment so players cannot skip
     * or advance any dialogue beat before 3000ms have elapsed.
     */
    const DialogueSkipGate = {
        DELAY_MS: 2000,
        _gates: {},
        _timerId: null,

        start: function (key, controlIds, delayMs) {
            const dur = (typeof delayMs === 'number' && delayMs >= 0) ? delayMs : this.DELAY_MS;
            const prev = this._gates[key];
            if (prev) this._unlockControls(prev);

            const controls = [];
            if (Array.isArray(controlIds)) {
                for (let i = 0; i < controlIds.length; i++) {
                    const item = controlIds[i];
                    const el = (typeof item === 'string') ? document.getElementById(item) : item;
                    if (el) controls.push(el);
                }
            }

            this._gates[key] = {
                startedAt: Date.now(),
                durationMs: dur,
                controls: controls
            };
            this._ensureTicker();
            this._refreshGate(key);
        },

        clear: function (key) {
            const g = this._gates[key];
            if (g) {
                this._unlockControls(g);
                delete this._gates[key];
            }
            if (Object.keys(this._gates).length === 0 && this._timerId) {
                clearInterval(this._timerId);
                this._timerId = null;
            }
        },

        remainingMs: function (key) {
            const g = this._gates[key];
            if (!g) return 0;
            const rem = g.durationMs - (Date.now() - g.startedAt);
            return rem > 0 ? rem : 0;
        },

        isReady: function (key) {
            return this.remainingMs(key) <= 0;
        },

        canProceed: function (key) {
            if (this.isReady(key)) return true;
            this.nudge(key);
            return false;
        },

        nudge: function (key) {
            const g = this._gates[key];
            if (!g) return;
            for (let i = 0; i < g.controls.length; i++) {
                const el = g.controls[i];
                if (!el) continue;
                el.style.transition = 'transform 110ms ease, filter 110ms ease';
                el.style.transform = 'scale(0.95)';
                el.style.filter = 'brightness(1.25)';
                setTimeout(() => {
                    if (el) {
                        el.style.transform = '';
                        el.style.filter = '';
                    }
                }, 130);
            }
        },

        _ensureTicker: function () {
            if (this._timerId) return;
            this._timerId = setInterval(() => {
                const keys = Object.keys(this._gates);
                if (keys.length === 0) {
                    clearInterval(this._timerId);
                    this._timerId = null;
                    return;
                }
                for (let i = 0; i < keys.length; i++) {
                    this._refreshGate(keys[i]);
                }
            }, 100);
        },

        _unlockControls: function (g) {
            if (!g || !g.controls) return;
            for (let i = 0; i < g.controls.length; i++) {
                const el = g.controls[i];
                if (!el) continue;
                if ('disabled' in el) el.disabled = false;
                el.removeAttribute('aria-disabled');
                el.style.opacity = '';
                el.style.cursor = '';
                const badge = el.querySelector('[data-dialogue-cd]');
                if (badge) badge.remove();
            }
        },

        _refreshGate: function (key) {
            const g = this._gates[key];
            if (!g) return;
            const rem = this.remainingMs(key);
            if (rem <= 0) {
                this._unlockControls(g);
                return;
            }
            const sec = Math.ceil(rem / 1000);
            for (let i = 0; i < g.controls.length; i++) {
                const el = g.controls[i];
                if (!el) continue;
                if ('disabled' in el) el.disabled = true;
                el.setAttribute('aria-disabled', 'true');
                el.style.opacity = '0.55';
                el.style.cursor = 'not-allowed';

                let badge = el.querySelector('[data-dialogue-cd]');
                if (!badge) {
                    badge = document.createElement('span');
                    badge.setAttribute('data-dialogue-cd', '1');
                    badge.className = 'ml-1 inline-flex items-center px-1.5 py-0.5 rounded bg-slate-950/85 border border-amber-400/60 text-amber-200 font-mono text-[10px] leading-none';
                    el.appendChild(badge);
                }
                const nextText = `⏳ ${sec}s`;
                if (badge.textContent !== nextText) {
                    badge.textContent = nextText;
                }
            }
        }
    };

    const PerfCache = {
        _glows: Object.create(null),
        _text: new WeakMap(),
        _width: new WeakMap(),
        _cls: new WeakMap(),
        _spiritImg: null,
        getSpiritSprite: function () {
            if (!this._spiritImg) {
                const img = new Image();
                img.src = 'assets/spirit_orb_sprite.png';
                this._spiritImg = img;
            }
            return this._spiritImg;
        },
        drawSpiritOrb: function (ctx, x, y, size, phase, opts) {
            if (!ctx) return;
            const sz = size || 34;
            const p = phase || 0;
            const o = opts || {};
            const isGold = !!o.gold;
            const auraR = Math.round(sz * 0.78);
            const flutterW = 1 + Math.sin(p * 3.8) * 0.06;
            const flutterH = 1 - Math.sin(p * 3.8) * 0.04;
            const tilt = Math.sin(p * 1.3) * 0.09;

            ctx.save();
            ctx.translate(x, y);
            this.drawGlow(ctx, isGold ? 'spirit_orb_gold' : 'spirit_orb_cyan', 0, 0, auraR, isGold
                ? [[0, 'rgba(254, 240, 138, 0.72)'], [0.45, 'rgba(250, 204, 21, 0.30)'], [1, 'rgba(250, 204, 21, 0)']]
                : [[0, 'rgba(224, 242, 254, 0.65)'], [0.45, 'rgba(56, 189, 248, 0.28)'], [1, 'rgba(14, 165, 233, 0)']]);

            const img = this.getSpiritSprite();
            if (img && img.complete && img.naturalWidth > 0) {
                const aspect = img.naturalHeight / img.naturalWidth;
                const dw = sz * flutterW;
                const dh = sz * aspect * flutterH;
                ctx.rotate(tilt);
                const prevSmooth = ctx.imageSmoothingEnabled;
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
                ctx.imageSmoothingEnabled = prevSmooth;
            } else {
                const r = sz * 0.22;
                ctx.fillStyle = isGold ? '#fef08a' : '#67e8f9';
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-r * 0.25, -r * 0.25, r * 0.4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },
        getGlow: function (key, radius, stops) {
            const r = Math.max(4, Math.round(radius));
            const k = key + '_' + r;
            let c = this._glows[k];
            if (c) return c;
            c = document.createElement('canvas');
            c.width = r * 2;
            c.height = r * 2;
            const gctx = c.getContext('2d');
            if (gctx) {
                const g = gctx.createRadialGradient(r, r, 0, r, r, r);
                for (let i = 0; i < stops.length; i++) {
                    g.addColorStop(stops[i][0], stops[i][1]);
                }
                gctx.fillStyle = g;
                gctx.fillRect(0, 0, r * 2, r * 2);
            }
            this._glows[k] = c;
            return c;
        },
        drawGlow: function (ctx, key, x, y, radius, stops) {
            const sprite = this.getGlow(key, radius, stops);
            ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
        },
        setText: function (el, val) {
            if (!el) return;
            const s = String(val);
            if (this._text.get(el) !== s) {
                this._text.set(el, s);
                el.textContent = s;
            }
        },
        setWidth: function (el, pct) {
            if (!el) return;
            const s = pct + '%';
            if (this._width.get(el) !== s) {
                this._width.set(el, s);
                el.style.width = s;
            }
        },
        setClass: function (el, cls) {
            if (!el) return;
            if (this._cls.get(el) !== cls) {
                this._cls.set(el, cls);
                el.className = cls;
            }
        }
    };

    // =========================================================================
    // 24-TOPIC CO TU CULTURAL CODEX DATA & SVG ILLUSTRATIONS
    // =========================================================================
    function makeCoTuCardSvg(order, accent, motifKey, labelText) {
        const bg = '#0f172a';
        const crimson = '#b91c1c';
        const gold = '#fbbf24';
        const ivory = '#f8fafc';
        const ac = accent || '#f59e0b';
        let art = '';
        switch (motifKey) {
            case 'mountains':
                art = `<path d="M18 96 L64 40 L98 76 L132 34 L182 96 Z" fill="#1e293b" stroke="${ac}" stroke-width="2"/>
                       <path d="M52 96 L88 52 L120 96 Z" fill="${crimson}" opacity="0.72"/>
                       <circle cx="148" cy="30" r="10" fill="${gold}" opacity="0.88"/>
                       <path d="M22 96 H178" stroke="${ivory}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
                break;
            case 'guol':
                art = `<path d="M36 64 Q100 18 164 64 L152 72 H48 Z" fill="${crimson}" stroke="${gold}" stroke-width="2"/>
                       <rect x="58" y="72" width="84" height="24" fill="#1e293b" stroke="${ivory}" stroke-width="1.5"/>
                       <line x1="100" y1="24" x2="100" y2="96" stroke="${gold}" stroke-width="3"/>
                       <path d="M84 36 Q100 18 116 36" fill="none" stroke="${ivory}" stroke-width="2.2"/>`;
                break;
            case 'pillars':
                art = `<rect x="93" y="24" width="14" height="74" fill="${gold}" stroke="${ivory}" stroke-width="1.5"/>
                       <rect x="34" y="38" width="7" height="58" fill="${crimson}"/><rect x="50" y="38" width="7" height="58" fill="${crimson}"/>
                       <rect x="66" y="38" width="7" height="58" fill="${crimson}"/><rect x="78" y="38" width="6" height="58" fill="${ac}"/>
                       <rect x="116" y="38" width="6" height="58" fill="${ac}"/><rect x="127" y="38" width="7" height="58" fill="${crimson}"/>
                       <rect x="143" y="38" width="7" height="58" fill="${crimson}"/><rect x="159" y="38" width="7" height="58" fill="${crimson}"/>
                       <line x1="26" y1="36" x2="174" y2="36" stroke="${ivory}" stroke-width="2"/>`;
                break;
            case 'cay_neu':
                art = `<line x1="100" y1="18" x2="100" y2="98" stroke="${gold}" stroke-width="4"/>
                       <path d="M72 34 L100 22 L128 34 L100 44 Z" fill="${crimson}" stroke="${ivory}" stroke-width="1.5"/>
                       <path d="M100 32 Q132 42 138 66" fill="none" stroke="${ivory}" stroke-width="2" stroke-dasharray="3 2"/>
                       <path d="M100 32 Q68 42 62 66" fill="none" stroke="${ac}" stroke-width="2" stroke-dasharray="3 2"/>
                       <circle cx="100" cy="20" r="5" fill="${ivory}"/>`;
                break;
            case 'tomb_stilt':
                art = `<path d="M26 62 L58 36 L90 62 Z" fill="${crimson}" stroke="${gold}" stroke-width="1.8"/>
                       <rect x="36" y="62" width="44" height="26" fill="#1e293b" stroke="${ivory}" stroke-width="1.3"/>
                       <line x1="42" y1="88" x2="42" y2="98" stroke="${gold}" stroke-width="2"/><line x1="74" y1="88" x2="74" y2="98" stroke="${gold}" stroke-width="2"/>
                       <path d="M116 54 L146 32 L176 54 Z" fill="#0f766e" stroke="${ivory}" stroke-width="1.8"/>
                       <rect x="124" y="54" width="44" height="22" fill="#334155" stroke="${gold}" stroke-width="1.3"/>
                       <line x1="130" y1="76" x2="130" y2="98" stroke="${ivory}" stroke-width="2"/><line x1="162" y1="76" x2="162" y2="98" stroke="${ivory}" stroke-width="2"/>`;
                break;
            case 'colors':
                art = `<rect x="34" y="26" width="44" height="68" fill="#090d16" stroke="${ivory}" stroke-width="1.5"/>
                       <rect x="78" y="26" width="44" height="68" fill="${crimson}" stroke="${ivory}" stroke-width="1.5"/>
                       <rect x="122" y="26" width="44" height="68" fill="${ivory}" stroke="${gold}" stroke-width="1.5"/>
                       <polygon points="100,40 116,60 100,80 84,60" fill="${gold}" stroke="#090d16" stroke-width="2"/>`;
                break;
            case 'totems':
                art = `<path d="M52 46 Q40 24 64 28 Q78 44 100 44 Q122 44 136 28 Q160 24 148 46" fill="none" stroke="${ivory}" stroke-width="4"/>
                       <polygon points="84,48 116,48 108,82 92,82" fill="${crimson}" stroke="${gold}" stroke-width="2"/>
                       <circle cx="94" cy="60" r="3" fill="${ivory}"/><circle cx="106" cy="60" r="3" fill="${ivory}"/>
                       <path d="M36 86 Q60 74 78 86 M122 86 Q142 74 164 86" fill="none" stroke="${ac}" stroke-width="2.5"/>`;
                break;
            case 'artifacts':
                art = `<circle cx="62" cy="56" r="22" fill="${gold}" stroke="${crimson}" stroke-width="3"/>
                       <circle cx="62" cy="56" r="7" fill="${crimson}"/>
                       <polygon points="116,30 144,30 140,86 120,86" fill="${crimson}" stroke="${ivory}" stroke-width="2"/>
                       <line x1="158" y1="24" x2="158" y2="92" stroke="${ivory}" stroke-width="2.5"/>
                       <polygon points="158,18 153,30 163,30" fill="${gold}"/>`;
                break;
            case 'weaving':
                art = `<rect x="44" y="26" width="112" height="68" fill="#111827" stroke="${gold}" stroke-width="2"/>
                       <path d="M44 44 L156 44 M44 76 L156 76" stroke="${crimson}" stroke-width="4"/>
                       <polygon points="70,60 85,48 100,60 85,72" fill="${ivory}"/><polygon points="100,60 115,48 130,60 115,72" fill="${gold}"/>
                       <line x1="36" y1="60" x2="164" y2="60" stroke="${ac}" stroke-width="2" stroke-dasharray="4 3"/>`;
                break;
            case 'carving':
                art = `<path d="M68 32 H132 L124 88 H76 Z" fill="#78350f" stroke="${gold}" stroke-width="2"/>
                       <path d="M72 48 H128 M74 66 H126 M90 32 V88 M110 32 V88" stroke="${ivory}" stroke-width="1.5" opacity="0.8"/>
                       <path d="M44 82 L64 56" stroke="${ac}" stroke-width="3"/>`;
                break;
            case 'economy':
                art = `<path d="M26 78 Q65 50 112 72 Q150 54 176 76" fill="none" stroke="${gold}" stroke-width="3"/>
                       <path d="M26 92 Q85 72 176 88" fill="none" stroke="#38bdf8" stroke-width="3"/>
                       <circle cx="60" cy="44" r="9" fill="${crimson}"/><path d="M56 32 L60 22 L64 32" fill="${gold}"/>
                       <ellipse cx="136" cy="82" rx="12" ry="5" fill="${ivory}"/>`;
                break;
            case 'dance':
                art = `<circle cx="72" cy="36" r="8" fill="${gold}"/><path d="M72 44 V70 M54 52 L72 48 L92 38 M64 88 L72 70 L82 88" stroke="${ivory}" stroke-width="3" fill="none"/>
                       <circle cx="128" cy="38" r="8" fill="${crimson}"/><path d="M128 46 V72 M112 58 L128 54 L144 58 M120 90 L128 72 L136 90" stroke="${gold}" stroke-width="3" fill="none"/>`;
                break;
            case 'noi_ly':
                art = `<rect x="34" y="30" width="54" height="34" rx="8" fill="${crimson}" stroke="${ivory}" stroke-width="1.8"/>
                       <rect x="112" y="48" width="54" height="34" rx="8" fill="#1e293b" stroke="${gold}" stroke-width="1.8"/>
                       <path d="M48 47 H74 M126 65 H152" stroke="${ivory}" stroke-width="2.5"/>
                       <circle cx="100" cy="56" r="6" fill="${gold}"/>`;
                break;
            case 'festivals':
                art = `<path d="M84 86 Q100 54 116 86 Z" fill="${crimson}"/><path d="M92 86 Q100 64 108 86 Z" fill="${gold}"/>
                       <circle cx="52" cy="40" r="6" fill="${gold}"/><circle cx="148" cy="40" r="6" fill="${gold}"/>
                       <path d="M40 90 H160" stroke="${ivory}" stroke-width="2"/>`;
                break;
            case 'ruou_can':
                art = `<ellipse cx="100" cy="72" rx="24" ry="22" fill="#78350f" stroke="${gold}" stroke-width="2.2"/>
                       <rect x="86" y="44" width="28" height="10" rx="3" fill="${crimson}" stroke="${ivory}" stroke-width="1.5"/>
                       <path d="M96 46 Q80 24 62 28 M104 46 Q120 24 138 28" fill="none" stroke="${gold}" stroke-width="2.5"/>`;
                break;
            case 'music':
                art = `<circle cx="58" cy="58" r="20" fill="${gold}" stroke="${ivory}" stroke-width="2"/><circle cx="58" cy="58" r="6" fill="${crimson}"/>
                       <rect x="96" y="42" width="26" height="34" rx="4" fill="${crimson}" stroke="${gold}" stroke-width="2"/>
                       <line x1="140" y1="28" x2="162" y2="86" stroke="${ivory}" stroke-width="4"/>`;
                break;
            case 'animism':
                art = `<path d="M100 22 C74 34 72 68 100 92 C128 68 126 34 100 22 Z" fill="#0f766e" stroke="${gold}" stroke-width="2"/>
                       <circle cx="100" cy="52" r="10" fill="${ivory}" opacity="0.88"/>
                       <path d="M44 92 Q100 80 156 92" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
                break;
            case 'forest_law':
                art = `<rect x="66" y="24" width="68" height="70" rx="10" fill="#1e293b" stroke="${gold}" stroke-width="2.2"/>
                       <path d="M82 44 H118 M82 58 H118 M82 72 H108" stroke="${ivory}" stroke-width="2.5"/>
                       <circle cx="136" cy="30" r="10" fill="${crimson}" stroke="${ivory}" stroke-width="1.5"/>`;
                break;
            case 'village_layout':
                art = `<circle cx="100" cy="58" r="32" fill="none" stroke="${gold}" stroke-width="2" stroke-dasharray="5 3"/>
                       <polygon points="100,40 116,58 100,72 84,58" fill="${crimson}" stroke="${ivory}" stroke-width="1.5"/>
                       <circle cx="52" cy="40" r="7" fill="#38bdf8"/><circle cx="148" cy="40" r="7" fill="#10b981"/>
                       <circle cx="54" cy="80" r="7" fill="${gold}"/><circle cx="146" cy="80" r="7" fill="${gold}"/>`;
                break;
            case 'cuisine':
                art = `<rect x="44" y="48" width="52" height="16" rx="5" fill="#15803d" stroke="${gold}" stroke-width="1.8" transform="rotate(-18 70 56)"/>
                       <ellipse cx="132" cy="70" rx="28" ry="16" fill="#78350f" stroke="${ivory}" stroke-width="1.8"/>
                       <circle cx="126" cy="68" r="4" fill="${crimson}"/><circle cx="140" cy="68" r="4" fill="${gold}"/>`;
                break;
            case 'clans':
                art = `<circle cx="100" cy="30" r="10" fill="${gold}" stroke="${ivory}" stroke-width="1.5"/>
                       <line x1="100" y1="40" x2="100" y2="62" stroke="${ivory}" stroke-width="2"/>
                       <line x1="56" y1="62" x2="144" y2="62" stroke="${ivory}" stroke-width="2"/>
                       <circle cx="56" cy="80" r="9" fill="${crimson}"/><circle cx="100" cy="80" r="9" fill="${crimson}"/><circle cx="144" cy="80" r="9" fill="${crimson}"/>`;
                break;
            case 'folktales':
                art = `<rect x="46" y="28" width="108" height="62" rx="6" fill="#1e1b2e" stroke="${gold}" stroke-width="2"/>
                       <polygon points="100,38 106,52 120,52 109,61 113,75 100,66 87,75 91,61 80,52 94,52" fill="${gold}"/>`;
                break;
            case 'folk_games':
                art = `<path d="M54 34 Q100 58 54 84" fill="none" stroke="${gold}" stroke-width="3"/>
                       <line x1="42" y1="59" x2="122" y2="59" stroke="${ivory}" stroke-width="2.5"/>
                       <circle cx="144" cy="59" r="18" fill="none" stroke="${crimson}" stroke-width="4"/>
                       <circle cx="144" cy="59" r="6" fill="${gold}"/>`;
                break;
            default:
                art = `<polygon points="100,20 132,56 100,94 68,56" fill="${crimson}" stroke="${gold}" stroke-width="2.5"/>
                       <circle cx="100" cy="56" r="14" fill="${gold}" stroke="${ivory}" stroke-width="2"/>
                       <path d="M40 94 H160" stroke="${ivory}" stroke-width="2" stroke-dasharray="4 3"/>`;
                break;
        }
        const safeLabel = String(labelText || '').replace(/[<>&'"]/g, '');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 116" width="200" height="116">` +
            `<rect width="200" height="116" rx="10" fill="${bg}"/>` +
            `<rect x="4" y="4" width="192" height="108" rx="8" fill="none" stroke="${crimson}" stroke-width="2"/>` +
            `<rect x="8" y="8" width="184" height="100" rx="6" fill="none" stroke="${gold}" stroke-width="1" stroke-dasharray="6 4" opacity="0.7"/>` +
            `<path d="M12 16 L20 12 L28 16 L20 20 Z M172 16 L180 12 L188 16 L180 20 Z" fill="${ivory}" opacity="0.85"/>` +
            art +
            `<text x="16" y="23" font-family="monospace" font-size="11" font-weight="bold" fill="${gold}">#${String(order).padStart(2, '0')}</text>` +
            `<text x="100" y="106" text-anchor="middle" font-family="sans-serif" font-size="9" font-weight="bold" fill="${ivory}" opacity="0.9">${safeLabel}</text>` +
            `</svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    window.COTU_CODEX_DATA = [
        {
            id: 'k01_origin',
            order: 1,
            category: 'life_future',
            title: 'Dân tộc Cơ Tu & Địa lý Trường Sơn',
            subtitle: '1 trong 54 dân tộc Việt Nam • Ngữ hệ Nam Á',
            summary: 'Cơ Tu là một trong 54 dân tộc Việt Nam, sinh sống dọc dãy Trường Sơn (Quảng Nam, TP. Huế, một phần TP. Đà Nẵng và vùng biên giới Lào). Tiếng Cơ Tu thuộc ngữ hệ Nam Á (nhóm Môn - Khmer).',
            sourceHint: 'Chương 0 (Bia Đá 12m) & Già Làng Briu (Buôn Làng)',
            rewardType: 'mora',
            rewardAmount: 25,
            rewardLabel: '+25 Mora',
            icon: '🏔️',
            motifColor: '#38bdf8',
            imageSrc: 'assets/cotu/k01_origin.jpg',
            fallbackSrc: makeCoTuCardSvg(1, '#38bdf8', 'mountains', 'CƠ TU • TRƯỜNG SƠN')
        },
        {
            id: 'k02_guol_meaning',
            order: 2,
            category: 'architecture',
            title: 'Đại Nhà Gươl / Gươi Cộng Đồng',
            subtitle: 'Trái tim sinh hoạt chung của buôn làng',
            summary: 'Trong tiếng Cơ Tu, Gươl (hay Gươi) mang nghĩa là công cộng, cộng đồng. Đây là ngôi nhà sinh hoạt chung của làng: nơi hội họp, bàn việc làng, tổ chức lễ hội, tiếp khách quý, lưu giữ báu vật và cũng là nơi sinh hoạt, ngủ nghỉ của nam giới.',
            sourceHint: 'Buôn Làng (Cửa Đại Nhà Gươl & Nhiệm vụ Khai Hội)',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🏛️',
            motifColor: '#f59e0b',
            imageSrc: 'assets/cotu/k02_guol_meaning.jpg',
            fallbackSrc: makeCoTuCardSvg(2, '#f59e0b', 'guol', 'ĐẠI NHÀ GƯƠL')
        },
        {
            id: 'k03_guol_pillars',
            order: 3,
            category: 'architecture',
            title: 'Kết Cấu 1 Cột Cái & 8 Cột Con',
            subtitle: 'Biểu tượng đoàn kết vững chãi của Nhà Gươl',
            summary: 'Kiến trúc Đại Nhà Gươl nổi bật với 1 cột cái dựng ngay chính giữa (tượng trưng cho sự đoàn kết, đồng lòng của cả buôn làng) cùng 8 cột con xếp đối xứng xung quanh nâng đỡ mái nhà.',
            sourceHint: 'Bên trong Đại Nhà Gươl ([E] Cột Cái & 8 Cột Con) & Mini-game 1',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🪵',
            motifColor: '#fbbf24',
            imageSrc: 'assets/cotu/k03_guol_pillars.jpg',
            fallbackSrc: makeCoTuCardSvg(3, '#fbbf24', 'pillars', '1 CỘT CÁI • 8 CỘT CON')
        },
        {
            id: 'k04_cay_neu',
            order: 4,
            category: 'architecture',
            title: 'Cây Nêu Thiêng Trước Sân Gươl',
            subtitle: 'Cầu nối giữa con người với thần linh & tổ tiên',
            summary: 'Cây Nêu được dựng trang trọng trước sân Nhà Gươl trong các dịp lễ lớn của người Cơ Tu, đóng vai trò cây cầu linh thiêng kết nối con người với thần linh và tổ tiên.',
            sourceHint: 'Sân Nhà Gươl (Cây Nêu) & Mini-game 3 (Bãi Thánh Cây Nêu)',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🎋',
            motifColor: '#ef4444',
            imageSrc: 'assets/cotu/k04_cay_neu.jpg',
            fallbackSrc: makeCoTuCardSvg(4, '#ef4444', 'cay_neu', 'CÂY NÊU THIÊNG')
        },
        {
            id: 'k05_tomb_stilt',
            order: 5,
            category: 'architecture',
            title: 'Nhà Mồ Tâm Linh & Nhà Sàn Gia Đình',
            subtitle: 'Hai không gian tách biệt trong bản làng',
            summary: 'Người Cơ Tu phân định rõ hai loại hình kiến trúc: Nhà mồ thuộc không gian tâm linh, đặt ở khu riêng để tưởng nhớ tổ tiên; còn Nhà sàn là nơi ở, sinh hoạt hằng ngày của từng gia đình.',
            sourceHint: 'Mini-game 3 (Sau Đêm 1) & Mini-game 4',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🏡',
            motifColor: '#a855f7',
            imageSrc: 'assets/cotu/k05_tomb_stilt.jpg',
            fallbackSrc: makeCoTuCardSvg(5, '#a855f7', 'tomb_stilt', 'NHÀ MỒ & NHÀ SÀN')
        },
        {
            id: 'k06_colors',
            order: 6,
            category: 'art_craft',
            title: 'Hai Màu Chủ Đạo: Chàm Đen & Đỏ',
            subtitle: 'Thường kèm trắng trong điêu khắc & thổ cẩm',
            summary: 'Mỹ thuật truyền thống Cơ Tu lấy hai màu chủ đạo là chàm đen và đỏ (thường kết hợp cùng màu trắng), hiện diện nổi bật trong điêu khắc gỗ, trang trí Nhà Gươl và dệt thổ cẩm.',
            sourceHint: 'Khung cửi Alăng (Buôn Làng) & Mini-game 1',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🎨',
            motifColor: '#dc2626',
            imageSrc: 'assets/cotu/k06_colors.jpg',
            fallbackSrc: makeCoTuCardSvg(6, '#dc2626', 'colors', 'CHÀM ĐEN • ĐỎ • TRẮNG')
        },
        {
            id: 'k07_totems',
            order: 7,
            category: 'art_craft',
            title: 'Linh Vật & Chạm Khắc Gỗ Cơ Tu',
            subtitle: 'Trâu 4 chân, Gà trống 2 chân, Trăn/rắn & Mặt nạ gỗ',
            summary: 'Trong điêu khắc gỗ Nhà Gươl, con trâu (loài 4 chân linh thiêng) và con gà trống (loài 2 chân) luôn được đặt ở vị trí trang trọng; ngoài ra còn có hình tượng trăn/rắn (loài không chân) và mặt nạ gỗ.',
            sourceHint: 'Bên trong Đại Nhà Gươl (4 Linh Vật) & Mini-game 1',
            rewardType: 'mora',
            rewardAmount: 40,
            rewardLabel: '+40 Mora',
            icon: '🐃',
            motifColor: '#f97316',
            imageSrc: 'assets/cotu/k07_totems.jpg',
            fallbackSrc: makeCoTuCardSvg(7, '#f97316', 'totems', 'LINH VẬT CHẠM KHẮC')
        },
        {
            id: 'k08_artifacts',
            order: 8,
            category: 'art_craft',
            title: 'Vật Phẩm & Đạo Cụ Truyền Thống',
            subtitle: 'Cồng chiêng, trống, khiên, giáo, gùi & chuỗi hạt cườm',
            summary: 'Hệ thống vật phẩm và đạo cụ đặc trưng của người Cơ Tu gồm cồng chiêng, trống, khiên, giáo, gùi mây tre đan và những chuỗi hạt cườm quý giá gắn bó với lễ hội và đời sống.',
            sourceHint: 'Quầy Nghệ Nhân A\'rất (Nhà Gươl) & Mini-game 4 Phase 2',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🛡️',
            motifColor: '#eab308',
            imageSrc: 'assets/cotu/k08_artifacts.jpg',
            fallbackSrc: makeCoTuCardSvg(8, '#eab308', 'artifacts', 'ĐẠO CỤ TRUYỀN THỐNG')
        },
        {
            id: 'k09_weaving',
            order: 9,
            category: 'art_craft',
            title: 'Nghề Dệt Thổ Cẩm & Trang Phục',
            subtitle: 'Bàn tay phụ nữ Cơ Tu & y phục nam nữ',
            summary: 'Nghề dệt thổ cẩm gắn bó với người phụ nữ Cơ Tu. Trang phục truyền thống của nam gồm khố và áo chui đầu; nữ mặc váy quấn và áo dệt hoa văn tinh xảo đính cườm.',
            sourceHint: 'Góc Khung Cửi Alăng (Buôn Làng)',
            rewardType: 'item',
            rewardItemKey: 'forestThread',
            rewardAmount: 1,
            bonusMora: 35,
            rewardLabel: '+35 Mora & +1 Sợi Chỉ Rừng',
            icon: '🧵',
            motifColor: '#ec4899',
            imageSrc: 'assets/cotu/k09_weaving.jpg',
            fallbackSrc: makeCoTuCardSvg(9, '#ec4899', 'weaving', 'DỆT THỔ CẨM')
        },
        {
            id: 'k10_carving_weaving',
            order: 10,
            category: 'art_craft',
            title: 'Đan Lát & Điêu Khắc Gỗ',
            subtitle: 'Nghề thủ công gắn liền với nam giới',
            summary: 'Nghề đan lát mây tre và điêu khắc gỗ gắn liền với bàn tay khéo léo của nam giới Cơ Tu, vừa phục vụ lao động đời sống hằng ngày vừa trang trí không gian tâm linh của làng.',
            sourceHint: 'Xưởng Za Răng (Buôn Làng) & Mini-game 1',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🧺',
            motifColor: '#d97706',
            imageSrc: 'assets/cotu/k10_carving_weaving.jpg',
            fallbackSrc: makeCoTuCardSvg(10, '#d97706', 'carving', 'ĐAN LÁT & ĐIÊU KHẮC')
        },
        {
            id: 'k11_economy',
            order: 11,
            category: 'life_future',
            title: 'Kinh Tế Truyền Thống Núi Rừng',
            subtitle: 'Nương rẫy, săn bắt, cá suối & lâm sản',
            summary: 'Kinh tế truyền thống của người Cơ Tu dựa vào làm nương rẫy (trồng lúa rẫy, ngô, sắn), kết hợp săn bắt, đánh bắt cá suối và hái lượm lâm sản tự nhiên.',
            sourceHint: 'Nương Rẫy Bác Clâu (Buôn Làng) & Mini-game 2',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🌾',
            motifColor: '#84cc16',
            imageSrc: 'assets/cotu/k11_economy.jpg',
            fallbackSrc: makeCoTuCardSvg(11, '#84cc16', 'economy', 'NƯƠNG RẪY • CÁ SUỐI')
        },
        {
            id: 'k12_tang_tung',
            order: 12,
            category: 'art_craft',
            title: 'Múa Tâng Tung Da Dá',
            subtitle: 'Di sản văn hóa phi vật thể quốc gia',
            summary: 'Múa Tâng tung da dá là Di sản văn hóa phi vật thể quốc gia của người Cơ Tu. Tâng tung là điệu của nam (mạnh mẽ, vươn cao, phóng khoáng cùng trống, chiêng, khiên, giáo); Da dá là điệu của nữ (thẳng hàng, nhịp đều, uyển chuyển).',
            sourceHint: 'Đêm Hội Buôn Làng & Mini-game 3',
            rewardType: 'mora',
            rewardAmount: 40,
            rewardLabel: '+40 Mora',
            icon: '💃',
            motifColor: '#f43f5e',
            imageSrc: 'assets/cotu/k12_tang_tung.jpg',
            fallbackSrc: makeCoTuCardSvg(12, '#f43f5e', 'dance', 'TÂNG TUNG DA DÁ')
        },
        {
            id: 'k13_noi_ly',
            order: 13,
            category: 'art_craft',
            title: 'Nghệ Thuật Nói Lý – Hát Lý',
            subtitle: 'Đối đáp kết nghĩa & truyền dạy đạo lý',
            summary: 'Nói lý – hát lý là hình thức đối đáp, giao tiếp giàu vần điệu của người Cơ Tu, giúp kết nghĩa giữa các làng, giải quyết bất đồng và truyền dạy đạo lý cho thế hệ sau.',
            sourceHint: 'Nhà Gươl (Đối đáp cùng Già Briu hậu MG3) & Mini-game 4',
            rewardType: 'mora',
            rewardAmount: 45,
            rewardLabel: '+45 Mora',
            icon: '🗣️',
            motifColor: '#38bdf8',
            imageSrc: 'assets/cotu/k13_noi_ly.jpg',
            fallbackSrc: makeCoTuCardSvg(13, '#38bdf8', 'noi_ly', 'NÓI LÝ • HÁT LÝ')
        },
        {
            id: 'k14_festivals',
            order: 14,
            category: 'belief_law',
            title: 'Các Lễ Hội Tiêu Biểu Cơ Tu',
            subtitle: 'Mừng lúa mới, dựng nhà Gươl mới & ăn thề kết nghĩa',
            summary: 'Ba lễ hội tiêu biểu giàu bản sắc của đồng bào Cơ Tu gồm: lễ mừng lúa mới, lễ dựng nhà Gươl mới và lễ ăn thề kết nghĩa anh em giữa các buôn làng.',
            sourceHint: 'Lễ Hội Mừng Lúa Mới (Buôn Làng) & Mini-game 3',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🔥',
            motifColor: '#fb923c',
            imageSrc: 'assets/cotu/k14_festivals.jpg',
            fallbackSrc: makeCoTuCardSvg(14, '#fb923c', 'festivals', 'LỄ HỘI BUÔN LÀNG')
        },
        {
            id: 'k15_ruou_can',
            order: 15,
            category: 'belief_law',
            title: 'Nghi Thức Mời Rượu Cần',
            subtitle: 'Hiếu khách, bình đẳng & gắn kết cộng đồng',
            summary: 'Nghi thức mời rượu cần dùng cần trúc hút rượu ủ trong ché đất, thể hiện sâu sắc tấm lòng hiếu khách, sự bình đẳng và tinh thần gắn kết cộng đồng trong lễ hội hay tiếp khách.',
            sourceHint: 'Ché Rượu Cần (Bên trong Đại Nhà Gươl)',
            rewardType: 'item',
            rewardItemKey: 'taVatBrew',
            rewardAmount: 1,
            bonusMora: 30,
            rewardLabel: '+1 Bình Rượu Tà Vạt & +30 Mora',
            icon: '🏺',
            motifColor: '#d97706',
            imageSrc: 'assets/cotu/k15_ruou_can.jpg',
            fallbackSrc: makeCoTuCardSvg(15, '#d97706', 'ruou_can', 'NGHI THỨC RƯỢU CẦN')
        },
        {
            id: 'k16_music',
            order: 16,
            category: 'art_craft',
            title: 'Âm Nhạc & Nhạc Cụ Truyền Thống',
            subtitle: 'Cồng chiêng, trống da, sáo trúc, đàn môi & kèn tre nứa',
            summary: 'Âm nhạc Cơ Tu phong phú với cồng chiêng, trống da, sáo trúc, đàn môi và các loại kèn, nhạc cụ tre nứa vang lên rộn ràng trong nghi lễ, sinh hoạt và giao lưu cộng đồng.',
            sourceHint: 'Dàn Nhạc Cụ Đại Nhà Gươl ([E]) & Mini-game 2',
            rewardType: 'mora',
            rewardAmount: 40,
            rewardLabel: '+40 Mora',
            icon: '🥁',
            motifColor: '#f59e0b',
            imageSrc: 'assets/cotu/k16_music.jpg',
            fallbackSrc: makeCoTuCardSvg(16, '#f59e0b', 'music', 'CHIÊNG • TRỐNG • SÁO')
        },
        {
            id: 'k17_animism',
            order: 17,
            category: 'belief_law',
            title: 'Tín Ngưỡng Vạn Vật Hữu Linh',
            subtitle: 'Kính trọng tự nhiên & tiết chế khi khai thác',
            summary: 'Theo tín ngưỡng vạn vật hữu linh của người Cơ Tu, mọi sự vật như núi, rừng, suối, đá, cây cổ thụ đều có linh hồn, đòi hỏi con người ứng xử kính trọng và tiết chế khi khai thác.',
            sourceHint: 'Chương 0 (Suối & Cổ Thụ 35m) & Mini-game 4',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🌿',
            motifColor: '#10b981',
            imageSrc: 'assets/cotu/k17_animism.jpg',
            fallbackSrc: makeCoTuCardSvg(17, '#10b981', 'animism', 'VẠN VẬT HỮU LINH')
        },
        {
            id: 'k18_forest_law',
            order: 18,
            category: 'belief_law',
            title: 'Kiêng Kỵ & Luật Tục Bảo Vệ Rừng',
            subtitle: 'Giữ rừng đầu nguồn & nguồn nước sạch của làng',
            summary: 'Luật tục Cơ Tu quy ước nghiêm ngặt: cấm chặt phá rừng đầu nguồn, săn bắt bừa bãi hay làm ô nhiễm nguồn nước; người vi phạm sẽ bị cộng đồng xử phạt hoặc gánh hậu quả tâm linh.',
            sourceHint: 'Mini-game 3 (Sau Đêm 1) & Mini-game 2',
            rewardType: 'mora',
            rewardAmount: 40,
            rewardLabel: '+40 Mora',
            icon: '⚖️',
            motifColor: '#14b8a6',
            imageSrc: 'assets/cotu/k18_forest_law.jpg',
            fallbackSrc: makeCoTuCardSvg(18, '#14b8a6', 'forest_law', 'LUẬT TỤC BẢO VỆ RỪNG')
        },
        {
            id: 'k19_village_layout',
            order: 19,
            category: 'architecture',
            title: 'Cấu Trúc Làng Truyền Thống',
            subtitle: 'Quanh Nhà Gươl, ranh giới, bến nước & rừng thiêng',
            summary: 'Làng Cơ Tu truyền thống sắp xếp quây quần quanh Nhà Gươl ở trung tâm, có ranh giới làng, bến nước đầu nguồn, khu rừng thiêng và những lối đi riêng biệt.',
            sourceHint: 'Bến Nước & Cổng Ranh Giới (Buôn Làng) & Mini-game 2',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '🗺️',
            motifColor: '#06b6d4',
            imageSrc: 'assets/cotu/k19_village_layout.jpg',
            fallbackSrc: makeCoTuCardSvg(19, '#06b6d4', 'village_layout', 'CẤU TRÚC BUÔN LÀNG')
        },
        {
            id: 'k20_cuisine',
            order: 20,
            category: 'life_future',
            title: 'Ẩm Thực Núi Rừng Cơ Tu',
            subtitle: 'Cơm lam, thịt hun khói, măng, cá suối & tiêu/ớt rừng',
            summary: 'Ẩm thực núi rừng Cơ Tu gồm cơm lam, thịt nướng hoặc hun khói, rau rừng, măng, cá suối và các gia vị rừng đặc trưng (như tiêu rừng, ớt rừng), gắn liền với mùa vụ và nương rẫy.',
            sourceHint: 'Mini-game 3 (Sau Đêm 2) & Mini-game 2',
            rewardType: 'item',
            rewardItemKey: 'stickyRiceTreat',
            rewardAmount: 1,
            bonusMora: 30,
            rewardLabel: '+1 Cơm Lam Nếp Nương & +30 Mora',
            icon: '🎍',
            motifColor: '#65a30d',
            imageSrc: 'assets/cotu/k20_cuisine.jpg',
            fallbackSrc: makeCoTuCardSvg(20, '#65a30d', 'cuisine', 'ẨM THỰC NÚI RỪNG')
        },
        {
            id: 'k21_clans_names',
            order: 21,
            category: 'life_future',
            title: 'Hệ Thống Họ Tộc & Tên Gọi',
            subtitle: 'Gốc gác dòng họ & mối quan hệ huyết thống',
            summary: 'Tên gọi của người Cơ Tu thường gắn với họ tộc (Alăng, Briu, Bh\'ling, Clâu, A\'rất...) hoặc đặc điểm sinh trưởng, qua đó thể hiện gốc gác dòng họ và mối quan hệ huyết thống.',
            sourceHint: 'Đối thoại Già Làng Briu (Buôn Làng)',
            rewardType: 'mora',
            rewardAmount: 30,
            rewardLabel: '+30 Mora',
            icon: '🌳',
            motifColor: '#f59e0b',
            imageSrc: 'assets/cotu/k21_clans_names.jpg',
            fallbackSrc: makeCoTuCardSvg(21, '#f59e0b', 'clans', 'HỌ TỘC & TÊN GỌI')
        },
        {
            id: 'k22_folktales',
            order: 22,
            category: 'belief_law',
            title: 'Truyện Cổ & Truyền Thuyết Dân Gian',
            subtitle: 'Tổ tiên, sự tích Nhà Gươl & bài học đạo đức',
            summary: 'Truyện cổ và truyền thuyết dân gian Cơ Tu kể về nguồn gốc tổ tiên, sự tích Nhà Gươl, các loài vật và gửi gắm bài học đạo đức cùng lòng dũng cảm.',
            sourceHint: 'Mini-game 3 (Thợ săn Bh\'ling) & Mini-game 4 Phase 2 (Bia cổ)',
            rewardType: 'mora',
            rewardAmount: 35,
            rewardLabel: '+35 Mora',
            icon: '📜',
            motifColor: '#8b5cf6',
            imageSrc: 'assets/cotu/k22_folktales.jpg',
            fallbackSrc: makeCoTuCardSvg(22, '#8b5cf6', 'folktales', 'TRUYỆN CỔ CƠ TU')
        },
        {
            id: 'k23_folk_games',
            order: 23,
            category: 'life_future',
            title: 'Trò Chơi & Sinh Hoạt Dân Gian',
            subtitle: 'Bắn nỏ, đẩy gậy, kéo co & múa hát giao duyên',
            summary: 'Các dịp hội làng Cơ Tu rộn ràng với những trò chơi và sinh hoạt dân gian truyền thống như bắn nỏ, đẩy gậy, kéo co và múa hát giao duyên.',
            sourceHint: 'Sân Trò Chơi Dân Gian (Buôn Làng) & Mini-game 3',
            rewardType: 'mora',
            rewardAmount: 40,
            rewardLabel: '+40 Mora',
            icon: '🏹',
            motifColor: '#ef4444',
            imageSrc: 'assets/cotu/k23_folk_games.jpg',
            fallbackSrc: makeCoTuCardSvg(23, '#ef4444', 'folk_games', 'BẮN NỎ • ĐẨY GẬY • KÉO CO')
        },
        {
            id: 'k24_preservation',
            order: 24,
            category: 'life_future',
            title: 'Thay Đổi Hiện Đại & Bảo Tồn Di Sản',
            subtitle: 'Giao lưu miền xuôi, du lịch cộng đồng & giữ gìn bản sắc',
            summary: 'Ngày nay, người Cơ Tu giao lưu văn hóa với miền xuôi, tiếp cận giáo dục và du lịch cộng đồng, đồng thời nỗ lực giữ gìn tiếng nói, nghề dệt, kiến trúc Nhà Gươl và lễ hội truyền thống.',
            sourceHint: 'Màn kết Final Boss & Buôn Làng Hậu Chiến',
            rewardType: 'mora',
            rewardAmount: 100,
            rewardLabel: '+100 Mora & Danh hiệu Người Giữ Lửa',
            icon: '🏅',
            motifColor: '#fbbf24',
            imageSrc: 'assets/cotu/k24_preservation.jpg',
            fallbackSrc: makeCoTuCardSvg(24, '#fbbf24', 'preservation', 'BẢO TỒN DI SẢN CƠ TU')
        }
    ];

    // =========================================================================
    // 24-QUESTION QUIZ BANK (1-TO-1 WITH COTU_CODEX_DATA)
    // =========================================================================
    window.COTU_QUIZ_BANK = [
        {
            id: 'q01', topicId: 'k01_origin', bossPhaseHint: 1,
            question: 'Người Cơ Tu cư trú chủ yếu ở khu vực nào và thuộc ngữ hệ nào?',
            options: [
                'Dãy Trường Sơn (Quảng Nam, TP. Huế, một phần TP. Đà Nẵng, biên giới Lào) — ngữ hệ Nam Á (nhóm Môn - Khmer)',
                'Vùng đồng bằng sông Cửu Long — ngữ hệ Nam Đảo',
                'Vùng núi cao Tây Bắc — ngữ hệ Hán - Tạng'
            ],
            correctIndex: 0,
            explanation: 'Cơ Tu là 1 trong 54 dân tộc Việt Nam, cư trú dọc Trường Sơn và thuộc ngữ hệ Nam Á (nhóm Môn - Khmer).'
        },
        {
            id: 'q02', topicId: 'k02_guol_meaning', bossPhaseHint: 1,
            question: 'Trong văn hóa Cơ Tu, ngôi nhà "Gươl" (hay "Gươi") có ý nghĩa và chức năng gì?',
            options: [
                'Nghĩa là công cộng, cộng đồng — nơi hội họp, bàn việc làng, lễ hội, tiếp khách, cất báu vật & sinh hoạt của nam giới',
                'Chỉ là kho chứa thóc riêng của trưởng họ',
                'Là căn lều tạm dựng ngoài nương rẫy vào mùa gặt'
            ],
            correctIndex: 0,
            explanation: 'Gươl/Gươi nghĩa là công cộng, cộng đồng — trái tim sinh hoạt chung của cả buôn làng Cơ Tu.'
        },
        {
            id: 'q03', topicId: 'k03_guol_pillars', bossPhaseHint: 1,
            question: 'Kết cấu cột truyền thống bên trong Đại Nhà Gươl gồm những gì?',
            options: [
                '1 cột cái ở chính giữa (tượng trưng cho sự đoàn kết) và 8 cột con xung quanh',
                '2 cột cái song song và 4 cột con ở bốn góc',
                'Chỉ dựng bằng tường đá không cần cột gỗ'
            ],
            correctIndex: 0,
            explanation: 'Nhà Gươl có 1 cột cái trung tâm biểu trưng cho tinh thần đoàn kết và 8 cột con xung quanh.'
        },
        {
            id: 'q04', topicId: 'k04_cay_neu', bossPhaseHint: 2,
            question: 'Cây Nêu dựng trước sân Nhà Gươl trong các dịp lễ lớn mang ý nghĩa gì?',
            options: [
                'Kết nối con người với thần linh và tổ tiên',
                'Dùng làm cột đo mực nước lũ sông Tranh',
                'Chỉ dùng để treo đèn báo hiệu giờ đi ngủ'
            ],
            correctIndex: 0,
            explanation: 'Cây Nêu trước sân Nhà Gươl là cầu nối thiêng liêng giữa con người với thần linh và tổ tiên.'
        },
        {
            id: 'q05', topicId: 'k05_tomb_stilt', bossPhaseHint: 3,
            question: 'Sự khác biệt giữa Nhà mồ và Nhà sàn trong không gian buôn làng Cơ Tu là gì?',
            options: [
                'Nhà mồ thuộc không gian tâm linh; Nhà sàn là nơi ở của từng gia đình',
                'Nhà mồ là nơi tiếp khách quý; Nhà sàn dùng để chôn cất',
                'Hai tên gọi khác nhau của cùng một kiểu nhà họp làng'
            ],
            correctIndex: 0,
            explanation: 'Nhà mồ gắn với không gian tâm linh tách biệt, còn Nhà sàn là nơi cư trú của từng gia đình.'
        },
        {
            id: 'q06', topicId: 'k06_colors', bossPhaseHint: 1,
            question: 'Hai màu sắc chủ đạo (thường kèm trắng) trong điêu khắc, trang trí và dệt thổ cẩm Cơ Tu là gì?',
            options: [
                'Chàm đen và đỏ (thường kèm trắng)',
                'Xanh lam và tím nhạt',
                'Vàng chanh và xanh lục'
            ],
            correctIndex: 0,
            explanation: 'Hai sắc chủ đạo Chàm đen và Đỏ (thường kèm Trắng) tạo nên dấu ấn đặc trưng của nghệ thuật Cơ Tu.'
        },
        {
            id: 'q07', topicId: 'k07_totems', bossPhaseHint: 1,
            question: 'Những linh vật & hình tượng chạm khắc gỗ tiêu biểu trong Nhà Gươl Cơ Tu gồm những gì?',
            options: [
                'Con trâu (4 chân linh thiêng) và gà trống (2 chân trang trọng), cùng trăn/rắn (không chân) và mặt nạ gỗ',
                'Chỉ có hình tượng rồng và phượng bằng đá hoa cương',
                'Hình tượng voi biển và sư tử đá'
            ],
            correctIndex: 0,
            explanation: 'Trâu (4 chân), gà trống (2 chân), trăn/rắn (không chân) và mặt nạ gỗ là những chạm khắc tiêu biểu.'
        },
        {
            id: 'q08', topicId: 'k08_artifacts', bossPhaseHint: 3,
            question: 'Nhóm vật phẩm và đạo cụ truyền thống nào gắn liền với đời sống người Cơ Tu?',
            options: [
                'Cồng chiêng, trống, khiên, giáo, gùi mây tre và chuỗi hạt cườm',
                'Áo giáp sắt, trường kiếm và la bàn đồng',
                'Đàn tranh, nón quai thao và trống cơm'
            ],
            correctIndex: 0,
            explanation: 'Cồng chiêng, trống, khiên, giáo, gùi mây tre và chuỗi hạt cườm là vật phẩm gắn bó với đời sống Cơ Tu.'
        },
        {
            id: 'q09', topicId: 'k09_weaving', bossPhaseHint: 1,
            question: 'Nghề dệt thổ cẩm Cơ Tu gắn với ai và trang phục truyền thống nam – nữ như thế nào?',
            options: [
                'Gắn với phụ nữ; nam mặc khố và áo chui đầu, nữ mặc váy quấn và áo dệt hoa văn',
                'Gắn với nam giới; nam nữ đều mặc áo dài cổ đứng',
                'Chỉ dùng vỏ cây đập dập chứ không dệt sợi'
            ],
            correctIndex: 0,
            explanation: 'Phụ nữ Cơ Tu gìn giữ nghề dệt thổ cẩm; nam mặc khố + áo chui đầu, nữ mặc váy quấn + áo dệt hoa văn.'
        },
        {
            id: 'q10', topicId: 'k10_carving_weaving', bossPhaseHint: 1,
            question: 'Nghề đan lát mây tre và điêu khắc gỗ truyền thống ở buôn làng Cơ Tu gắn với ai?',
            options: [
                'Gắn với nam giới, phục vụ đời sống và trang trí tâm linh',
                'Chỉ dành cho trẻ em dưới 10 tuổi',
                'Thuê thợ miền biển lên làm vào dịp cuối năm'
            ],
            correctIndex: 0,
            explanation: 'Đan lát và điêu khắc gỗ là nghề truyền thống của nam giới Cơ Tu, vừa hữu dụng vừa mang ý nghĩa tâm linh.'
        },
        {
            id: 'q11', topicId: 'k11_economy', bossPhaseHint: 2,
            question: 'Hoạt động kinh tế truyền thống của người Cơ Tu bao gồm những gì?',
            options: [
                'Làm nương rẫy (lúa rẫy, ngô, sắn), săn bắt, đánh bắt cá suối và hái lượm lâm sản',
                'Đánh bắt cá biển xa bờ và nuôi ngọc trai',
                'Khai thác than đá công nghiệp'
            ],
            correctIndex: 0,
            explanation: 'Kinh tế truyền thống Cơ Tu gắn với nương rẫy lúa rẫy–ngô–sắn, săn bắt, cá suối và hái lượm lâm sản.'
        },
        {
            id: 'q12', topicId: 'k12_tang_tung', bossPhaseHint: 2,
            question: 'Trong điệu múa di sản Tâng tung da dá, phần của nam và nữ khác nhau thế nào?',
            options: [
                'Nam múa Tâng tung mạnh mẽ, vươn cao, phóng khoáng cùng trống, chiêng, khiên, giáo; nữ múa Da dá thẳng hàng, nhịp đều, uyển chuyển',
                'Nam và nữ đều ngồi yên một chỗ vỗ tay theo nhịp trống',
                'Chỉ có nữ giới cầm giáo và khiên nhảy vòng tròn'
            ],
            correctIndex: 0,
            explanation: 'Tâng tung da dá là Di sản phi vật thể quốc gia: nam Tâng tung mạnh mẽ phóng khoáng, nữ Da dá thẳng hàng uyển chuyển.'
        },
        {
            id: 'q13', topicId: 'k13_noi_ly', bossPhaseHint: 3,
            question: 'Vai trò chính của nghệ thuật "Nói lý – hát lý" trong cộng đồng Cơ Tu là gì?',
            options: [
                'Đối đáp, giao tiếp, giúp kết nghĩa giữa các làng và truyền dạy đạo lý',
                'Dùng để ghi chép sổ sách buôn bán bằng chữ số',
                'Chỉ dùng trong các cuộc thi chạy đua đường dài'
            ],
            correctIndex: 0,
            explanation: 'Nói lý – hát lý là hình thức đối đáp giàu tính triết lý giúp kết nghĩa buôn làng và truyền dạy đạo lý.'
        },
        {
            id: 'q14', topicId: 'k14_festivals', bossPhaseHint: 2,
            question: 'Những lễ hội nào được xem là tiêu biểu nhất của người Cơ Tu?',
            options: [
                'Lễ mừng lúa mới, lễ dựng nhà Gươl mới và lễ ăn thề kết nghĩa anh em',
                'Lễ hội đua thuyền buồm và lễ cầu ngư ngoài khơi',
                'Lễ hội đèn lồng phố thị'
            ],
            correctIndex: 0,
            explanation: 'Lễ mừng lúa mới, lễ dựng nhà Gươl mới và lễ ăn thề kết nghĩa anh em là ba đại lễ tiêu biểu của người Cơ Tu.'
        },
        {
            id: 'q15', topicId: 'k15_ruou_can', bossPhaseHint: 2,
            question: 'Nghi thức mời rượu cần bằng cần hút từ ché rượu thể hiện giá trị văn hóa nào?',
            options: [
                'Sự hiếu khách, bình đẳng và gắn kết cộng đồng',
                'Sự phân biệt thứ bậc giàu nghèo trong bữa tiệc',
                'Chỉ uống một mình trong im lặng'
            ],
            correctIndex: 0,
            explanation: 'Cùng nâng cần hút rượu cần quanh ché thể hiện lòng hiếu khách, bình đẳng và tình đoàn kết cộng đồng.'
        },
        {
            id: 'q16', topicId: 'k16_music', bossPhaseHint: 2,
            question: 'Dàn nhạc cụ truyền thống đặc trưng của người Cơ Tu gồm những loại nào?',
            options: [
                'Cồng chiêng, trống da, sáo trúc, đàn môi và các loại kèn/nhạc cụ tre nứa',
                'Đàn piano, vĩ cầm và kèn đồng phương Tây',
                'Đàn nguyệt, đàn bầu và sáo trúc cung đình'
            ],
            correctIndex: 0,
            explanation: 'Âm nhạc Cơ Tu gắn liền với cồng chiêng, trống da, sáo trúc, đàn môi và nhạc cụ tre nứa.'
        },
        {
            id: 'q17', topicId: 'k17_animism', bossPhaseHint: 3,
            question: 'Tín ngưỡng vạn vật hữu linh dạy người Cơ Tu ứng xử với thiên nhiên ra sao?',
            options: [
                'Tin núi, rừng, suối, đá, cây cổ thụ đều có linh hồn nên phải kính trọng và tiết chế khi khai thác',
                'Coi rừng núi là vô tri nên có thể khai thác tùy tiện',
                'Cấm hoàn toàn việc bước chân vào rừng dù để hái lá thuốc'
            ],
            correctIndex: 0,
            explanation: 'Vạn vật hữu linh nhắc nhở con người tôn trọng linh hồn của núi, rừng, suối, đá, cây cổ thụ và khai thác tiết chế.'
        },
        {
            id: 'q18', topicId: 'k18_forest_law', bossPhaseHint: 2,
            question: 'Luật tục và điều kiêng kỵ bảo vệ rừng của người Cơ Tu nghiêm cấm hành vi nào?',
            options: [
                'Cấm chặt phá rừng đầu nguồn, săn bắt bừa bãi hay làm ô nhiễm nguồn nước',
                'Cấm trồng thêm cây xanh quanh ranh giới làng',
                'Cấm dọn dẹp rác quanh bến nước'
            ],
            correctIndex: 0,
            explanation: 'Luật tục cấm chặt phá rừng đầu nguồn, săn bắt bừa bãi, làm bẩn nguồn nước; ai vi phạm sẽ bị xử phạt hoặc gánh hậu quả tâm linh.'
        },
        {
            id: 'q19', topicId: 'k19_village_layout', bossPhaseHint: 2,
            question: 'Không gian buôn làng Cơ Tu truyền thống được bố trí như thế nào?',
            options: [
                'Sắp xếp quanh Nhà Gươl, có ranh giới làng, bến nước, khu rừng thiêng và lối đi riêng biệt',
                'Xếp thành một hàng dọc bên đường cao tốc không có trung tâm',
                'Đặt bến nước sinh hoạt chung bên trong khu Nhà mồ'
            ],
            correctIndex: 0,
            explanation: 'Làng Cơ Tu quy tụ quanh Nhà Gươl, phân rõ ranh giới, bến nước, rừng thiêng và lối đi riêng.'
        },
        {
            id: 'q20', topicId: 'k20_cuisine', bossPhaseHint: 3,
            question: 'Những món ăn và gia vị nào đặc trưng cho ẩm thực núi rừng Cơ Tu?',
            options: [
                'Cơm lam, thịt nướng/hun khói, rau rừng, măng, cá suối và gia vị rừng (tiêu rừng, ớt rừng)',
                'Bánh chưng, nem rán và nước mắm cá biển',
                'Bánh mì bơ sữa và phô mai ủ lạnh'
            ],
            correctIndex: 0,
            explanation: 'Ẩm thực Cơ Tu nổi tiếng với cơm lam, thịt nướng/hun khói, rau rừng, măng, cá suối cùng tiêu rừng, ớt rừng.'
        },
        {
            id: 'q21', topicId: 'k21_clans_names', bossPhaseHint: 3,
            question: 'Hệ thống họ tộc và cách đặt tên của người Cơ Tu thể hiện điều gì?',
            options: [
                'Tên thường gắn với họ tộc hoặc đặc điểm sinh trưởng, thể hiện gốc gác dòng họ và mối quan hệ huyết thống',
                'Tên được bốc thăm ngẫu nhiên theo tên các loài hoa biển',
                'Mọi người trong làng đều bỏ họ để dùng mã số'
            ],
            correctIndex: 0,
            explanation: 'Tên người Cơ Tu gắn với họ tộc (Alăng, Briu, Bh\'ling, Clâu...) hoặc đặc điểm sinh trưởng để lưu giữ gốc gác huyết thống.'
        },
        {
            id: 'q22', topicId: 'k22_folktales', bossPhaseHint: 3,
            question: 'Truyện cổ và truyền thuyết dân gian Cơ Tu thường kể về nội dung nào?',
            options: [
                'Nguồn gốc tổ tiên, sự tích Nhà Gươl, loài vật và bài học đạo đức, lòng dũng cảm',
                'Kỹ thuật chế tạo tàu thủy vượt đại dương',
                'Lịch sử các triều đại phong kiến phương Bắc'
            ],
            correctIndex: 0,
            explanation: 'Truyện cổ Cơ Tu lưu truyền ký ức về tổ tiên, sự tích Nhà Gươl, loài vật cùng bài học đạo đức và lòng dũng cảm.'
        },
        {
            id: 'q23', topicId: 'k23_folk_games', bossPhaseHint: 2,
            question: 'Trong các dịp hội làng Cơ Tu thường diễn ra những trò chơi và sinh hoạt dân gian nào?',
            options: [
                'Bắn nỏ, đẩy gậy, kéo co và múa hát giao duyên',
                'Đua xe đạp địa hình và lướt ván sóng',
                'Cờ vua quốc tế và đánh golf'
            ],
            correctIndex: 0,
            explanation: 'Bắn nỏ, đẩy gậy, kéo co và múa hát giao duyên là những sinh hoạt sôi nổi trong hội làng Cơ Tu.'
        },
        {
            id: 'q24', topicId: 'k24_preservation', bossPhaseHint: 3,
            question: 'Trong bối cảnh hiện đại, cộng đồng Cơ Tu bảo tồn và phát huy bản sắc bằng cách nào?',
            options: [
                'Giao lưu văn hóa với miền xuôi, phát triển giáo dục & du lịch cộng đồng, đồng thời giữ gìn tiếng nói, nghề dệt, kiến trúc và lễ hội',
                'Phá bỏ Nhà Gươl và ngừng truyền dạy tiếng nói Cơ Tu',
                'Ngừng hoàn toàn mọi giao lưu với thế giới bên ngoài'
            ],
            correctIndex: 0,
            explanation: 'Phát triển bền vững là vừa mở rộng giao lưu giáo dục, du lịch cộng đồng, vừa giữ vững tiếng nói, nghề dệt, Nhà Gươl và lễ hội.'
        }
    ];

    // =========================================================================
    // GAMESYNC CODEX & QUIZ API
    // =========================================================================
    function playCodexChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            const notes = [392.00, 440.00, 523.25, 659.25, 783.99];
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.055);
                gain.gain.setValueAtTime(0.08, now + idx * 0.055);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.32);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.055);
                osc.stop(now + idx * 0.055 + 0.35);
            });
        } catch (e) { }
    }

    function showCodexToast(title, detail) {
        try {
            if (!document.body) return;
            let toast = document.getElementById('codexNotificationToast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'codexNotificationToast';
                toast.style.cssText = [
                    'position: fixed',
                    'top: 20px',
                    'left: 50%',
                    'transform: translateX(-50%) translateY(-18px)',
                    'z-index: 99990',
                    'background: linear-gradient(160deg, rgba(36, 22, 14, 0.97) 0%, rgba(18, 11, 8, 0.98) 100%)',
                    'border: 1.5px solid rgba(217, 159, 67, 0.78)',
                    'border-top: 4px solid #b91c1c',
                    'box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65), 0 0 24px rgba(245, 158, 11, 0.25)',
                    'color: #fef3c7',
                    'padding: 10px 22px',
                    'border-radius: 14px',
                    'font-family: "Noto Sans", system-ui, sans-serif',
                    'text-align: center',
                    'cursor: pointer',
                    'max-width: 92vw',
                    'opacity: 0',
                    'transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                ].join(';');
                toast.addEventListener('click', function () {
                    if (window.CulturalCodexUI) window.CulturalCodexUI.open();
                });
                document.body.appendChild(toast);
            }
            toast.innerHTML = `<div style="font-size:13px;font-weight:800;color:#fbbf24;letter-spacing:0.3px;">${title || ''}</div>` +
                (detail ? `<div style="font-size:12px;color:#e2e8f0;margin-top:3px;">${detail}</div>` : '');
            requestAnimationFrame(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateX(-50%) translateY(0)';
            });
            if (toast._hideTimeout) clearTimeout(toast._hideTimeout);
            toast._hideTimeout = setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(-50%) translateY(-18px)';
            }, 3800);
        } catch (e) { }
    }

    GameSync.getCodexEntry = function (id) {
        return (window.COTU_CODEX_DATA || []).find(item => item.id === id) || null;
    };

    GameSync.getCodexStats = function () {
        const list = window.COTU_CODEX_DATA || [];
        const st = this.load();
        const unlocked = (st.codex && st.codex.unlocked) ? st.codex.unlocked : {};
        const claimed = (st.codex && st.codex.claimed) ? st.codex.claimed : {};
        let unlockedCount = 0;
        let claimedCount = 0;
        let unclaimedCount = 0;
        for (let i = 0; i < list.length; i++) {
            const id = list[i].id;
            if (unlocked[id]) {
                unlockedCount++;
                if (claimed[id]) claimedCount++;
                else unclaimedCount++;
            }
        }
        return {
            total: list.length,
            unlockedCount: unlockedCount,
            claimedCount: claimedCount,
            unclaimedCount: unclaimedCount,
            isAllUnlocked: unlockedCount >= list.length,
            isComplete: claimedCount >= list.length
        };
    };

    GameSync.unlockCodex = function (id, opts) {
        const entry = this.getCodexEntry(id);
        if (!entry) return false;
        const st = this.load();
        if (!st.codex) st.codex = { unlocked: {}, claimed: {}, lastUnlockedId: null };
        if (!st.codex.unlocked) st.codex.unlocked = {};
        if (!st.codex.claimed) st.codex.claimed = {};
        if (st.codex.unlocked[id]) return false;

        st.codex.unlocked[id] = true;
        st.codex.lastUnlockedId = id;
        this.save(st);

        if (!(opts && opts.silent)) {
            playCodexChime();
            showCodexToast(
                `📖 Kiến thức mới #${entry.order}: ${entry.title}`,
                `Mở Sổ Tay [C] để xem nội dung & nhận quà (${entry.rewardLabel})!`
            );
        }
        if (window.CulturalCodexUI && typeof window.CulturalCodexUI.refresh === 'function') {
            window.CulturalCodexUI.refresh();
        }
        return true;
    };

    GameSync.claimCodex = function (id) {
        const entry = this.getCodexEntry(id);
        if (!entry) return { ok: false, reason: 'invalid_id' };
        const st = this.load();
        if (!st.codex) st.codex = { unlocked: {}, claimed: {}, lastUnlockedId: null };
        if (!st.codex.unlocked || !st.codex.unlocked[id]) return { ok: false, reason: 'locked' };
        if (st.codex.claimed && st.codex.claimed[id]) return { ok: false, reason: 'already_claimed' };

        if (!st.codex.claimed) st.codex.claimed = {};
        st.codex.claimed[id] = true;

        if (entry.rewardType === 'mora') {
            st.mora = (Number(st.mora) || 0) + (Number(entry.rewardAmount) || 0);
        } else if (entry.rewardType === 'item' && entry.rewardItemKey) {
            if (!st.inventory) st.inventory = {};
            const k = entry.rewardItemKey;
            if (typeof st.inventory[k] === 'boolean') {
                st.inventory[k] = true;
            } else {
                st.inventory[k] = (Number(st.inventory[k]) || 0) + (Number(entry.rewardAmount) || 1);
            }
            if (entry.bonusMora) {
                st.mora = (Number(st.mora) || 0) + Number(entry.bonusMora);
            }
        }
        this.save(st);

        playCodexChime();
        showCodexToast(`🎁 Đã nhận quà tri thức #${entry.order}!`, `${entry.title}: ${entry.rewardLabel}`);

        if (typeof window.syncFromGameSync === 'function') window.syncFromGameSync();
        if (typeof window.updateStatsUI === 'function') window.updateStatsUI();
        if (typeof window.onCodexClaimReward === 'function') window.onCodexClaimReward(entry, st);
        if (window.CulturalCodexUI && typeof window.CulturalCodexUI.refresh === 'function') {
            window.CulturalCodexUI.refresh();
        }
        return { ok: true, entry: entry, state: st };
    };

    GameSync.getLearnedQuizQuestions = function (phaseHint, excludeTopicIds) {
        const bank = window.COTU_QUIZ_BANK || [];
        const st = this.load();
        const unlocked = (st.codex && st.codex.unlocked) ? st.codex.unlocked : {};
        const exSet = new Set(Array.isArray(excludeTopicIds) ? excludeTopicIds : []);

        const learnedMatching = [];
        const learnedOther = [];
        const fallbackMatching = [];
        const fallbackOther = [];

        for (let i = 0; i < bank.length; i++) {
            const q = bank[i];
            if (exSet.has(q.topicId)) continue;
            const isUnlocked = !!unlocked[q.topicId];
            const isMatch = (phaseHint == null || q.bossPhaseHint === phaseHint);
            if (isUnlocked) {
                if (isMatch) learnedMatching.push(q);
                else learnedOther.push(q);
            } else {
                if (isMatch) fallbackMatching.push(q);
                else fallbackOther.push(q);
            }
        }

        if (learnedMatching.length > 0 || learnedOther.length > 0) {
            return learnedMatching.concat(learnedOther);
        }
        if (fallbackMatching.length > 0 || fallbackOther.length > 0) {
            return fallbackMatching.concat(fallbackOther);
        }
        return bank.slice();
    };

    GameSync.pickQuizForPhase = function (phaseNum, excludeTopicIds) {
        const bank = window.COTU_QUIZ_BANK || [];
        if (bank.length === 0) return null;
        const st = this.load();
        const unlocked = (st.codex && st.codex.unlocked) ? st.codex.unlocked : {};
        const exSet = new Set(Array.isArray(excludeTopicIds) ? excludeTopicIds : []);

        const tier1 = bank.filter(q => !exSet.has(q.topicId) && unlocked[q.topicId] && q.bossPhaseHint === phaseNum);
        const tier2 = bank.filter(q => !exSet.has(q.topicId) && unlocked[q.topicId]);
        const tier3 = bank.filter(q => !exSet.has(q.topicId) && q.bossPhaseHint === phaseNum);
        const tier4 = bank.filter(q => !exSet.has(q.topicId));

        const pool = tier1.length ? tier1 : (tier2.length ? tier2 : (tier3.length ? tier3 : (tier4.length ? tier4 : bank)));
        return pool[Math.floor(Math.random() * pool.length)];
    };

    // =========================================================================
    // CULTURAL CODEX UI ([C] HERITAGE HANDBOOK - LUXURY CO TU BROCADE THEME)
    // =========================================================================
    const CODEX_CATEGORIES = [
        { key: 'all', label: 'Tất Cả' },
        { key: 'architecture', label: '🏛️ Kiến Trúc & Làng' },
        { key: 'art_craft', label: '🎨 Nghệ Thuật & Nghề' },
        { key: 'belief_law', label: '🌿 Tín Ngưỡng & Luật Tục' },
        { key: 'life_future', label: '🔥 Đời Sống & Bảo Tồn' }
    ];

    const CulturalCodexUI = {
        _mounted: false,
        _open: false,
        _activeTab: 'all',
        _selectedCodexId: null,
        _navOrder: [],
        _visibilityTimer: null,

        _escapeHtml: function (str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        },

        _isBlockingOverlayActive: function () {
            if (window.DialogueSkipGate && Object.keys(window.DialogueSkipGate._gates || {}).length > 0) {
                return true;
            }
            const gs = window.gameState;
            if (gs && (gs.amnesiaActive || gs.wakeCutsceneActive || gs.uiGuideActive || gs.treeSightCutsceneActive || gs.fallingCutsceneActive || gs.dialogueOpen || gs.quizOpen)) {
                return true;
            }
            const g = window.Game;
            if (g && (g.quizOpen || g.phase2QuizOpen || g.phase3QuizOpen || g.isCutscene)) {
                return true;
            }
            const overlayIds = [
                'pillarQuizModal', 'chestPuzzleModal', 'cutsceneOverlay', 'victoryModal', 'endingModal',
                'pitchBlackAmnesiaOverlay', 'spiritWakeCutsceneModal', 'treeSightCutsceneModal',
                'preEndingCutscene', 'mg1IntroModal', 'mg1IntroCutsceneOverlay',
                'mg2IntroModal', 'mg2IntroCutsceneOverlay',
                'mg3CutsceneOverlay', 'mg3IntroCutsceneOverlay',
                'mg4CutsceneOverlay', 'mg4IntroCutsceneOverlay',
                'villageConfrontationModal', 'festivalCutsceneModal', 'festivalCutsceneOverlay',
                'chap0CodexModal', 'culturalStationModal', 'instrumentRackModal', 'noiLyModal',
                'shopModal', 'npcDialogueModal',
                'escapeTutorialModal', 'escapeGameOverModal', 'escapeVictoryModal', 'mg1HeritageWarnModal',
                'raftTutorialModal', 'raftGameOverModal', 'raftVictoryModal',
                'pillarTutorialModal', 'pillarGameOverModal', 'pillarVictoryModal', 'mg3NightCultureModal',
                'fireflyMazeTutorialModal', 'fireflyMazeGameOverModal', 'fireflyMazeVictoryModal',
                'tutorialModal', 'gameOverModal'
            ];
            for (let i = 0; i < overlayIds.length; i++) {
                const el = document.getElementById(overlayIds[i]);
                if (!el) continue;
                if (el.classList.contains('hidden')) continue;
                const st = window.getComputedStyle ? window.getComputedStyle(el) : null;
                if (st && st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0') {
                    return true;
                }
            }
            return false;
        },

        _injectStyles: function () {
            if (!document.getElementById('codexNotoSerifFont')) {
                const fl = document.createElement('link');
                fl.id = 'codexNotoSerifFont';
                fl.rel = 'stylesheet';
                fl.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@600;700;800;900&display=swap';
                document.head.appendChild(fl);
            }
            if (document.getElementById('codexUiStyles')) return;
            const style = document.createElement('style');
            style.id = 'codexUiStyles';
            style.textContent = `
                @keyframes codexPulseDot {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.75); }
                    50% { box-shadow: 0 0 0 6px rgba(220, 38, 38, 0); }
                }
                @keyframes codexBannerGlow {
                    0%, 100% { border-color: rgba(217, 159, 67, 0.8); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55); }
                    50% { border-color: #fde047; box-shadow: 0 8px 24px rgba(217, 119, 6, 0.45); }
                }
                @keyframes codexBackdropIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes codexBackdropOut {
                    from { opacity: 1; }
                    to { opacity: 0; }
                }
                @keyframes codexBookOpen {
                    0% {
                        opacity: 0;
                        transform: perspective(1500px) rotateY(-22deg) rotateX(7deg) scale(0.84) translateY(18px);
                    }
                    65% {
                        opacity: 1;
                        transform: perspective(1500px) rotateY(2deg) rotateX(-1deg) scale(1.01) translateY(0);
                    }
                    100% {
                        opacity: 1;
                        transform: perspective(1500px) rotateY(0deg) rotateX(0deg) scale(1) translateY(0);
                    }
                }
                @keyframes codexBookClose {
                    0% {
                        opacity: 1;
                        transform: perspective(1500px) rotateY(0deg) rotateX(0deg) scale(1);
                    }
                    100% {
                        opacity: 0;
                        transform: perspective(1500px) rotateY(-20deg) rotateX(6deg) scale(0.84) translateY(14px);
                    }
                }
                @keyframes codexPageFlipNext {
                    0% {
                        opacity: 0.45;
                        transform: perspective(1300px) rotateY(-24deg) translateX(26px) scale(0.985);
                        filter: brightness(0.88);
                    }
                    100% {
                        opacity: 1;
                        transform: perspective(1300px) rotateY(0deg) translateX(0) scale(1);
                        filter: brightness(1);
                    }
                }
                @keyframes codexPageFlipPrev {
                    0% {
                        opacity: 0.45;
                        transform: perspective(1300px) rotateY(24deg) translateX(-26px) scale(0.985);
                        filter: brightness(0.88);
                    }
                    100% {
                        opacity: 1;
                        transform: perspective(1300px) rotateY(0deg) translateX(0) scale(1);
                        filter: brightness(1);
                    }
                }
                .codex-flip-next {
                    transform-origin: left center;
                    animation: codexPageFlipNext 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                .codex-flip-prev {
                    transform-origin: right center;
                    animation: codexPageFlipPrev 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                #codexFloatingWrapper {
                    position: fixed;
                    bottom: 16px;
                    left: 16px;
                    z-index: 9990;
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    gap: 6px;
                    max-width: calc(100vw - 24px);
                    font-family: 'Noto Sans', 'Montserrat', system-ui, sans-serif;
                    transition: opacity 0.2s ease, transform 0.2s ease;
                }
                #codexFloatingWrapper.codex-hidden {
                    opacity: 0;
                    pointer-events: none;
                    transform: translateY(8px);
                }
                @media (max-width: 639px) {
                    body.has-touch-controls #codexFloatingWrapper:not(.codex-pos-custom) {
                        top: 5px !important;
                        bottom: auto !important;
                        left: 6px !important;
                        right: auto !important;
                        flex-direction: column-reverse !important;
                    }
                }
                html.device-mobile #codexFloatingWrapper:not(.codex-pos-custom),
                html.device-mobile body.has-touch-controls #codexFloatingWrapper:not(.codex-pos-custom) {
                    top: 5px !important;
                    bottom: auto !important;
                    left: 6px !important;
                    right: auto !important;
                    flex-direction: column-reverse !important;
                }
                #codexNewBanner {
                    background: linear-gradient(135deg, rgba(127, 29, 29, 0.96), rgba(31, 18, 11, 0.96));
                    border: 1px solid rgba(217, 159, 67, 0.85);
                    color: #fef3c7;
                    padding: 5px 10px;
                    border-radius: 10px;
                    font-size: 11px;
                    font-weight: 700;
                    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.6);
                    cursor: pointer;
                    display: none;
                    align-items: center;
                    gap: 6px;
                    max-width: 245px;
                    animation: codexBannerGlow 2.1s infinite ease-in-out;
                }
                #codexFloatingBtn {
                    position: relative;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 9px 14px;
                    border-radius: 12px;
                    background: linear-gradient(160deg, rgba(40, 24, 15, 0.96) 0%, rgba(22, 14, 9, 0.98) 100%);
                    border: 1.5px solid rgba(217, 159, 67, 0.72);
                    border-left: 4px solid #991b1b;
                    color: #fef3c7;
                    font-family: 'Noto Serif', Georgia, serif;
                    font-size: 12.5px;
                    font-weight: 800;
                    letter-spacing: 0.35px;
                    cursor: pointer;
                    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(254, 240, 138, 0.18);
                    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
                }
                #codexFloatingBtn:hover {
                    transform: translateY(-2px);
                    border-color: #fbbf24;
                    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.75), 0 0 18px rgba(217, 159, 67, 0.35);
                }
                #codexRedDot {
                    display: none;
                    min-width: 20px;
                    height: 20px;
                    padding: 0 5px;
                    border-radius: 999px;
                    background: #b91c1c;
                    border: 1.5px solid #fef08a;
                    color: #ffffff;
                    font-family: 'Noto Sans', sans-serif;
                    font-size: 11px;
                    font-weight: 900;
                    align-items: center;
                    justify-content: center;
                    animation: codexPulseDot 1.4s infinite;
                }
                #codexModal {
                    position: fixed;
                    inset: 0;
                    z-index: 99995;
                    background: radial-gradient(circle at center, rgba(16, 10, 6, 0.82), rgba(4, 2, 1, 0.92));
                    display: none;
                    align-items: center;
                    justify-content: center;
                    padding: 16px;
                    font-family: 'Noto Sans', system-ui, sans-serif;
                }
                #codexModal.codex-open {
                    display: flex;
                    animation: codexBackdropIn 0.25s ease forwards;
                }
                #codexModal.codex-closing {
                    animation: codexBackdropOut 0.24s ease forwards;
                }
                .codex-panel {
                    position: relative;
                    width: 100%;
                    max-width: 1060px;
                    height: min(90vh, 750px);
                    max-height: 92vh;
                    display: flex;
                    flex-direction: column;
                    background: linear-gradient(160deg, #2b1a10 0%, #1b100a 52%, #130b07 100%);
                    border: 2px solid rgba(217, 159, 67, 0.72);
                    border-left: 8px solid #3f2112;
                    border-radius: 16px;
                    overflow: hidden;
                    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.92), inset 0 0 0 1px rgba(254, 240, 138, 0.2), inset 10px 0 22px rgba(0, 0, 0, 0.5);
                    color: #fef3c7;
                    transform-origin: left center;
                }
                #codexModal.codex-open .codex-panel {
                    animation: codexBookOpen 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                #codexModal.codex-closing .codex-panel {
                    animation: codexBookClose 0.24s cubic-bezier(0.4, 0, 1, 1) forwards;
                }
                .codex-brocade-bar {
                    height: 7px;
                    width: 100%;
                    background-image: repeating-linear-gradient(90deg,
                        #991b1b 0px, #991b1b 12px,
                        #fbbf24 12px, #fbbf24 16px,
                        #1c1917 16px, #1c1917 22px,
                        #fef3c7 22px, #fef3c7 26px,
                        #1c1917 26px, #1c1917 32px);
                    flex-shrink: 0;
                }
                .codex-header {
                    padding: 14px 20px 12px;
                    background: linear-gradient(180deg, rgba(44, 26, 15, 0.95), rgba(27, 16, 10, 0.98));
                    border-bottom: 1.5px solid rgba(217, 159, 67, 0.35);
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    flex-shrink: 0;
                }
                .codex-title-serif {
                    font-family: 'Noto Serif', Georgia, serif;
                }
                .codex-tabs {
                    padding: 10px 20px;
                    display: flex;
                    flex-wrap: wrap;
                    gap: 8px;
                    background: rgba(24, 14, 9, 0.94);
                    border-bottom: 1.5px solid rgba(217, 159, 67, 0.28);
                    flex-shrink: 0;
                }
                .codex-tab-btn {
                    padding: 6px 12px;
                    border-radius: 8px;
                    font-size: 12px;
                    font-weight: 700;
                    background: rgba(48, 29, 17, 0.8);
                    border: 1px solid rgba(217, 159, 67, 0.28);
                    color: #e7d3b0;
                    cursor: pointer;
                    transition: all 0.15s ease;
                }
                .codex-tab-btn:hover {
                    border-color: rgba(251, 191, 36, 0.65);
                    color: #fef3c7;
                }
                .codex-tab-btn.active {
                    background: linear-gradient(135deg, #8b1d1d, #b45309);
                    border-color: #fde047;
                    color: #fef9c3;
                    box-shadow: 0 2px 10px rgba(180, 83, 9, 0.45);
                }
                .codex-grid {
                    padding: 18px 22px 24px;
                    flex: 1 1 0%;
                    min-height: 0;
                    overflow-y: auto;
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
                    grid-auto-rows: max-content;
                    align-content: start;
                    gap: 15px;
                    background:
                        radial-gradient(circle at 25% 15%, rgba(255, 250, 236, 0.96), rgba(240, 221, 184, 0.98) 62%, rgba(224, 197, 148, 0.99) 100%);
                    box-shadow: inset 0 0 46px rgba(92, 54, 18, 0.30), inset 16px 0 26px -12px rgba(58, 30, 10, 0.42);
                }
                .codex-card {
                    border-radius: 12px;
                    overflow: hidden;
                    background: linear-gradient(180deg, #fcf6e6 0%, #f4e6c8 100%);
                    border: 1.5px solid rgba(139, 90, 43, 0.42);
                    box-shadow: 0 4px 12px rgba(68, 38, 14, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.55);
                    display: flex;
                    flex-direction: column;
                    min-height: max-content;
                    cursor: pointer;
                    transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
                }
                .codex-card:hover {
                    transform: translateY(-2px);
                    border-color: #991b1b;
                    box-shadow: 0 10px 22px rgba(68, 38, 14, 0.30), 0 0 0 1px rgba(217, 119, 6, 0.35);
                }
                .codex-card.unclaimed {
                    border: 2px solid #b91c1c;
                    box-shadow: 0 6px 20px rgba(185, 28, 28, 0.24);
                }
                .codex-card.claimed {
                    border-color: rgba(21, 128, 61, 0.55);
                }
                .codex-card.locked {
                    background: linear-gradient(180deg, #ead8b5 0%, #dec79d 100%);
                    border-style: dashed;
                    border-color: rgba(120, 74, 34, 0.45);
                }
                .codex-claim-btn {
                    margin-top: auto;
                    width: 100%;
                    padding: 8px 10px;
                    border-radius: 8px;
                    background: linear-gradient(90deg, #b45309, #991b1b);
                    border: 1.5px solid #fbbf24;
                    color: #fef9c3;
                    font-size: 12px;
                    font-weight: 800;
                    cursor: pointer;
                    box-shadow: 0 3px 10px rgba(127, 29, 29, 0.32);
                    transition: filter 0.15s ease, transform 0.15s ease;
                }
                .codex-claim-btn:hover {
                    filter: brightness(1.12);
                    transform: translateY(-1px);
                }
                #codexDetailPage {
                    display: none;
                    flex: 1;
                    min-height: 0;
                    flex-direction: column;
                    background:
                        radial-gradient(circle at 30% 15%, rgba(255, 250, 236, 0.96), rgba(240, 221, 184, 0.98) 65%, rgba(224, 197, 148, 0.99) 100%);
                    box-shadow: inset 0 0 46px rgba(92, 54, 18, 0.28), inset 16px 0 26px -12px rgba(58, 30, 10, 0.42);
                }
                .codex-detail-toolbar {
                    padding: 11px 20px;
                    border-bottom: 1.5px solid rgba(139, 90, 43, 0.32);
                    background: linear-gradient(180deg, rgba(232, 209, 165, 0.95), rgba(220, 192, 142, 0.95));
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    flex-wrap: wrap;
                    flex-shrink: 0;
                }
                .codex-detail-navbtn {
                    padding: 7px 13px;
                    border-radius: 8px;
                    background: linear-gradient(180deg, #3b2214, #28160c);
                    border: 1px solid rgba(217, 159, 67, 0.65);
                    color: #fef3c7;
                    font-size: 12px;
                    font-weight: 800;
                    cursor: pointer;
                    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
                    transition: all 0.15s ease;
                }
                .codex-detail-navbtn:hover:not(:disabled) {
                    background: linear-gradient(135deg, #991b1b, #b45309);
                    border-color: #fde047;
                }
                .codex-detail-navbtn:disabled {
                    opacity: 0.4;
                    cursor: not-allowed;
                }
                .codex-detail-body {
                    position: relative;
                    flex: 1;
                    min-height: 0;
                    overflow-y: auto;
                    padding: 22px 24px 26px;
                    display: grid;
                    grid-template-columns: minmax(260px, 340px) 1fr;
                    gap: 26px;
                    align-items: start;
                }
                @media (min-width: 741px) {
                    .codex-detail-body::before {
                        content: '';
                        position: absolute;
                        top: 14px;
                        bottom: 14px;
                        left: 376px;
                        width: 2px;
                        background: linear-gradient(180deg, transparent, rgba(120, 72, 28, 0.26) 15%, rgba(120, 72, 28, 0.26) 85%, transparent);
                        pointer-events: none;
                    }
                }
                @media (max-width: 740px) {
                    .codex-detail-body {
                        grid-template-columns: 1fr;
                        padding: 16px;
                        gap: 16px;
                    }
                }
                .codex-detail-artbox {
                    border-radius: 12px;
                    overflow: hidden;
                    background: linear-gradient(180deg, #fcf5e3 0%, #f1dfc0 100%);
                    border: 2px solid rgba(154, 96, 40, 0.55);
                    box-shadow: 0 10px 24px rgba(72, 40, 14, 0.22), inset 0 0 0 1px rgba(255, 255, 255, 0.6);
                    padding: 12px;
                    display: flex;
                    flex-direction: column;
                    gap: 11px;
                }
                .codex-detail-prose {
                    background: rgba(255, 251, 240, 0.72);
                    border: 1px solid rgba(146, 94, 42, 0.34);
                    border-left: 4px solid #991b1b;
                    border-radius: 10px;
                    padding: 18px 20px;
                    font-size: 15px;
                    line-height: 1.78;
                    color: #2b180b;
                    box-shadow: inset 0 0 18px rgba(139, 90, 43, 0.08);
                }

                /* ===== MINIGAME HERITAGE GUIDE SYSTEM (Co Tu Brocade + Carved Brass) ===== */
                #mgGuideFloatingBtn {
                    position: relative;
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    padding: 9px 13px;
                    border-radius: 12px;
                    background: linear-gradient(160deg, rgba(16, 42, 42, 0.96) 0%, rgba(12, 24, 30, 0.98) 100%);
                    border: 1.5px solid rgba(217, 159, 67, 0.72);
                    border-left: 4px solid #0f766e;
                    color: #fef3c7;
                    font-family: 'Noto Serif', Georgia, serif;
                    font-size: 12.5px;
                    font-weight: 800;
                    letter-spacing: 0.3px;
                    cursor: pointer;
                    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(254, 240, 138, 0.16);
                    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
                }
                #mgGuideFloatingBtn:hover {
                    transform: translateY(-2px);
                    border-color: #fbbf24;
                    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.75), 0 0 18px rgba(45, 212, 191, 0.28);
                }
                .mg-guide-panel {
                    position: relative;
                    width: 100%;
                    max-width: 670px;
                    max-height: 91vh;
                    overflow-y: auto;
                    border-radius: 22px;
                    background:
                        radial-gradient(circle at 50% 0%, rgba(217, 119, 6, 0.14), transparent 55%),
                        linear-gradient(172deg, rgba(28, 17, 11, 0.97) 0%, rgba(12, 19, 30, 0.98) 100%);
                    border: 2px solid rgba(217, 159, 67, 0.78);
                    box-shadow:
                        0 26px 70px rgba(0, 0, 0, 0.88),
                        0 0 38px rgba(217, 119, 6, 0.22),
                        inset 0 0 0 1px rgba(254, 240, 138, 0.14);
                    color: #f8fafc;
                    text-align: center;
                }
                .mg-guide-brocade {
                    height: 6px;
                    width: 100%;
                    background: repeating-linear-gradient(90deg, #991b1b 0 18px, #d97706 18px 26px, #0f766e 26px 40px, #f59e0b 40px 46px);
                    flex-shrink: 0;
                }
                .mg-guide-body {
                    padding: 18px 20px 20px;
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }
                @media (min-width: 640px) {
                    .mg-guide-body {
                        padding: 22px 26px 24px;
                        gap: 14px;
                    }
                }
                .mg-guide-header {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 6px;
                }
                .mg-guide-badge {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 3px 12px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, rgba(153, 27, 27, 0.65), rgba(180, 83, 9, 0.45));
                    border: 1px solid rgba(251, 191, 36, 0.62);
                    color: #fde68a;
                    font-size: 11px;
                    font-weight: 800;
                    letter-spacing: 0.75px;
                    text-transform: uppercase;
                }
                .mg-guide-title {
                    font-family: 'Noto Serif', 'Cinzel', Georgia, serif;
                    font-size: clamp(19px, 3vw, 24px);
                    font-weight: 900;
                    color: #fef3c7;
                    letter-spacing: 0.5px;
                    line-height: 1.25;
                    margin: 0;
                    text-shadow: 0 2px 12px rgba(245, 158, 11, 0.35);
                }
                .mg-guide-subtitle {
                    font-size: 12.5px;
                    color: #cbd5e1;
                    line-height: 1.5;
                    max-width: 560px;
                    margin: 0 auto;
                }
                .mg-guide-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(245px, 1fr));
                    gap: 10px;
                    text-align: left;
                }
                .mg-guide-box {
                    background: rgba(15, 23, 36, 0.78);
                    border: 1px solid rgba(217, 159, 67, 0.32);
                    border-radius: 14px;
                    padding: 11px 13px;
                    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
                }
                .mg-guide-box-title {
                    font-size: 11.5px;
                    font-weight: 900;
                    letter-spacing: 0.6px;
                    text-transform: uppercase;
                    color: #fbbf24;
                    margin-bottom: 7px;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                .mg-guide-list {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    font-size: 12px;
                    color: #e2e8f0;
                    line-height: 1.45;
                }
                .mg-guide-list li {
                    display: flex;
                    align-items: flex-start;
                    gap: 7px;
                }
                .mg-guide-highlight {
                    text-align: left;
                    padding: 11px 14px;
                    border-radius: 14px;
                    background: linear-gradient(135deg, rgba(127, 29, 29, 0.32), rgba(17, 24, 39, 0.88), rgba(15, 118, 110, 0.25));
                    border: 1.5px solid rgba(251, 191, 36, 0.52);
                    font-size: 12px;
                    color: #f1f5f9;
                    line-height: 1.5;
                }
                .mg-kbd {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 1px 6px;
                    border-radius: 5px;
                    background: linear-gradient(180deg, #3b2314 0%, #1e120a 100%);
                    border: 1px solid rgba(251, 191, 36, 0.68);
                    color: #fef3c7;
                    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                    font-size: 11px;
                    font-weight: 800;
                    line-height: 1.35;
                    box-shadow: 0 2px 0 rgba(0, 0, 0, 0.65);
                    white-space: nowrap;
                }
                .mg-guide-cta {
                    width: 100%;
                    padding: 12px 18px;
                    border-radius: 14px;
                    background: linear-gradient(90deg, #d97706 0%, #fbbf24 50%, #d97706 100%);
                    border: 1.5px solid #fef08a;
                    color: #1c1008;
                    font-family: 'Noto Sans', system-ui, sans-serif;
                    font-size: 13.5px;
                    font-weight: 900;
                    letter-spacing: 0.4px;
                    cursor: pointer;
                    box-shadow: 0 10px 26px rgba(217, 119, 6, 0.38);
                    transition: transform 0.14s ease, filter 0.14s ease;
                }
                .mg-guide-cta:hover {
                    filter: brightness(1.08);
                    transform: translateY(-1px);
                }
                .mg-guide-cta:active {
                    transform: scale(0.985);
                }
            `;
            document.head.appendChild(style);
        },

        init: function () {
            if (this._mounted || !document.body) return;
            this._mounted = true;
            this._injectStyles();

            if (document.getElementById('touchControls')) {
                document.body.classList.add('has-touch-controls');
            }

            // Floating Wrapper ([C] Button + Unclaimed Reminder Banner)
            const wrap = document.createElement('div');
            wrap.id = 'codexFloatingWrapper';
            if (window.CODEX_BTN_POS && typeof window.CODEX_BTN_POS === 'object') {
                const p = window.CODEX_BTN_POS;
                if (p.top !== undefined || p.right !== undefined) {
                    wrap.classList.add('codex-pos-custom');
                }
                if (p.top !== undefined) {
                    wrap.style.top = p.top;
                    wrap.style.bottom = 'auto';
                    wrap.style.flexDirection = 'column-reverse';
                }
                if (p.bottom !== undefined) { wrap.style.bottom = p.bottom; }
                if (p.left !== undefined) { wrap.style.left = p.left; }
                if (p.right !== undefined) { wrap.style.right = p.right; wrap.style.left = 'auto'; }
            }

            wrap.innerHTML = `
                <div id="codexNewBanner" role="button" tabindex="0">
                    <span>📖</span>
                    <span>Kiến thức mới! Mở Sổ Tay [C] xem &amp; Nhận Quà</span>
                </div>
                <div id="codexFloatingBtnRow" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <button id="codexFloatingBtn" type="button" title="Mở Sổ Tay Di Sản Văn Hóa Cơ Tu [C]">
                        <span>📜</span>
                        <span id="codexBtnText">[C] Sổ Tay (0/24)</span>
                        <span id="codexRedDot">0</span>
                    </button>
                </div>
            `;
            document.body.appendChild(wrap);
            if (window.MinigameGuideUI && typeof window.MinigameGuideUI.init === 'function') {
                window.MinigameGuideUI.init();
            }

            // Modal
            const modal = document.createElement('div');
            modal.id = 'codexModal';
            modal.innerHTML = `
                <div class="codex-panel" role="dialog" aria-modal="true" aria-label="Sổ Tay Di Sản Văn Hóa Cơ Tu">
                    <div class="codex-brocade-bar"></div>
                    <div class="codex-header">
                        <div>
                            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                <span style="font-size:18px;">📜</span>
                                <h2 class="codex-title-serif" style="margin:0;font-size:17.5px;font-weight:900;color:#fbbf24;letter-spacing:0.6px;">CỔ THƯ DI SẢN VĂN HÓA CƠ TU</h2>
                                <span id="codexProgressPill" style="font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;background:rgba(153,27,27,0.45);border:1px solid rgba(251,191,36,0.55);color:#fde68a;">0 / 24 Thẻ</span>
                                <span id="codexHonorBadge" style="display:none;font-size:11px;font-weight:900;padding:2px 10px;border-radius:999px;background:linear-gradient(90deg,#b45309,#991b1b);border:1px solid #fde047;color:#fef9c3;">🏅 24/24 Huy Hiệu Người Giữ Lửa Di Sản</span>
                            </div>
                            <div style="margin-top:6px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                                <div style="width:210px;height:7px;background:#130b07;border-radius:999px;overflow:hidden;border:1px solid rgba(217,159,67,0.38);">
                                    <div id="codexProgressBarFill" style="height:100%;width:0%;background:linear-gradient(90deg,#991b1b,#d97706,#15803d);transition:width 0.25s ease;"></div>
                                </div>
                                <span id="codexClaimStatusText" style="font-size:11.5px;color:#e7d3b0;">Thu thập đủ 24 thẻ văn hóa &amp; bấm nhận quà tri thức!</span>
                            </div>
                        </div>
                        <button id="codexCloseBtn" type="button" style="padding:7px 14px;border-radius:8px;background:linear-gradient(180deg,#3b2214,#25140b);border:1px solid rgba(217,159,67,0.55);color:#fef3c7;font-size:12px;font-weight:700;cursor:pointer;">
                            Đóng Sổ [C / ESC] ✕
                        </button>
                    </div>
                    <div id="codexSearchBar" style="padding:10px 20px 0;background:rgba(24,14,9,0.94);display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex-shrink:0;">
                        <input id="codexSearchInput" type="search" placeholder="🔍 Tìm kiếm điểm văn hóa, từ khóa (vd: Bến Nước, Cột Cái, Thổ Cẩm, Luật Tục)..." style="flex:1;min-width:200px;padding:7px 12px;border-radius:8px;background:#160d08;border:1px solid rgba(217,159,67,0.45);color:#fef3c7;font-size:12.5px;outline:none;" />
                        <button id="codexClearTrackBtn" type="button" style="display:none;padding:7px 12px;border-radius:10px;background:rgba(239,68,68,0.2);border:1px solid rgba(248,113,113,0.45);color:#fca5a5;font-size:11.5px;font-weight:700;cursor:pointer;">✕ Tắt Dẫn Đường</button>
                    </div>
                    <div id="codexTabsContainer" class="codex-tabs"></div>
                    <div id="codexCardsGrid" class="codex-grid"></div>
                    <div id="codexDetailPage" aria-live="polite"></div>
                    <div class="codex-brocade-bar"></div>
                </div>
            `;
            document.body.appendChild(modal);

            // Events
            const self = this;
            document.getElementById('codexFloatingBtn').addEventListener('click', function (e) {
                e.stopPropagation();
                self.open();
            });
            document.getElementById('codexNewBanner').addEventListener('click', function (e) {
                e.stopPropagation();
                self.open();
            });
            document.getElementById('codexCloseBtn').addEventListener('click', function (e) {
                e.stopPropagation();
                self.close();
            });
            const searchEl = document.getElementById('codexSearchInput');
            if (searchEl) {
                searchEl.addEventListener('input', function () {
                    self._searchQuery = this.value || '';
                    self.renderModalContent();
                });
                searchEl.addEventListener('keydown', function (e) {
                    if (e.code !== 'Escape') e.stopPropagation();
                });
            }
            const clearTrackBtn = document.getElementById('codexClearTrackBtn');
            if (clearTrackBtn) {
                clearTrackBtn.addEventListener('click', function () {
                    GameSync.setTrackedCodex(null);
                    self.renderModalContent();
                });
            }
            modal.addEventListener('click', function (e) {
                if (e.target === modal) self.close();
            });

            window.addEventListener('keydown', function (e) {
                const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
                    return;
                }
                if (self._open && e.code === 'Escape') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    if (self._selectedCodexId) {
                        self.selectItem(null);
                    } else {
                        self.close();
                    }
                    return;
                }
                if (self._open && self._selectedCodexId && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    self.stepItem(e.code === 'ArrowRight' ? 1 : -1);
                    return;
                }
                if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
                    // In Final Boss active combat, [C] triggers Sulfur Powder; open Codex via [B] or HUD button.
                    if (!self._open && window.Game && window.Game.phaseState === 'PLAYING') {
                        return;
                    }
                    if (!self._open && self._isBlockingOverlayActive()) {
                        return;
                    }
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    self.toggle();
                }
            }, true);

            if (!this._visibilityTimer) {
                this._visibilityTimer = setInterval(function () {
                    self._syncFloatingVisibility();
                }, 250);
            }

            this.refresh();
        },

        _syncFloatingVisibility: function () {
            const wrap = document.getElementById('codexFloatingWrapper');
            if (!wrap) return;
            const shouldHide = this._open || this._isBlockingOverlayActive();
            if (shouldHide && !wrap.classList.contains('codex-hidden')) {
                wrap.classList.add('codex-hidden');
            } else if (!shouldHide && wrap.classList.contains('codex-hidden')) {
                wrap.classList.remove('codex-hidden');
            }
        },

        isOpen: function () {
            return !!this._open;
        },

        _playBookSound: function (kind) {
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                if (!this._audioCtx) this._audioCtx = new AC();
                const ctx = this._audioCtx;
                if (ctx.state === 'suspended') return;
                const now = ctx.currentTime;
                const dur = kind === 'flip' ? 0.09 : 0.14;
                const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < ch.length; i++) {
                    const env = Math.sin((i / ch.length) * Math.PI);
                    ch[i] = (Math.random() * 2 - 1) * env * 0.18;
                }
                const src = ctx.createBufferSource();
                src.buffer = buf;
                const flt = ctx.createBiquadFilter();
                flt.type = 'bandpass';
                flt.frequency.value = kind === 'flip' ? 1650 : 950;
                flt.Q.value = 0.9;
                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + dur);
                src.connect(flt);
                flt.connect(gain);
                gain.connect(ctx.destination);
                src.start(now);
            } catch (e) { }
        },

        _triggerFlipAnim: function (el, dir) {
            if (!el) return;
            el.classList.remove('codex-flip-next', 'codex-flip-prev');
            void el.offsetWidth;
            el.classList.add(dir === 'prev' ? 'codex-flip-prev' : 'codex-flip-next');
        },

        open: function (itemId) {
            if (!this._mounted) this.init();
            if (this._closeTimer) {
                clearTimeout(this._closeTimer);
                this._closeTimer = null;
            }
            this._open = true;
            this._flipDir = null;
            if (typeof itemId === 'string' && itemId) {
                this._selectedCodexId = itemId;
            }
            const modal = document.getElementById('codexModal');
            if (modal) {
                modal.classList.remove('codex-closing');
                modal.classList.add('codex-open');
            }
            const toast = document.getElementById('codexNotificationToast');
            if (toast) toast.style.opacity = '0';
            this._playBookSound('open');
            this.refresh();
            this._syncFloatingVisibility();
            if (typeof window.onCodexToggle === 'function') {
                try { window.onCodexToggle(true); } catch (e) { }
            }
        },

        close: function () {
            if (!this._open) return;
            this._open = false;
            this._selectedCodexId = null;
            this._flipDir = null;
            const modal = document.getElementById('codexModal');
            if (modal) {
                modal.classList.add('codex-closing');
                if (this._closeTimer) clearTimeout(this._closeTimer);
                this._closeTimer = setTimeout(() => {
                    this._closeTimer = null;
                    if (!this._open && modal) {
                        modal.classList.remove('codex-open', 'codex-closing');
                    }
                }, 240);
            }
            this._playBookSound('close');
            this._syncFloatingVisibility();
            if (typeof window.onCodexToggle === 'function') {
                try { window.onCodexToggle(false); } catch (e) { }
            }
        },

        toggle: function () {
            if (this._open) this.close();
            else this.open();
        },

        setTab: function (tabKey) {
            this._activeTab = tabKey || 'all';
            this._selectedCodexId = null;
            this._flipDir = 'next';
            this._playBookSound('flip');
            this.renderModalContent();
        },

        selectItem: function (itemId, dirHint) {
            const wasSelected = !!this._selectedCodexId;
            this._selectedCodexId = itemId || null;
            this._flipDir = dirHint || (itemId ? 'next' : (wasSelected ? 'prev' : null));
            this._playBookSound('flip');
            this.renderModalContent();
        },

        stepItem: function (delta) {
            const list = (this._navOrder && this._navOrder.length)
                ? this._navOrder
                : (window.COTU_CODEX_DATA || []).map(it => it.id);
            if (!list.length) return;
            const idx = list.indexOf(this._selectedCodexId);
            if (idx === -1) {
                this.selectItem(list[0], 'next');
                return;
            }
            const nextIdx = (idx + delta + list.length) % list.length;
            this.selectItem(list[nextIdx], delta < 0 ? 'prev' : 'next');
        },

        refresh: function () {
            if (!this._mounted) return;
            const stats = GameSync.getCodexStats();
            const btnText = document.getElementById('codexBtnText');
            const redDot = document.getElementById('codexRedDot');
            const banner = document.getElementById('codexNewBanner');

            if (btnText) PerfCache.setText(btnText, `[C] Sổ Tay (${stats.unlockedCount}/${stats.total})`);
            if (redDot) {
                redDot.style.display = stats.unclaimedCount > 0 ? 'inline-flex' : 'none';
                PerfCache.setText(redDot, String(stats.unclaimedCount));
            }
            if (banner) {
                banner.style.display = stats.unclaimedCount > 0 ? 'flex' : 'none';
            }
            this._syncFloatingVisibility();
            if (this._open) {
                this.renderModalContent();
            }
        },

        renderModalContent: function () {
            const st = GameSync.load();
            const unlocked = (st.codex && st.codex.unlocked) ? st.codex.unlocked : {};
            const claimed = (st.codex && st.codex.claimed) ? st.codex.claimed : {};
            const stats = GameSync.getCodexStats();

            const pill = document.getElementById('codexProgressPill');
            const fill = document.getElementById('codexProgressBarFill');
            const honor = document.getElementById('codexHonorBadge');
            const statusText = document.getElementById('codexClaimStatusText');

            if (pill) pill.textContent = `${stats.unlockedCount} / ${stats.total} Thẻ`;
            if (fill) fill.style.width = `${Math.round((stats.unlockedCount / Math.max(1, stats.total)) * 100)}%`;
            if (honor) honor.style.display = stats.isComplete ? 'inline-flex' : 'none';
            if (statusText) {
                if (stats.isComplete) {
                    statusText.textContent = '✨ Bạn đã sưu tầm và nhận trọn bộ 24/24 thẻ Di sản Văn hóa Cơ Tu!';
                } else if (stats.unclaimedCount > 0) {
                    statusText.textContent = `🎁 Có ${stats.unclaimedCount} thẻ tri thức mới đang chờ bạn đọc và bấm nhận quà!`;
                } else {
                    statusText.textContent = `Đã nhận quà ${stats.claimedCount}/${stats.total} thẻ • Khám phá các mốc văn hóa để mở thêm.`;
                }
            }

            const tabsEl = document.getElementById('codexTabsContainer');
            if (tabsEl) {
                tabsEl.innerHTML = '';
                const self = this;
                CODEX_CATEGORIES.forEach(cat => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'codex-tab-btn' + (self._activeTab === cat.key ? ' active' : '');
                    const count = cat.key === 'all'
                        ? (window.COTU_CODEX_DATA || []).length
                        : (window.COTU_CODEX_DATA || []).filter(it => it.category === cat.key).length;
                    b.textContent = `${cat.label} (${count})`;
                    b.addEventListener('click', () => self.setTab(cat.key));
                    tabsEl.appendChild(b);
                });
            }

            const gridEl = document.getElementById('codexCardsGrid');
            const detailEl = document.getElementById('codexDetailPage');
            const searchBarEl = document.getElementById('codexSearchBar');
            if (!gridEl) return;
            const trackedId = (typeof GameSync.getTrackedCodex === 'function') ? GameSync.getTrackedCodex() : null;
            const clearTrackBtn = document.getElementById('codexClearTrackBtn');
            if (clearTrackBtn) {
                clearTrackBtn.style.display = trackedId ? 'inline-block' : 'none';
            }
            const rawQ = (this._searchQuery || '').trim().toLowerCase();
            const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const normQ = norm(rawQ);
            const filtered = (window.COTU_CODEX_DATA || []).filter(item => {
                if (this._activeTab !== 'all' && item.category !== this._activeTab) return false;
                if (!normQ) return true;
                const hay = norm(`${item.title} ${item.subtitle} ${item.summary} ${item.sourceHint}`);
                return hay.includes(normQ);
            });

            // Sort: Unclaimed unlocked first -> Claimed unlocked -> Locked
            const sorted = filtered.slice().sort((a, b) => {
                const au = !!unlocked[a.id], ac = !!claimed[a.id];
                const bu = !!unlocked[b.id], bc = !!claimed[b.id];
                const rankA = au ? (ac ? 1 : 0) : 2;
                const rankB = bu ? (bc ? 1 : 0) : 2;
                if (rankA !== rankB) return rankA - rankB;
                return a.order - b.order;
            });
            this._navOrder = sorted.map(it => it.id);

            // Dedicated Full-Page View for a selected entry
            const selectedItem = this._selectedCodexId
                ? (window.COTU_CODEX_DATA || []).find(it => it.id === this._selectedCodexId)
                : null;

            if (selectedItem && detailEl) {
                if (searchBarEl) searchBarEl.style.display = 'none';
                if (tabsEl) tabsEl.style.display = 'none';
                gridEl.style.display = 'none';
                detailEl.style.display = 'flex';
                this._renderDetailPage(detailEl, selectedItem, unlocked, claimed, trackedId);
                if (this._flipDir) {
                    this._triggerFlipAnim(detailEl, this._flipDir);
                    this._flipDir = null;
                }
                return;
            }

            // Grid Overview Mode
            if (searchBarEl) searchBarEl.style.display = 'flex';
            if (tabsEl) tabsEl.style.display = 'flex';
            gridEl.style.display = 'grid';
            if (detailEl) {
                detailEl.style.display = 'none';
                detailEl.innerHTML = '';
            }
            if (this._flipDir) {
                this._triggerFlipAnim(gridEl, this._flipDir);
                this._flipDir = null;
            }

            gridEl.innerHTML = '';
            sorted.forEach(item => {
                const isUnl = !!unlocked[item.id];
                const isClm = !!claimed[item.id];
                const card = document.createElement('div');
                card.className = 'codex-card ' + (isUnl ? (isClm ? 'claimed' : 'unclaimed') : 'locked');
                card.setAttribute('data-codex-id', item.id);
                card.setAttribute('role', 'button');
                card.setAttribute('tabindex', '0');

                if (isUnl) {
                    const badgeHtml = !isClm
                        ? `<span style="font-size:10px;font-weight:900;padding:2px 8px;border-radius:999px;background:#991b1b;color:#fef08a;border:1px solid #fbbf24;box-shadow:0 2px 6px rgba(0,0,0,0.4);">MỚI • CHƯA NHẬN QUÀ</span>`
                        : `<span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(21,128,61,0.92);color:#ecfdf5;border:1px solid #86efac;">✓ Đã Nhận Quà</span>`;

                    card.innerHTML = `
                        <div style="position:relative;background:#24150c;padding:9px 9px 0;">
                            <img src="${item.imageSrc}" ${item.fallbackSrc ? `data-fb="${item.fallbackSrc}" onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb='';}"` : ''} alt="${this._escapeHtml(item.title)}" style="width:100%;height:112px;object-fit:cover;border-radius:6px;display:block;border:1.5px solid rgba(217,159,67,0.45);" />
                            <div style="position:absolute;top:15px;right:15px;">${badgeHtml}</div>
                        </div>
                        <div style="padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px;flex:1;">
                            <div style="display:flex;align-items:center;gap:6px;">
                                <span style="font-size:16px;">${item.icon}</span>
                                <h3 class="codex-title-serif" style="margin:0;font-size:13.5px;font-weight:800;color:#4a1d0d;line-height:1.3;">#${item.order}. ${this._escapeHtml(item.title)}</h3>
                            </div>
                            <div style="font-size:11px;color:#0f5c5e;font-weight:700;">${this._escapeHtml(item.subtitle)}</div>
                            <p style="margin:2px 0 6px;font-size:12px;color:#3d2616;line-height:1.48;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${this._escapeHtml(item.summary)}</p>
                            <div style="font-size:11px;color:#8b3a0e;font-weight:800;">📖 Nhấn để lật trang chi tiết →</div>
                            ${!isClm
                            ? `<button type="button" class="codex-claim-btn" data-claim-id="${item.id}">🎁 Đã Đọc &amp; Nhận Quà Tri Thức (${this._escapeHtml(item.rewardLabel)})</button>`
                            : `<div style="margin-top:auto;font-size:11px;color:#15803d;font-weight:800;">Phần thưởng đã nhận: ${this._escapeHtml(item.rewardLabel)}</div>`
                        }
                        </div>
                    `;
                    const claimBtn = card.querySelector('[data-claim-id]');
                    if (claimBtn) {
                        claimBtn.addEventListener('click', function (e) {
                            e.stopPropagation();
                            GameSync.claimCodex(item.id);
                        });
                    }
                } else {
                    const isTracked = (trackedId === item.id);
                    card.innerHTML = `
                        <div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                                <span style="font-size:12px;font-weight:800;color:#6b4423;">🔒 Trang #${item.order} • Chưa Khám Phá</span>
                                <span style="font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(120,74,34,0.14);border:1px solid rgba(120,74,34,0.35);color:#5c3415;font-weight:700;">${this._escapeHtml(item.rewardLabel)}</span>
                            </div>
                            <div class="codex-title-serif" style="font-size:13.5px;font-weight:800;color:#3b2313;">${this._escapeHtml(item.title)}</div>
                            <div style="margin-top:auto;font-size:11.5px;color:#5c3415;background:rgba(255,248,231,0.65);border:1px dashed rgba(154,96,40,0.5);border-radius:8px;padding:7px 9px;">
                                📍 Gợi ý: ${this._escapeHtml(item.sourceHint)}
                            </div>
                            <div style="font-size:11px;color:#7c4a21;font-weight:700;">📖 Nhấn để mở trang hướng dẫn →</div>
                            <button type="button" data-nav-id="${item.id}" style="margin-top:2px;width:100%;padding:7px 10px;border-radius:8px;border:1px solid ${isTracked ? '#0f766e' : 'rgba(139,90,43,0.55)'};background:${isTracked ? 'linear-gradient(135deg,#0f766e,#115e59)' : 'linear-gradient(180deg,#3b2214,#26150c)'};color:${isTracked ? '#ecfeff' : '#fde68a'};font-size:11.5px;font-weight:800;cursor:pointer;">
                                ${isTracked ? '🧭 Đang Dẫn Đường Tới Điểm Này' : '🧭 Dẫn Đường Tới Điểm Này'}
                            </button>
                        </div>
                    `;
                    const navBtn = card.querySelector('[data-nav-id]');
                    if (navBtn) {
                        navBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            GameSync.setTrackedCodex(item.id);
                            this.close();
                            if (typeof window.onCodexNavigate === 'function') {
                                try { window.onCodexNavigate(item); } catch (err) { }
                            }
                        });
                    }
                }
                card.addEventListener('click', () => {
                    this.selectItem(item.id);
                });
                card.addEventListener('keydown', (e) => {
                    if (e.code === 'Enter' || e.code === 'Space') {
                        e.preventDefault();
                        this.selectItem(item.id);
                    }
                });
                gridEl.appendChild(card);
            });
        },

        _renderDetailPage: function (detailEl, item, unlocked, claimed, trackedId) {
            const isUnl = !!unlocked[item.id];
            const isClm = !!claimed[item.id];
            const isTracked = (trackedId === item.id);
            const catObj = CODEX_CATEGORIES.find(c => c.key === item.category);
            const catLabel = catObj ? catObj.label : 'Di Sản Cơ Tu';
            const navList = (this._navOrder && this._navOrder.length)
                ? this._navOrder
                : (window.COTU_CODEX_DATA || []).map(it => it.id);
            const posIdx = Math.max(0, navList.indexOf(item.id));
            const totalInView = Math.max(1, navList.length);

            const statusBadge = isUnl
                ? (!isClm
                    ? `<span style="font-size:11px;font-weight:900;padding:4px 11px;border-radius:999px;background:#991b1b;color:#fef08a;border:1.5px solid #fbbf24;box-shadow:0 2px 8px rgba(127,29,29,0.3);">✨ MỚI KHÁM PHÁ • CHƯA NHẬN QUÀ</span>`
                    : `<span style="font-size:11px;font-weight:800;padding:4px 11px;border-radius:999px;background:#166534;color:#ecfdf5;border:1px solid #86efac;">✓ ĐÃ KHAI MỞ &amp; NHẬN QUÀ</span>`)
                : `<span style="font-size:11px;font-weight:800;padding:4px 11px;border-radius:999px;background:rgba(120,74,34,0.18);color:#5c3415;border:1px solid rgba(120,74,34,0.4);">🔒 CHƯA KHÁM PHÁ</span>`;

            const artVisualHtml = isUnl
                ? `<div style="position:relative;border-radius:8px;overflow:hidden;border:2px solid #78350f;background:#1e120a;">
                       <img id="codexDetailArtImg" src="${item.imageSrc}" ${item.fallbackSrc ? `data-fb="${item.fallbackSrc}" onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb='';}"` : ''} alt="${this._escapeHtml(item.title)}" style="width:100%;height:230px;object-fit:cover;display:block;" />
                       <div style="position:absolute;top:10px;left:10px;padding:3px 9px;border-radius:6px;background:rgba(34,18,9,0.88);border:1px solid rgba(251,191,36,0.65);color:#fde68a;font-size:11.5px;font-weight:900;">#${String(item.order).padStart(2, '0')}</div>
                   </div>`
                : `<div style="position:relative;height:230px;border-radius:8px;overflow:hidden;border:1.5px dashed rgba(120,74,34,0.45);background:radial-gradient(circle at center, rgba(235,214,173,0.8), #d7bc8a);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;">
                       <span style="font-size:44px;filter:sepia(0.5);opacity:0.8;">🔒</span>
                       <div class="codex-title-serif" style="font-size:13.5px;font-weight:800;color:#4a1d0d;">Trang Cổ Thư #${String(item.order).padStart(2, '0')} Chưa Được Mở</div>
                       <div style="font-size:11.5px;color:#5c3415;">Hãy tìm tới cột mốc bên dưới để mở khóa hình ảnh &amp; nội dung di sản.</div>
                   </div>`;

            const ctaHtml = isUnl
                ? (!isClm
                    ? `<button id="codexDetailClaimBtn" type="button" class="codex-claim-btn" style="padding:12px 18px;font-size:13.5px;">🎁 Đã Đọc &amp; Nhận Quà Tri Thức (${this._escapeHtml(item.rewardLabel)})</button>`
                    : `<div style="padding:12px 16px;border-radius:10px;background:rgba(21,128,61,0.14);border:1.5px solid rgba(21,128,61,0.5);color:#14532d;font-size:13px;font-weight:800;display:flex;align-items:center;gap:8px;">
                           <span>✓</span>
                           <span>Đã hoàn tất đọc trang cổ thư này &amp; nhận phần thưởng: ${this._escapeHtml(item.rewardLabel)}</span>
                       </div>`)
                : `<button id="codexDetailNavBtn" type="button" style="width:100%;padding:12px 16px;border-radius:10px;border:1.5px solid ${isTracked ? '#0f766e' : '#b45309'};background:${isTracked ? 'linear-gradient(135deg,#0f766e,#115e59)' : 'linear-gradient(180deg,#3b2214,#26150c)'};color:#fef3c7;font-size:13.5px;font-weight:800;cursor:pointer;">
                       ${isTracked ? '🧭 Đang Dẫn Đường Tới Điểm Văn Hóa Này (Nhấn để quay lại bản đồ)' : '🧭 Bật La Bàn Dẫn Đường Tới Điểm Văn Hóa Này'}
                   </button>`;

            detailEl.innerHTML = `
                <div class="codex-detail-toolbar">
                    <button id="codexDetailBackBtn" type="button" class="codex-detail-navbtn">← Quay lại Cổ Thư</button>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <span style="font-size:11.5px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(153,27,27,0.14);border:1px solid rgba(153,27,27,0.4);color:#7f1d1d;">${this._escapeHtml(catLabel)}</span>
                        <span class="codex-title-serif" style="font-size:12.5px;font-weight:800;color:#4a1d0d;">Trang ${posIdx + 1} / ${totalInView}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <button id="codexDetailPrevBtn" type="button" class="codex-detail-navbtn" ${totalInView <= 1 ? 'disabled' : ''}>◀ Trang trước</button>
                        <button id="codexDetailNextBtn" type="button" class="codex-detail-navbtn" ${totalInView <= 1 ? 'disabled' : ''}>Trang sau ▶</button>
                    </div>
                </div>
                <div class="codex-detail-body">
                    <div class="codex-detail-artbox">
                        ${artVisualHtml}
                        <div style="display:flex;justify-content:center;">${statusBadge}</div>
                        <div style="padding:10px 12px;border-radius:8px;background:rgba(255,250,238,0.75);border:1px dashed rgba(154,96,40,0.45);font-size:12px;color:#4a250d;line-height:1.5;">
                            <div style="font-weight:800;margin-bottom:2px;color:#8b3a0e;">📍 Điểm Khám Phá / Gợi Ý</div>
                            <div>${this._escapeHtml(item.sourceHint)}</div>
                        </div>
                        <div style="padding:10px 12px;border-radius:8px;background:rgba(68,36,12,0.08);border:1px solid rgba(139,90,43,0.3);font-size:12px;color:#3b2313;display:flex;align-items:center;justify-content:space-between;">
                            <span style="color:#6b4423;font-weight:700;">🎁 Quà Tri Thức</span>
                            <span style="color:#991b1b;font-weight:900;">${this._escapeHtml(item.rewardLabel)}</span>
                        </div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:14px;min-width:0;">
                        <div style="display:flex;align-items:flex-start;gap:12px;">
                            <div style="width:48px;height:48px;flex-shrink:0;border-radius:12px;background:linear-gradient(145deg,#7f1d1d,#3b1d0e);border:2px solid #d97706;display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:0 4px 10px rgba(0,0,0,0.25);">${item.icon}</div>
                            <div>
                                <div style="font-size:11.5px;font-weight:800;letter-spacing:0.8px;color:#991b1b;text-transform:uppercase;">Di Sản Văn Hóa Cơ Tu • Mục #${item.order}</div>
                                <h3 class="codex-title-serif" style="margin:2px 0 4px;font-size:22px;font-weight:900;color:#3a1608;line-height:1.25;">${this._escapeHtml(item.title)}</h3>
                                <div style="font-size:13.5px;color:#0f5c5e;font-weight:700;">${this._escapeHtml(item.subtitle)}</div>
                            </div>
                        </div>

                        <div class="codex-detail-prose">
                            ${isUnl
                    ? `<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#991b1b;margin-bottom:8px;">📖 Nội Dung Tri Thức</div>
                                   <p style="margin:0;">${this._escapeHtml(item.summary)}</p>`
                    : `<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#6b4423;margin-bottom:8px;">🧭 Hướng Dẫn Mở Khóa</div>
                                   <p style="margin:0;color:#3b2313;">Thông tin chi tiết về <strong>${this._escapeHtml(item.title)}</strong> đang được niêm phong. Hãy ghé thăm hoặc hoàn thành thử thách tại <strong>${this._escapeHtml(item.sourceHint)}</strong> để ghi chép trọn vẹn trang cổ thư này.</p>`
                }
                        </div>

                        <div style="padding:11px 14px;border-radius:10px;background:rgba(120,74,34,0.10);border:1px solid rgba(139,90,43,0.28);font-size:12.5px;color:#4a250d;line-height:1.55;">
                            💡 <strong style="color:#8b1d1d;">Mẹo Đọc Sổ:</strong> Bấm phím mũi tên <kbd style="padding:1px 6px;border-radius:4px;background:#2d190e;border:1px solid #b45309;color:#fef3c7;">←</kbd> / <kbd style="padding:1px 6px;border-radius:4px;background:#2d190e;border:1px solid #b45309;color:#fef3c7;">→</kbd> để lật trang, hoặc nhấn <kbd style="padding:1px 6px;border-radius:4px;background:#2d190e;border:1px solid #b45309;color:#fef3c7;">ESC</kbd> để quay về mục lục 24 thẻ.
                        </div>

                        <div style="margin-top:4px;">
                            ${ctaHtml}
                        </div>
                    </div>
                </div>
            `;

            const backBtn = document.getElementById('codexDetailBackBtn');
            if (backBtn) backBtn.addEventListener('click', () => this.selectItem(null));
            const detailImg = document.getElementById('codexDetailArtImg');
            if (detailImg) {
                const syncDetailImgFit = () => {
                    if (detailImg.naturalWidth > 0 && detailImg.naturalHeight > detailImg.naturalWidth) {
                        detailImg.style.objectFit = 'contain';
                    } else {
                        detailImg.style.objectFit = 'cover';
                    }
                };
                detailImg.addEventListener('load', syncDetailImgFit);
                if (detailImg.complete && detailImg.naturalWidth > 0) syncDetailImgFit();
            }
            const prevBtn = document.getElementById('codexDetailPrevBtn');
            if (prevBtn) prevBtn.addEventListener('click', () => this.stepItem(-1));
            const nextBtn = document.getElementById('codexDetailNextBtn');
            if (nextBtn) nextBtn.addEventListener('click', () => this.stepItem(1));
            const claimBtn = document.getElementById('codexDetailClaimBtn');
            if (claimBtn) claimBtn.addEventListener('click', () => GameSync.claimCodex(item.id));
            const navBtn = document.getElementById('codexDetailNavBtn');
            if (navBtn) {
                navBtn.addEventListener('click', () => {
                    GameSync.setTrackedCodex(item.id);
                    this.close();
                    if (typeof window.onCodexNavigate === 'function') {
                        try { window.onCodexNavigate(item); } catch (err) { }
                    }
                });
            }
        }
    };

    const MinigameGuideUI = {
        _mounted: false,
        _target: null,
        _reopened: false,

        _resolveTarget: function () {
            if (document.getElementById('escapeTutorialModal')) {
                return {
                    id: 'escapeTutorialModal',
                    btnId: 'btnStartEscapeTutorial',
                    startLabel: '⚔️ ĐÃ HIỂU — BẮT ĐẦU VƯỢT THỬ THÁCH [SPACE]',
                    isBlocked: () => {
                        const s = window.escapeState;
                        return !s || s.gameOver || s.victory || !!(window.Mg1IntroCutscene && window.Mg1IntroCutscene.active);
                    },
                    setPaused: (paused) => { if (window.escapeState) window.escapeState.isPaused = paused; },
                    closeFn: () => { if (typeof window.closeEscapeTutorial === 'function') window.closeEscapeTutorial(); }
                };
            }
            if (document.getElementById('raftTutorialModal')) {
                return {
                    id: 'raftTutorialModal',
                    btnId: 'btnStartRaftTutorial',
                    startLabel: '🌊 BẮT ĐẦU VƯỢT SUỐI NGẦM [SPACE / CLICK]',
                    isBlocked: () => {
                        const s = window.RaftEscort;
                        return !s || !s.active || s.gameOver || s.victory || !!(window.Mg2IntroCutscene && window.Mg2IntroCutscene.active);
                    },
                    setPaused: (paused) => { if (window.RaftEscort) window.RaftEscort.isPaused = paused; },
                    closeFn: () => { if (typeof window.closeRaftTutorial === 'function') window.closeRaftTutorial(); }
                };
            }
            if (document.getElementById('pillarTutorialModal')) {
                return {
                    id: 'pillarTutorialModal',
                    btnId: 'btnStartPillarTutorial',
                    startLabel: '🎋 BƯỚC VÀO TRẬN ĐỊA ĐẶT BẪY [SPACE / CLICK]',
                    isBlocked: () => {
                        const s = window.PillarDefense;
                        return !s || !s.active || s.gameOver || s.victory || !!s._nightQuizOpen || !!(window.Mg3IntroCutscene && window.Mg3IntroCutscene.active);
                    },
                    setPaused: (paused) => { if (window.PillarDefense) window.PillarDefense.isPaused = paused; },
                    closeFn: () => { if (typeof window.closePillarTutorial === 'function') window.closePillarTutorial(); }
                };
            }
            if (document.getElementById('fireflyMazeTutorialModal')) {
                return {
                    id: 'fireflyMazeTutorialModal',
                    btnId: null,
                    startLabel: '🌌 BẮT ĐẦU VƯỢT MÊ CUNG [SPACE / CLICK]',
                    isBlocked: () => {
                        const s = window.FireflyMaze;
                        return !s || !s.active || s.gameOver || s.victory || !!(window.Mg4TrapdoorCutscene && window.Mg4TrapdoorCutscene.active);
                    },
                    setPaused: (paused) => { if (window.FireflyMaze) window.FireflyMaze.isPaused = paused; },
                    closeFn: () => { if (typeof window.closeFireflyMazeTutorial === 'function') window.closeFireflyMazeTutorial(); }
                };
            }
            if (document.getElementById('tutorialModal') && document.getElementById('btnStartCellarTutorial')) {
                return {
                    id: 'tutorialModal',
                    btnId: 'btnStartCellarTutorial',
                    startLabel: '🏛️ BẮT ĐẦU CHẠY TRỐN NGAY! [SPACE]',
                    isBlocked: () => {
                        const s = window.CellarGame;
                        return !s || !s.active || s.gameOver || s.victory;
                    },
                    setPaused: (paused) => { if (window.CellarGame) window.CellarGame.guidePaused = paused; },
                    closeFn: () => { if (typeof window.startGame === 'function') window.startGame(); }
                };
            }
            return null;
        },

        isOpen: function () {
            if (!this._target) return false;
            const modal = document.getElementById(this._target.id);
            if (!modal || modal.classList.contains('hidden')) return false;
            const st = window.getComputedStyle ? window.getComputedStyle(modal) : null;
            return !st || (st.display !== 'none' && st.visibility !== 'hidden');
        },

        open: function () {
            const t = this._target;
            if (!t || t.isBlocked()) return;
            if (CulturalCodexUI.isOpen && CulturalCodexUI.isOpen()) return;
            const modal = document.getElementById(t.id);
            if (!modal) return;
            this._reopened = true;
            t.setPaused(true);
            if (window.keys) {
                for (const k in window.keys) window.keys[k] = false;
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            modal.style.display = 'flex';
            const btn = t.btnId ? document.getElementById(t.btnId) : modal.querySelector('.mg-guide-cta');
            if (btn) btn.textContent = '▶ TIẾP TỤC CHƠI [SPACE / H / ESC]';
            CulturalCodexUI._syncFloatingVisibility();
        },

        close: function () {
            const t = this._target;
            if (!t || !this.isOpen()) return;
            const btn = t.btnId ? document.getElementById(t.btnId) : document.getElementById(t.id)?.querySelector('.mg-guide-cta');
            t.closeFn();
            if (this._reopened && btn && t.startLabel) {
                btn.textContent = t.startLabel;
            }
            this._reopened = false;
            CulturalCodexUI._syncFloatingVisibility();
        },

        toggle: function () {
            if (this.isOpen()) this.close();
            else this.open();
        },

        init: function () {
            if (this._mounted) return;
            const t = this._resolveTarget();
            if (!t) return;
            this._mounted = true;
            this._target = t;

            const row = document.getElementById('codexFloatingBtnRow');
            if (row && !document.getElementById('mgGuideFloatingBtn')) {
                const guideBtn = document.createElement('button');
                guideBtn.id = 'mgGuideFloatingBtn';
                guideBtn.type = 'button';
                guideBtn.title = 'Xem Lại Hướng Dẫn Mini-game [H]';
                guideBtn.innerHTML = '<span>📖</span><span>[H] Hướng Dẫn</span>';
                guideBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.toggle();
                });
                row.appendChild(guideBtn);
            }

            window.addEventListener('keydown', (e) => {
                const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
                if (CulturalCodexUI.isOpen && CulturalCodexUI.isOpen()) return;
                if (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
                    if (this.isOpen()) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this.close();
                    } else if (!t.isBlocked()) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this.open();
                    }
                } else if (e.code === 'Escape' && this.isOpen() && this._reopened) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    this.close();
                }
            }, true);
        }
    };

    // =========================================================================
    // DEVICE MODE MANAGER (MOBILE / PC SELECTION & UNIVERSAL MOBILE TOUCH UI)
    // =========================================================================
    const DeviceModeManager = {
        _cssInjected: false,
        _gamepadMounted: false,
        _padInterval: null,

        _injectStyles: function () {
            if (this._cssInjected || document.getElementById('cotuDeviceResponsiveCSS')) {
                this._cssInjected = true;
                return;
            }
            this._cssInjected = true;
            const style = document.createElement('style');
            style.id = 'cotuDeviceResponsiveCSS';
            style.textContent = `
                /* Device switcher pill in floating HUD row */
                #cotuDeviceSwitchBtn {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 11px;
                    border-radius: 999px;
                    background: linear-gradient(180deg, rgba(15, 23, 42, 0.92), rgba(2, 6, 23, 0.95));
                    border: 1.5px solid rgba(56, 189, 248, 0.55);
                    color: #bae6fd;
                    font-size: 11.5px;
                    font-weight: 800;
                    cursor: pointer;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.45);
                    transition: transform 0.15s ease, border-color 0.15s ease;
                    user-select: none;
                }
                #cotuDeviceSwitchBtn:hover {
                    border-color: #fde047;
                    transform: translateY(-1px);
                }

                /* Mobile Gameplay Mode Layout Overrides */
                html.device-mobile body {
                    touch-action: manipulation;
                    -webkit-touch-callout: none;
                    overscroll-behavior: none;
                }
                html.device-mobile #gameCanvas {
                    touch-action: none;
                }
                html.device-mobile #controlsHintBar,
                html.device-mobile #interactHint,
                html.device-mobile #actionDeck,
                html.device-mobile #mobileSprintBtn {
                    display: none !important;
                }
                html.device-mobile #touchControls {
                    display: flex !important;
                    bottom: 22px !important;
                    left: 8px !important;
                    z-index: 45 !important;
                }
                html.device-mobile #joystickZone {
                    width: 96px !important;
                    height: 96px !important;
                    background: rgba(15, 23, 42, 0.72) !important;
                    border: 2px solid rgba(103, 232, 249, 0.62) !important;
                    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.55) !important;
                }
                html.device-mobile #joystickKnob {
                    width: 38px !important;
                    height: 38px !important;
                    background: radial-gradient(circle, #e0f2fe 0%, #38bdf8 75%) !important;
                    border: 2px solid #ffffff !important;
                }

                /* Ultra-compact Top Floating Pills & HUD Scaling on Mobile */
                html.device-mobile #codexFloatingBtnRow {
                    gap: 3px !important;
                    flex-wrap: nowrap !important;
                }
                html.device-mobile #codexFloatingWrapper button,
                html.device-mobile #codexFloatingBtn,
                html.device-mobile #cotuDeviceSwitchBtn,
                html.device-mobile #cotuCloudBtn {
                    padding: 2px 6px !important;
                    font-size: 8.5px !important;
                    border-radius: 7px !important;
                    gap: 3px !important;
                }
                html.device-mobile #codexRedDot {
                    width: 11px !important;
                    height: 11px !important;
                    min-width: 11px !important;
                    font-size: 8px !important;
                }
                html.device-mobile #hudContainer {
                    top: 24px !important;
                    left: 5px !important;
                    gap: 3px !important;
                    transform: scale(0.58);
                    transform-origin: top left;
                }
                html.device-mobile #vitalCard {
                    max-width: 185px !important;
                    padding: 5px 8px !important;
                }
                html.device-mobile #questTrackerBar {
                    top: 5px !important;
                    right: 5px !important;
                    max-width: 220px !important;
                    padding: 5px 8px !important;
                    transform: scale(0.58);
                    transform-origin: top right;
                }
                html.device-mobile #questTrackerBar .text-xs {
                    font-size: 10px !important;
                }
                html.device-mobile #dayNightHud {
                    bottom: auto !important;
                    top: 4px !important;
                    left: 50% !important;
                    transform: translateX(-50%) scale(0.60) !important;
                    transform-origin: top center;
                }
                html.device-mobile #bossHpHud {
                    top: 28px !important;
                    transform: translateX(-50%) scale(0.60) !important;
                    transform-origin: top center;
                }
                html.device-mobile #zoneBanner {
                    top: 22px !important;
                    transform: translateX(-50%) scale(0.58) !important;
                    transform-origin: top center;
                }
                html.device-mobile #nightFallBanner {
                    top: 24px !important;
                    transform: translateX(-50%) scale(0.52) !important;
                    transform-origin: top center;
                }
                html.device-mobile #questBigNotifyBanner {
                    top: 20px !important;
                    max-width: 72vw !important;
                }
                html.device-mobile #questBigNotifyCard {
                    transform: scale(0.45) !important;
                    transform-origin: top center;
                }
                html.device-mobile #zoneBannerText {
                    font-size: 11px !important;
                }
                html.device-mobile #actionButtonsContainer,
                html.device-mobile #runActionContainer {
                    bottom: 22px !important;
                    right: 8px !important;
                    gap: 4px !important;
                    flex-wrap: wrap !important;
                    justify-content: flex-end !important;
                    max-width: 56vw !important;
                    z-index: 42 !important;
                    transform: scale(0.64);
                    transform-origin: bottom right;
                }
                html.device-mobile #actionButtonsContainer button,
                html.device-mobile #runActionContainer button {
                    padding: 5px 9px !important;
                    min-height: 34px !important;
                }
                html.device-mobile #playerHudPanel {
                    top: 4px !important;
                    left: 4px !important;
                    max-width: 205px !important;
                    transform: scale(0.56);
                    transform-origin: top left;
                }
                html.device-mobile #pillarAuraBadge {
                    display: none !important;
                }
                html.device-mobile #bossHudPanel {
                    top: 4px !important;
                    width: 44vw !important;
                    max-width: 220px !important;
                    transform: translateX(-50%) !important;
                    transform-origin: top center;
                }
                html.device-mobile #audioToggleBtn,
                html.device-mobile #villageReturnBtn {
                    padding: 2px 6px !important;
                    font-size: 9px !important;
                }
                html.device-mobile #culturalSnippetBanner {
                    bottom: auto !important;
                    top: 34px !important;
                    right: 4px !important;
                    width: 150px !important;
                    transform: scale(0.55);
                    transform-origin: top right;
                }
                html.device-mobile #warningBanner,
                html.device-mobile #parryBanner {
                    position: fixed !important;
                    top: 34px !important;
                    left: 50% !important;
                    transform: translateX(-50%) scale(0.50) !important;
                    transform-origin: top center;
                    white-space: nowrap !important;
                }
                html.device-mobile #pillarInteractHint {
                    bottom: 24px !important;
                    transform: translateX(-50%) scale(0.58) !important;
                    transform-origin: bottom center;
                }
                /* Compact Minigame UIs (MG1, MG2, MG3, MG4 P1 & P2) */
                html.device-mobile #mg1ActionButtons {
                    bottom: 22px !important;
                    right: 6px !important;
                    gap: 4px !important;
                    transform: scale(0.56);
                    transform-origin: bottom right;
                }
                html.device-mobile #mg1CulturalToast {
                    top: 34px !important;
                    transform: translateX(-50%) scale(0.66) !important;
                    transform-origin: top center;
                }
                html.device-mobile #fireflyMazeHUD > div:first-child,
                html.device-mobile #raftEscortHUD > div:first-child,
                html.device-mobile #pillarDefenseHUD > div:first-child,
                html.device-mobile #mg4P2HudLayer > div:first-child {
                    gap: 4px !important;
                    top: 3px !important;
                    transform: scale(0.52) !important;
                    transform-origin: top center;
                }
                html.device-mobile #mg4P2HudLayer > div:first-child {
                    width: 175% !important;
                    margin-left: -37.5% !important;
                }
                html.device-mobile #fireflyMazeHUD .minimal-panel,
                html.device-mobile #raftEscortHUD .minimal-panel,
                html.device-mobile #pillarDefenseHUD .minimal-panel {
                    padding: 3px 6px !important;
                }
                html.device-mobile #raftComboBadge {
                    top: 38px !important;
                    transform: translateX(-50%) scale(0.62) !important;
                }
                html.device-mobile #codexNotificationToast {
                    top: 10px !important;
                    zoom: 0.52 !important;
                }
                html.device-mobile #cheatNotificationToast {
                    top: 14px !important;
                    zoom: 0.56 !important;
                }
                html.device-mobile #raftEscortHUD > div:nth-child(3) {
                    bottom: 46px !important;
                    left: 50% !important;
                    width: max-content !important;
                    white-space: nowrap !important;
                    transform: translateX(-50%) scale(0.52) !important;
                    transform-origin: bottom center;
                }
                html.device-mobile #raftEscortHUD > div:last-child {
                    bottom: 18px !important;
                    left: 50% !important;
                    width: max-content !important;
                    white-space: nowrap !important;
                    flex-wrap: nowrap !important;
                    transform: translateX(-50%) scale(0.48) !important;
                    transform-origin: bottom center;
                }
                html.device-mobile #pillarDefenseHUD > div:last-child {
                    left: 56% !important;
                    width: 82vw !important;
                    bottom: 18px !important;
                    transform: translateX(-50%) scale(0.50) !important;
                    transform-origin: bottom center;
                }
                html.device-mobile #fireflyMazeHUD > div:last-child,
                html.device-mobile #mg4P2HudLayer > div:last-child {
                    bottom: 18px !important;
                    transform: scale(0.56) !important;
                    transform-origin: bottom center;
                }
                html.device-mobile #fireflyMazeHUD > div:last-child {
                    transform: translateX(-50%) scale(0.56) !important;
                }
                html.device-mobile #mazeHallucinationAlert,
                html.device-mobile #lungeWarning,
                html.device-mobile #forkClueToast {
                    transform: scale(0.58) !important;
                    transform-origin: center center;
                }
                html.device-mobile #escapeTutorialModal > div,
                html.device-mobile #escapeGameOverModal > div,
                html.device-mobile #escapeVictoryModal > div,
                html.device-mobile #mg1HeritageWarnModal > div,
                html.device-mobile #raftTutorialModal > div,
                html.device-mobile #raftGameOverModal > div,
                html.device-mobile #raftVictoryModal > div,
                html.device-mobile #raftRepairQuizModal > div,
                html.device-mobile #pillarTutorialModal > div,
                html.device-mobile #pillarGameOverModal > div,
                html.device-mobile #pillarVictoryModal > div,
                html.device-mobile #mg3NightCultureModal > div,
                html.device-mobile #fireflyMazeTutorialModal > div,
                html.device-mobile #tutorialModal > div,
                html.device-mobile #gameOverModal > div,
                html.device-mobile #victoryModal > div,
                html.device-mobile #chestPuzzleModal > div,
                html.device-mobile #heritageLeaveWarnModal > div,
                html.device-mobile #culturalStationModal > div,
                html.device-mobile #instrumentRackModal > div,
                html.device-mobile #noiLyModal > div,
                html.device-mobile #vnHistoryModal > div,
                html.device-mobile #mgGuideModalCard {
                    transform: scale(0.66) !important;
                    transform-origin: center center;
                    max-height: 118vh !important;
                    overflow-y: auto !important;
                }

                /* Extra-Compact Sổ Tay Di Sản (#codexModal) on Mobile */
                html.device-mobile #codexModal {
                    padding: 4px !important;
                }
                html.device-mobile .codex-panel {
                    width: 56vw !important;
                    max-width: 340px !important;
                    height: 64vh !important;
                    border-radius: 8px !important;
                    border-left-width: 3px !important;
                }
                html.device-mobile .codex-brocade-bar {
                    height: 3px !important;
                }
                html.device-mobile .codex-header {
                    padding: 4px 8px !important;
                    gap: 4px !important;
                }
                html.device-mobile .codex-header h2 {
                    font-size: 9.5px !important;
                }
                html.device-mobile #codexProgressPill,
                html.device-mobile #codexHonorBadge {
                    font-size: 8px !important;
                    padding: 1px 5px !important;
                }
                html.device-mobile #codexClaimStatusText {
                    display: none !important;
                }
                html.device-mobile #codexCloseBtn {
                    padding: 2px 6px !important;
                    font-size: 8.5px !important;
                }
                html.device-mobile #codexSearchBar {
                    padding: 3px 8px 0 !important;
                    gap: 4px !important;
                }
                html.device-mobile #codexSearchInput {
                    padding: 3px 6px !important;
                    font-size: 9px !important;
                }
                html.device-mobile .codex-tabs {
                    padding: 3px 8px !important;
                    gap: 3px !important;
                    flex-wrap: nowrap !important;
                    overflow-x: auto !important;
                }
                html.device-mobile .codex-tab-btn {
                    padding: 2px 6px !important;
                    font-size: 8px !important;
                    white-space: nowrap !important;
                    flex-shrink: 0 !important;
                }
                html.device-mobile .codex-grid {
                    padding: 5px 8px !important;
                    grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)) !important;
                    gap: 5px !important;
                }
                html.device-mobile .codex-card {
                    border-radius: 6px !important;
                    font-size: 8.5px !important;
                }
                html.device-mobile .codex-card > div {
                    padding: 4px 6px !important;
                }
                html.device-mobile .codex-claim-btn {
                    padding: 3px 5px !important;
                    font-size: 8px !important;
                }
                html.device-mobile .codex-detail-toolbar {
                    padding: 3px 6px !important;
                }
                html.device-mobile .codex-detail-navbtn {
                    padding: 2px 6px !important;
                    font-size: 8px !important;
                }
                html.device-mobile .codex-detail-body {
                    grid-template-columns: 112px 1fr !important;
                    padding: 5px 7px !important;
                    gap: 6px !important;
                    font-size: 9px !important;
                }

                /* Much Smaller Dialogue, Text Boxes & Cutscenes ("khung chữ") on Mobile */
                html.device-mobile #villageConfrontationModal > div:last-child,
                html.device-mobile #dialogueBox > div:last-child,
                html.device-mobile #festivalCutsceneOverlay > div:last-child,
                html.device-mobile #spiritWakeCutsceneModal > div:last-child,
                html.device-mobile #treeSightCutsceneModal > div:last-child,
                html.device-mobile #chap0CodexModal > div:last-child,
                html.device-mobile #preEndingCutscene > div:last-child,
                html.device-mobile #spiritUiGuideModal {
                    bottom: 14px !important;
                    padding-left: 6px !important;
                    padding-right: 6px !important;
                    padding-bottom: 12px !important;
                }
                html.device-mobile #villageConfrontationModal > div:first-child,
                html.device-mobile #vnCharacterStage {
                    bottom: 52px !important;
                    height: 36vh !important;
                    max-height: 118px !important;
                }
                html.device-mobile #wakeVnPortraitImg,
                html.device-mobile #treeSightPortraitImg {
                    max-height: 22vh !important;
                }
                html.device-mobile .vn-name-tab {
                    margin-left: 6px !important;
                    padding: 1px 6px !important;
                    border-radius: 6px 6px 0 0 !important;
                    gap: 3px !important;
                }
                html.device-mobile .vn-name-tab h3,
                html.device-mobile #festivalCutsceneSpeaker,
                html.device-mobile #wakeSpeakerName,
                html.device-mobile #treeSightSpeakerName,
                html.device-mobile #fallingSpeakerName,
                html.device-mobile #chap0CodexSpeaker,
                html.device-mobile #mg3CutsceneSpeakerName,
                html.device-mobile #mg4CutsceneSpeakerName {
                    font-size: 9.5px !important;
                }
                html.device-mobile .vn-name-tab span {
                    font-size: 7.5px !important;
                    padding: 1px 4px !important;
                }
                html.device-mobile #confrontPortrait,
                html.device-mobile #dialoguePortrait,
                html.device-mobile #wakeSpeakerPortrait,
                html.device-mobile #treeSightSpeakerIcon,
                html.device-mobile #festivalCutscenePortrait {
                    width: 14px !important;
                    height: 14px !important;
                    font-size: 9px !important;
                }
                html.device-mobile .vn-speech-card {
                    border-radius: 8px !important;
                    max-height: 21vh !important;
                    overflow-y: auto !important;
                    background: rgba(10, 14, 24, 0.78) !important;
                }
                html.device-mobile #villageConfrontationModal > div:last-child > div,
                html.device-mobile #dialogueBox > div:last-child > div,
                html.device-mobile #dialogueBox.vn-speech-card,
                html.device-mobile #festivalCutsceneOverlay > div:last-child,
                html.device-mobile #introFallingCutscene .max-w-3xl,
                html.device-mobile #introFallingCutscene .max-w-4xl,
                html.device-mobile #preEndingCutscene .max-w-3xl,
                html.device-mobile #preEndingCutscene .max-w-4xl,
                html.device-mobile #spiritWakeCutsceneModal .max-w-3xl,
                html.device-mobile #treeSightCutsceneModal .max-w-3xl,
                html.device-mobile #chap0CodexModal .max-w-2xl,
                html.device-mobile #mg1IntroCutsceneOverlay .max-w-xl,
                html.device-mobile #mg1IntroCutsceneOverlay .max-w-3xl,
                html.device-mobile #mg2IntroCutsceneOverlay .max-w-xl,
                html.device-mobile #mg2IntroCutsceneOverlay .max-w-3xl,
                html.device-mobile #mg3IntroCutsceneOverlay .max-w-3xl,
                html.device-mobile #mg3IntroCutsceneOverlay .max-w-4xl,
                html.device-mobile #mg4IntroCutsceneOverlay .max-w-3xl,
                html.device-mobile #mg4IntroCutsceneOverlay .max-w-4xl {
                    max-width: 46vw !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                    padding-bottom: 4px !important;
                }
                html.device-mobile .vn-speech-card > div:last-child,
                html.device-mobile #mg1IntroCutsceneOverlay .minimal-panel.rounded-xl,
                html.device-mobile #mg2IntroCutsceneOverlay .minimal-panel.rounded-xl {
                    padding: 4px 8px !important;
                    min-height: 0 !important;
                    gap: 3px !important;
                }
                html.device-mobile .vn-speech-card .pb-3,
                html.device-mobile .vn-speech-card .mb-3,
                html.device-mobile .vn-speech-card .mt-3,
                html.device-mobile .vn-speech-card .mt-4,
                html.device-mobile .vn-speech-card .pt-3 {
                    padding-top: 2px !important;
                    padding-bottom: 2px !important;
                    margin-top: 2px !important;
                    margin-bottom: 2px !important;
                }
                html.device-mobile .vn-text-readable,
                html.device-mobile #confrontContent,
                html.device-mobile #dialogueContent,
                html.device-mobile #dialogueText,
                html.device-mobile #festivalCutsceneText,
                html.device-mobile #wakeDialogueText,
                html.device-mobile #treeSightDialogueText,
                html.device-mobile #fallingDialogueText,
                html.device-mobile #chap0CodexDialogueText,
                html.device-mobile #mg1IntroText,
                html.device-mobile #mg2IntroText,
                html.device-mobile #mg3CutsceneText,
                html.device-mobile #mg4CutsceneText {
                    font-size: 9px !important;
                    line-height: 1.24 !important;
                    min-height: 0 !important;
                    padding-right: 2px !important;
                }
                html.device-mobile .vn-speech-card button {
                    padding: 2px 6px !important;
                    font-size: 8.5px !important;
                    border-radius: 5px !important;
                }
                html.device-mobile #cutsceneOverlay > div:last-child {
                    max-width: 210px !important;
                }
                html.device-mobile #cutsceneOverlay #cutsceneDialogueText,
                html.device-mobile #mg1IntroCutsceneOverlay .vn-speech-card,
                html.device-mobile #mg2IntroCutsceneOverlay .vn-speech-card {
                    font-size: 8.5px !important;
                    line-height: 1.22 !important;
                }
                html.device-mobile #mg3IntroCutsceneOverlay > div:first-child > div,
                html.device-mobile #mg4IntroCutsceneOverlay > div:nth-child(3) {
                    padding: 4px 10px !important;
                }
                html.device-mobile #mg3CutsceneImgLeft,
                html.device-mobile #mg3CutsceneImgRight,
                html.device-mobile #mg4CutsceneImgLeft,
                html.device-mobile #mg4CutsceneImgRight {
                    max-height: 25vh !important;
                }
                html.device-mobile #pitchBlackAmnesiaOverlay {
                    padding: 10px 14px !important;
                }
                html.device-mobile #pitchBlackAmnesiaOverlay h1,
                html.device-mobile #pitchBlackAmnesiaOverlay h2 {
                    font-size: 14px !important;
                }
                html.device-mobile #pitchBlackAmnesiaOverlay p {
                    font-size: 10.5px !important;
                    line-height: 1.32 !important;
                }
                html.device-mobile .cotu-cloud-panel {
                    padding: 10px 12px !important;
                    max-width: 390px !important;
                    font-size: 11px !important;
                }

                /* Universal Virtual Gamepad Overlay (MG1-4 & Final Boss) */
                #cotuMobileGamepad {
                    position: fixed;
                    inset: 0;
                    z-index: 45;
                    pointer-events: none;
                    display: none;
                    user-select: none;
                    -webkit-user-select: none;
                }
                html.device-mobile #cotuMobileGamepad.is-active {
                    display: block;
                }
                .mgp-joy-base {
                    position: fixed;
                    bottom: 22px;
                    left: 8px;
                    width: 96px;
                    height: 96px;
                    border-radius: 999px;
                    background: radial-gradient(circle, rgba(15, 23, 42, 0.55) 0%, rgba(15, 23, 42, 0.82) 100%);
                    border: 2px solid rgba(103, 232, 249, 0.62);
                    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.55), inset 0 0 12px rgba(56, 189, 248, 0.22);
                    pointer-events: auto;
                    touch-action: none;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .mgp-joy-knob {
                    width: 38px;
                    height: 38px;
                    border-radius: 999px;
                    background: radial-gradient(circle at 35% 30%, #ffffff 0%, #38bdf8 68%, #0284c7 100%);
                    border: 2px solid rgba(255, 255, 255, 0.85);
                    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.5);
                    pointer-events: none;
                }
                .mgp-actions {
                    position: fixed;
                    bottom: 22px;
                    right: 8px;
                    display: grid;
                    grid-template-columns: repeat(2, auto);
                    gap: 4px;
                    align-items: end;
                    justify-items: end;
                    pointer-events: none;
                }
                .mgp-btn {
                    pointer-events: auto;
                    touch-action: none;
                    min-width: 44px;
                    min-height: 30px;
                    padding: 3px 6px;
                    border-radius: 10px;
                    background: linear-gradient(180deg, rgba(15, 23, 42, 0.9), rgba(2, 6, 23, 0.95));
                    border: 1.5px solid rgba(251, 191, 36, 0.65);
                    color: #fef3c7;
                    font-weight: 800;
                    font-size: 8.5px;
                    line-height: 1.1;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 1px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.55);
                    transition: transform 0.08s ease, filter 0.1s ease;
                    cursor: pointer;
                }
                .mgp-btn > span:first-child {
                    font-size: 11px !important;
                }
                .mgp-btn:active,
                .mgp-btn.is-pressed {
                    transform: scale(0.92);
                    filter: brightness(1.25);
                    border-color: #fde047;
                }
                .mgp-btn-cyan { border-color: rgba(56, 189, 248, 0.72); color: #e0f2fe; }
                .mgp-btn-rose { border-color: rgba(244, 63, 94, 0.78); color: #ffe4e6; }
                .mgp-btn-emerald { border-color: rgba(52, 211, 153, 0.78); color: #d1fae5; }
                .mgp-btn-lg {
                    min-width: 54px;
                    min-height: 38px;
                    font-size: 9px;
                }

                /* Device Selector Overlay */
                #cotuDeviceSelectOverlay {
                    position: fixed;
                    inset: 0;
                    z-index: 10000000;
                    background: radial-gradient(circle at 50% 25%, rgba(30, 41, 59, 0.96), rgba(2, 6, 23, 0.98));
                    backdrop-filter: blur(10px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 10px;
                    overflow-y: auto;
                    user-select: none;
                }
                .cotu-dev-modal {
                    max-width: 680px;
                    width: 100%;
                    max-height: calc(100vh - 20px);
                    overflow-y: auto;
                    border-radius: 24px;
                    background: linear-gradient(160deg, #120d0a, #0b1322);
                    border: 2px solid rgba(251, 191, 36, 0.65);
                    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.8);
                    color: #f8fafc;
                }
                @media (max-height: 460px) {
                    .cotu-dev-modal-body { padding: 14px 18px 16px !important; }
                    .cotu-dev-modal-title { font-size: 19px !important; margin-bottom: 4px !important; }
                    .cotu-dev-modal-desc { font-size: 11.5px !important; margin-bottom: 12px !important; }
                    .cotu-dev-card { padding: 12px !important; }
                }
                .cotu-dev-card {
                    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
                }
                .cotu-dev-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 18px 38px rgba(0, 0, 0, 0.55);
                }

                /* Pitch-black Portrait Lock Overlay for Mobile (Landscape Only) */
                #cotuRotateLandscapeOverlay {
                    display: none;
                    position: fixed;
                    inset: 0;
                    width: 100vw;
                    height: 100vh;
                    z-index: 9999998;
                    background: #000000 !important;
                    color: #f8fafc;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    padding: 28px 24px;
                    gap: 14px;
                    user-select: none;
                    touch-action: none;
                }
                @keyframes cotuRotatePhone {
                    0%, 20% { transform: rotate(0deg); }
                    50%, 80% { transform: rotate(-90deg); }
                    100% { transform: rotate(0deg); }
                }
                .cotu-rotate-icon {
                    font-size: 58px;
                    display: inline-block;
                    animation: cotuRotatePhone 2.1s ease-in-out infinite;
                }
                @media (orientation: portrait) {
                    html.device-mobile:not(.cotu-selecting-device) #cotuRotateLandscapeOverlay {
                        display: flex !important;
                    }
                    html.device-mobile #cotuMobileGamepad,
                    html.device-mobile #touchControls {
                        display: none !important;
                    }
                }
                html.device-mobile.cotu-portrait-lock:not(.cotu-selecting-device) #cotuRotateLandscapeOverlay {
                    display: flex !important;
                }
                html.device-mobile.cotu-portrait-lock #cotuMobileGamepad,
                html.device-mobile.cotu-portrait-lock #touchControls {
                    display: none !important;
                }
            `;
            document.head.appendChild(style);
        },

        _detectPageProfile: function () {
            const p = (window.location.pathname || '').toLowerCase();
            const f = (p.split('/').pop() || '').replace(/\.html$/, '');
            if (!f || f === 'index') return 'launcher';
            if (f === 'chap0') return 'chap0';
            if (f === 'chap1' || f === 'lobby') return 'chap1';
            if (f === 'minigame1') return 'mg1';
            if (f === 'minigame2') return 'mg2';
            if (f === 'minigame3') return 'mg3';
            if (f === 'minigame4_phase2') return 'mg4_p2';
            if (f === 'minigame4') return 'mg4_p1';
            if (f === 'final_boss') return 'final_boss';
            return 'other';
        },

        _setVirtualMove: function (dx, dy) {
            const targets = [];
            if (window.keys && typeof window.keys === 'object') targets.push(window.keys);
            if (window.Game && window.Game.keys && window.Game.keys !== window.keys) targets.push(window.Game.keys);

            const left = dx < -0.18;
            const right = dx > 0.18;
            const up = dy < -0.18;
            const down = dy > 0.18;

            for (let i = 0; i < targets.length; i++) {
                const k = targets[i];
                k.KeyA = left; k.ArrowLeft = left;
                k.KeyD = right; k.ArrowRight = right;
                k.KeyW = up; k.ArrowUp = up;
                k.KeyS = down; k.ArrowDown = down;
            }
        },

        _setVirtualKey: function (code, pressed) {
            if (window.keys && typeof window.keys === 'object') window.keys[code] = !!pressed;
            if (window.Game && window.Game.keys) window.Game.keys[code] = !!pressed;
        },

        _mountGamepad: function () {
            const profile = this._detectPageProfile();
            if (profile === 'launcher' || profile === 'chap0' || profile === 'chap1' || profile === 'other') {
                return;
            }
            if (this._gamepadMounted || document.getElementById('cotuMobileGamepad')) return;
            this._gamepadMounted = true;

            const root = document.createElement('div');
            root.id = 'cotuMobileGamepad';

            // 1. Left Joystick (shared across MG1, MG2, MG3, MG4 P1/P2, Final Boss)
            const joyBase = document.createElement('div');
            joyBase.className = 'mgp-joy-base';
            joyBase.id = 'mgpJoyBase';
            const joyKnob = document.createElement('div');
            joyKnob.className = 'mgp-joy-knob';
            joyBase.appendChild(joyKnob);
            root.appendChild(joyBase);

            let activePid = null;
            let activeTid = null;
            let slideEdgeFired = false;
            let jumpEdgeFired = false;
            const self = this;

            const updateJoy = (clientX, clientY) => {
                const rect = joyBase.getBoundingClientRect();
                const cx = rect.left + rect.width * 0.5;
                const cy = rect.top + rect.height * 0.5;
                const maxR = Math.max(28, rect.width * 0.36);
                let dx = clientX - cx;
                let dy = clientY - cy;
                const dist = Math.hypot(dx, dy);
                if (dist > maxR) {
                    dx = (dx / dist) * maxR;
                    dy = (dy / dist) * maxR;
                }
                joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
                const nx = dx / maxR;
                const ny = dy / maxR;
                self._setVirtualMove(nx, ny);

                // Page-specific edge gestures (flick down to slide in MG1, flick up to jump in Boss Phase 1)
                if (profile === 'mg1') {
                    if (ny > 0.62 && !slideEdgeFired && typeof window.handleMetroidvaniaSlide === 'function') {
                        slideEdgeFired = true;
                        window.handleMetroidvaniaSlide();
                    } else if (ny < 0.3) {
                        slideEdgeFired = false;
                    }
                } else if (profile === 'final_boss' && window.Game && window.Game.phase === 1) {
                    if (ny < -0.62 && !jumpEdgeFired && window.PlayerCombat && typeof window.PlayerCombat.requestJump === 'function') {
                        jumpEdgeFired = true;
                        window.PlayerCombat.requestJump();
                    } else if (ny > -0.3) {
                        jumpEdgeFired = false;
                    }
                }
            };

            const resetJoy = () => {
                activePid = null;
                activeTid = null;
                slideEdgeFired = false;
                jumpEdgeFired = false;
                joyKnob.style.transform = 'translate(0px, 0px)';
                self._setVirtualMove(0, 0);
            };

            joyBase.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                activePid = e.pointerId;
                try { joyBase.setPointerCapture(e.pointerId); } catch (err) { }
                updateJoy(e.clientX, e.clientY);
            });
            window.addEventListener('pointermove', (e) => {
                if (activePid === null || activePid !== e.pointerId) return;
                updateJoy(e.clientX, e.clientY);
            });
            window.addEventListener('pointerup', (e) => { if (activePid !== null && activePid === e.pointerId) resetJoy(); });
            window.addEventListener('pointercancel', (e) => { if (activePid !== null && activePid === e.pointerId) resetJoy(); });

            // Touch fallback for WebViews / mobile Safari multi-touch when pointer capture isn't active
            joyBase.addEventListener('touchstart', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (activePid !== null) return;
                const t = e.changedTouches && e.changedTouches[0];
                if (!t) return;
                activeTid = t.identifier;
                updateJoy(t.clientX, t.clientY);
            }, { passive: false });
            window.addEventListener('touchmove', (e) => {
                if (activeTid === null) return;
                for (let i = 0; i < e.touches.length; i++) {
                    if (e.touches[i].identifier === activeTid) {
                        e.preventDefault();
                        updateJoy(e.touches[i].clientX, e.touches[i].clientY);
                        break;
                    }
                }
            }, { passive: false });
            const endTouch = (e) => {
                if (activeTid === null) return;
                for (let i = 0; i < e.changedTouches.length; i++) {
                    if (e.changedTouches[i].identifier === activeTid) {
                        resetJoy();
                        break;
                    }
                }
            };
            window.addEventListener('touchend', endTouch, { passive: true });
            window.addEventListener('touchcancel', endTouch, { passive: true });

            // 2. Right Thumb Action Buttons customized per game page
            const actBox = document.createElement('div');
            actBox.className = 'mgp-actions';

            const makeBtn = (id, icon, label, cls, opts) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.id = id;
                b.className = 'mgp-btn ' + (cls || '');
                b.innerHTML = `<span style="font-size:17px;line-height:1;">${icon}</span><span>${label}</span>`;
                b.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    b.classList.add('is-pressed');
                    if (opts && opts.holdKey) self._setVirtualKey(opts.holdKey, true);
                    if (opts && opts.onDown) opts.onDown();
                });
                const release = (e) => {
                    if (e) e.stopPropagation();
                    b.classList.remove('is-pressed');
                    if (opts && opts.holdKey) self._setVirtualKey(opts.holdKey, false);
                    if (opts && opts.onUp) opts.onUp();
                };
                b.addEventListener('pointerup', release);
                b.addEventListener('pointercancel', release);
                b.addEventListener('pointerleave', release);
                return b;
            };

            if (profile === 'mg2') {
                actBox.appendChild(makeBtn('mgpBtnSprintMg2', '⚡', 'CHẠY', 'mgp-btn-lg', { holdKey: 'ShiftLeft' }));
            } else if (profile === 'mg3') {
                actBox.appendChild(makeBtn('mgpBtnSprintMg3', '⚡', 'CHẠY', 'mgp-btn-lg', { holdKey: 'ShiftLeft' }));
                actBox.appendChild(makeBtn('mgpBtnWeapon', '🔥', 'ĐỔI ĐẠN', 'mgp-btn-rose', {
                    onDown: () => {
                        if (typeof window.togglePillarWeapon === 'function') window.togglePillarWeapon();
                    }
                }));
            } else if (profile === 'mg4_p1') {
                actBox.appendChild(makeBtn('mgpBtnBait', '🔥', 'MỒI LỬA', 'mgp-btn-rose', {
                    onDown: () => {
                        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
                        self._setVirtualKey('KeyF', true);
                    },
                    onUp: () => self._setVirtualKey('KeyF', false)
                }));
                actBox.appendChild(makeBtn('mgpBtnSpirit', '✨', 'DẪN LỐI', 'mgp-btn-emerald', {
                    onDown: () => {
                        if (typeof window.triggerSpiritGuideSkill === 'function') window.triggerSpiritGuideSkill();
                    }
                }));
                actBox.appendChild(makeBtn('mgpBtnCrevice', '🪨', 'ẨN / LUỒN', 'mgp-btn-cyan', {
                    holdKey: 'KeyC',
                    onDown: () => {
                        self._setVirtualKey('Space', true);
                        setTimeout(() => self._setVirtualKey('Space', false), 140);
                    }
                }));
                actBox.appendChild(makeBtn('mgpBtnSprint', '⚡', 'CHẠY', 'mgp-btn-lg', { holdKey: 'ShiftLeft' }));
            } else if (profile === 'mg4_p2') {
                actBox.appendChild(makeBtn('mgpBtnSprintP2', '⚡', 'CHẠY NHANH', 'mgp-btn-lg', { holdKey: 'ShiftLeft' }));
            } else if (profile === 'final_boss') {
                const jumpBtn = makeBtn('mgpBtnBossJump', '⏫', 'NHẢY', 'mgp-btn-cyan', {
                    onDown: () => { if (window.PlayerCombat) window.PlayerCombat.requestJump(); }
                });
                actBox.appendChild(jumpBtn);
                actBox.appendChild(makeBtn('mgpBtnBossHeavy', '⚡', 'TRỌNG KÍCH', 'mgp-btn-rose', {
                    onDown: () => { if (window.PlayerCombat) window.PlayerCombat.heavyAttack(); }
                }));
                actBox.appendChild(makeBtn('mgpBtnBossDash', '💨', 'LƯỚT NÉ', 'mgp-btn-cyan', {
                    onDown: () => { if (window.PlayerCombat) window.PlayerCombat.dash(); }
                }));
                actBox.appendChild(makeBtn('mgpBtnBossCounter', '🛡️', 'PHẢN / [E]', 'mgp-btn-emerald', {
                    onDown: () => { if (window.PlayerCombat) window.PlayerCombat.interactOrCounter(); }
                }));
                actBox.appendChild(makeBtn('mgpBtnBossAttack', '⚔️', 'TẤN CÔNG', 'mgp-btn-lg', {
                    onDown: () => {
                        if (window.Game && window.Game.phase === 3 && window.Game.boss && window.Game.player) {
                            const b = window.Game.boss;
                            const p = window.Game.player;
                            p.aimAngle = Math.atan2(b.y - p.y, b.x - p.x);
                        }
                        if (window.PlayerCombat) window.PlayerCombat.lightAttack();
                    }
                }));
            }

            if (actBox.children.length > 0) {
                root.appendChild(actBox);
            }
            document.body.appendChild(root);
            this._profile = profile;
            this.syncGamepadVisibility();

            // Keep active state synced cleanly (only active while gameplay isn't blocked by modal/cutscene)
            if (this._padInterval) clearInterval(this._padInterval);
            this._padInterval = setInterval(() => this.syncGamepadVisibility(), 180);
        },

        _mountRotateOverlay: function () {
            if (!document.body || document.getElementById('cotuRotateLandscapeOverlay')) return;
            const rot = document.createElement('div');
            rot.id = 'cotuRotateLandscapeOverlay';
            rot.setAttribute('aria-live', 'polite');
            rot.innerHTML = `
                <div class="cotu-rotate-icon">📱</div>
                <div style="font-size:21px;font-weight:900;color:#fde68a;letter-spacing:0.6px;text-transform:uppercase;">
                    Vui Lòng Xoay Ngang Màn Hình
                </div>
                <div style="max-width:320px;font-size:13.5px;color:#cbd5e1;line-height:1.55;">
                    Chế độ Điện Thoại chỉ hỗ trợ chơi ở <strong>màn hình ngang</strong>. Hãy xoay ngang thiết bị để tiếp tục trải nghiệm.
                </div>
            `;
            document.body.appendChild(rot);
        },

        _syncPortraitLock: function () {
            const selecting = !!document.getElementById('cotuDeviceSelectOverlay');
            document.documentElement.classList.toggle('cotu-selecting-device', selecting);
            const isPortrait = !selecting && GameSync.isMobileMode() && (window.innerHeight > window.innerWidth);
            document.documentElement.classList.toggle('cotu-portrait-lock', isPortrait);
            if (document.body) {
                document.body.classList.toggle('cotu-portrait-lock', isPortrait);
            }
            this.syncGamepadVisibility();
        },

        _isOverlayShown: function (id) {
            const ov = document.getElementById(id);
            if (!ov || ov.classList.contains('hidden')) return false;
            const st = getComputedStyle(ov);
            return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
        },

        syncGamepadVisibility: function () {
            const el = document.getElementById('cotuMobileGamepad');
            if (!el) return;
            const profile = this._profile || this._detectPageProfile();
            const isMob = GameSync.isMobileMode();
            let shouldShow = isMob && !(window.innerHeight > window.innerWidth);
            if (shouldShow && window.CulturalCodexUI && window.CulturalCodexUI.isOpen && window.CulturalCodexUI.isOpen()) {
                shouldShow = false;
            }
            if (shouldShow && this._isOverlayShown('cotuCloudModal')) {
                shouldShow = false;
            }
            if (shouldShow) {
                const blockingOverlaysByProfile = {
                    mg1: ['mg1IntroCutsceneOverlay', 'escapeTutorialModal', 'escapeGameOverModal', 'escapeVictoryModal'],
                    mg2: ['mg2IntroCutsceneOverlay', 'raftTutorialModal', 'raftGameOverModal', 'raftVictoryModal', 'raftRepairQuizModal'],
                    mg3: ['mg3IntroCutsceneOverlay', 'pillarTutorialModal', 'mg3NightCultureModal', 'pillarGameOverModal', 'pillarVictoryModal'],
                    mg4_p1: ['mg4IntroCutsceneOverlay', 'fireflyMazeTutorialModal', 'fireflyMazeGameOverModal', 'fireflyMazeVictoryModal'],
                    mg4_p2: ['tutorialModal', 'gameOverModal', 'victoryModal']
                };
                const cutsceneActive =
                    (profile === 'mg1' && window.Mg1IntroCutscene && window.Mg1IntroCutscene.active) ||
                    (profile === 'mg2' && window.Mg2IntroCutscene && window.Mg2IntroCutscene.active) ||
                    (profile === 'mg3' && window.Mg3IntroCutscene && window.Mg3IntroCutscene.active) ||
                    (profile === 'mg4_p1' && window.Mg4TrapdoorCutscene && window.Mg4TrapdoorCutscene.active);
                const list = blockingOverlaysByProfile[profile] || [];
                if (cutsceneActive || list.some((id) => this._isOverlayShown(id))) {
                    shouldShow = false;
                }
            }
            if (shouldShow && profile === 'final_boss' && window.Game) {
                if (window.Game.cutsceneActive || window.Game.quizOpen || window.Game.isDefeat || window.Game.isVictory) {
                    shouldShow = false;
                }
                const jb = document.getElementById('mgpBtnBossJump');
                if (jb) jb.style.display = (window.Game.phase === 1) ? 'flex' : 'none';
            }
            el.classList.toggle('is-active', shouldShow);
        },

        _syncSwitchButton: function (mode) {
            const btn = document.getElementById('cotuDeviceSwitchBtn');
            if (!btn) return;
            if (mode === 'mobile') {
                btn.innerHTML = '<span>📱</span><span>Mobile</span>';
                btn.title = 'Đang dùng giao diện Điện Thoại — Nhấn để đổi sang PC';
            } else {
                btn.innerHTML = '<span>🖥️</span><span>PC</span>';
                btn.title = 'Đang dùng giao diện Máy Tính — Nhấn để đổi sang Điện Thoại';
            }
        },

        applyMode: function (mode) {
            this._injectStyles();
            const isMobile = (mode === 'mobile');
            document.documentElement.dataset.deviceMode = isMobile ? 'mobile' : 'pc';
            document.documentElement.classList.toggle('device-mobile', isMobile);
            document.documentElement.classList.toggle('device-pc', !isMobile);
            if (document.body) {
                document.body.classList.toggle('device-mobile', isMobile);
                document.body.classList.toggle('device-pc', !isMobile);
            }
            this._mountRotateOverlay();
            this._syncSwitchButton(isMobile ? 'mobile' : 'pc');
            if (isMobile) {
                this._mountGamepad();
            }
            this._syncPortraitLock();
        },

        promptSelection: function (onChosen) {
            this._injectStyles();
            if (document.getElementById('cotuDeviceSelectOverlay')) return;
            document.documentElement.classList.add('cotu-selecting-device');
            const ov = document.createElement('div');
            ov.id = 'cotuDeviceSelectOverlay';
            ov.innerHTML = `
                <div class="cotu-dev-modal">
                    <div style="height:6px;background:linear-gradient(90deg,#991b1b,#fbbf24,#0d9488,#fbbf24,#991b1b);"></div>
                    <div class="cotu-dev-modal-body" style="padding:22px 24px 24px;text-align:center;">
                        <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:rgba(245,158,11,0.16);border:1px solid rgba(251,191,36,0.45);color:#fde68a;font-size:11px;font-weight:800;letter-spacing:1px;margin-bottom:8px;">
                            ✨ CƠN LỐC VỀ LÀNG — CHỌN THIẾT BỊ TRẢI NGHIỆM
                        </div>
                        <h2 class="cotu-dev-modal-title" style="margin:0 0 8px;font-size:23px;font-weight:900;color:#fef3c7;letter-spacing:0.5px;">
                            Bạn Đang Chơi Trên Thiết Bị Nào?
                        </h2>
                        <p class="cotu-dev-modal-desc" style="margin:0 0 18px;font-size:13px;color:#cbd5e1;line-height:1.45;">
                            Lựa chọn sẽ tự động tối ưu giao diện, phím điều khiển cảm ứng hoặc bàn phím xuyên suốt toàn bộ hành trình (có thể đổi lại bất cứ lúc nào ở góc trên màn hình).
                        </p>
                        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
                            <button id="btnSelectDeviceMobile" type="button" class="cotu-dev-card" style="text-align:left;padding:16px;border-radius:18px;background:linear-gradient(145deg,rgba(14,116,144,0.32),rgba(15,23,42,0.92));border:2px solid rgba(56,189,248,0.65);color:#e0f2fe;cursor:pointer;">
                                <div style="font-size:30px;margin-bottom:6px;">📱</div>
                                <div style="font-size:15.5px;font-weight:900;color:#67e8f9;margin-bottom:4px;">ĐIỆN THOẠI (MOBILE)</div>
                                <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
                                    Bật <strong>Joystick ảo bên trái</strong> &amp; cụm nút cảm ứng bên phải (<strong>chơi màn hình ngang</strong>).
                                </div>
                            </button>
                            <button id="btnSelectDevicePC" type="button" class="cotu-dev-card" style="text-align:left;padding:16px;border-radius:18px;background:linear-gradient(145deg,rgba(180,83,9,0.28),rgba(15,23,42,0.92));border:2px solid rgba(251,191,36,0.65);color:#fef3c7;cursor:pointer;">
                                <div style="font-size:30px;margin-bottom:6px;">🖥️</div>
                                <div style="font-size:15.5px;font-weight:900;color:#fde047;margin-bottom:4px;">MÁY TÍNH (PC)</div>
                                <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
                                    Điều khiển bằng <strong>Bàn phím (WASD / Phím tắt) &amp; Chuột</strong>, hiển thị bảng phím hướng dẫn đầy đủ.
                                </div>
                            </button>
                        </div>
                    </div>
                    <div style="height:6px;background:linear-gradient(90deg,#991b1b,#fbbf24,#0d9488,#fbbf24,#991b1b);"></div>
                </div>
            `;
            document.body.appendChild(ov);

            const pick = (mode) => {
                ov.remove();
                document.documentElement.classList.remove('cotu-selecting-device');
                GameSync.setDeviceMode(mode);
                this._syncPortraitLock();
                if (typeof onChosen === 'function') onChosen(mode);
            };
            document.getElementById('btnSelectDeviceMobile').addEventListener('click', () => pick('mobile'));
            document.getElementById('btnSelectDevicePC').addEventListener('click', () => pick('pc'));
        },

        init: function () {
            this._injectStyles();
            const cur = GameSync.getDeviceMode() || 'pc';
            this.applyMode(cur);

            if (!this._resizeBound) {
                this._resizeBound = true;
                window.addEventListener('resize', () => this._syncPortraitLock());
                window.addEventListener('orientationchange', () => setTimeout(() => this._syncPortraitLock(), 80));
            }

            const row = document.getElementById('codexFloatingBtnRow');
            if (row && !document.getElementById('cotuDeviceSwitchBtn')) {
                const swBtn = document.createElement('button');
                swBtn.id = 'cotuDeviceSwitchBtn';
                swBtn.type = 'button';
                swBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const next = GameSync.isMobileMode() ? 'pc' : 'mobile';
                    GameSync.setDeviceMode(next);
                });
                row.appendChild(swBtn);
                this._syncSwitchButton(cur);
            }
        }
    };

    // =========================================================================
    // SUPABASE CLOUD SAVE, AUTH & LEADERBOARD
    // =========================================================================
    const CloudSync = {
        url: SUPABASE_URL,
        key: SUPABASE_KEY,
        _pushTimer: null,

        isConfigured: function () {
            return !!(this.url && this.key && !this.url.includes('YOUR_'));
        },

        getSession: function () {
            try {
                const raw = localStorage.getItem(CLOUD_SESSION_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (e) {
                return null;
            }
        },

        setSession: function (sess) {
            try {
                if (sess && sess.access_token) {
                    const expiresIn = Number(sess.expires_in) || 3600;
                    const normalized = Object.assign({}, sess, {
                        expires_at: sess.expires_at || (Math.floor(Date.now() / 1000) + expiresIn)
                    });
                    localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(normalized));
                } else {
                    localStorage.removeItem(CLOUD_SESSION_KEY);
                }
            } catch (e) { }
            if (window.CloudSyncUI && typeof window.CloudSyncUI.syncButton === 'function') {
                window.CloudSyncUI.syncButton();
            }
        },

        getUser: function () {
            const s = this.getSession();
            return (s && s.user) ? s.user : null;
        },

        getPlayerName: function () {
            const u = this.getUser();
            const metaName = u && u.user_metadata && u.user_metadata.player_name;
            if (metaName) return String(metaName);
            if (u && u.email) return String(u.email).split('@')[0];
            return 'An Khin';
        },

        _rawFetch: async function (path, opts) {
            const o = opts || {};
            const headers = Object.assign({
                apikey: this.key,
                'Content-Type': 'application/json'
            }, o.headers || {});
            const res = await fetch(this.url + path, {
                method: o.method || 'GET',
                headers: headers,
                body: o.body !== undefined ? JSON.stringify(o.body) : undefined
            });
            const text = await res.text();
            let data = null;
            try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
            if (!res.ok) {
                const msg = (data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + res.status);
                return { ok: false, status: res.status, error: String(msg), data: data };
            }
            return { ok: true, status: res.status, data: data };
        },

        _ensureToken: async function () {
            const s = this.getSession();
            if (!s || !s.access_token) return null;
            const nowSec = Math.floor(Date.now() / 1000);
            if (s.expires_at && s.expires_at > nowSec + 45) return s.access_token;
            if (!s.refresh_token) return s.access_token;
            const r = await this._rawFetch('/auth/v1/token?grant_type=refresh_token', {
                method: 'POST',
                body: { refresh_token: s.refresh_token }
            });
            if (r.ok && r.data && r.data.access_token) {
                this.setSession(r.data);
                return r.data.access_token;
            }
            this.setSession(null);
            return null;
        },

        _authFetch: async function (path, opts) {
            const tok = await this._ensureToken();
            if (!tok) return { ok: false, status: 401, error: 'Bạn chưa đăng nhập.' };
            const o = Object.assign({}, opts || {});
            o.headers = Object.assign({}, o.headers || {}, {
                Authorization: 'Bearer ' + tok
            });
            return this._rawFetch(path, o);
        },

        signUp: async function (email, password, playerName) {
            const cleanName = String(playerName || '').trim() || 'An Khin';
            const r = await this._rawFetch('/auth/v1/signup', {
                method: 'POST',
                body: {
                    email: String(email || '').trim(),
                    password: String(password || ''),
                    data: { player_name: cleanName }
                }
            });
            if (!r.ok) return r;
            if (r.data && r.data.access_token) {
                this.setSession(r.data);
                return { ok: true, needsConfirm: false, data: r.data };
            }
            return { ok: true, needsConfirm: true, data: r.data };
        },

        signIn: async function (email, password) {
            const r = await this._rawFetch('/auth/v1/token?grant_type=password', {
                method: 'POST',
                body: {
                    email: String(email || '').trim(),
                    password: String(password || '')
                }
            });
            if (r.ok && r.data && r.data.access_token) {
                this.setSession(r.data);
            }
            return r;
        },

        signOut: async function () {
            const tok = await this._ensureToken();
            if (tok) {
                try {
                    await this._rawFetch('/auth/v1/logout', {
                        method: 'POST',
                        headers: { Authorization: 'Bearer ' + tok }
                    });
                } catch (e) { }
            }
            this.setSession(null);
        },

        pushSave: async function (state) {
            const u = this.getUser();
            if (!u || !u.id) return { ok: false, error: 'Chưa đăng nhập.' };
            const st = state || GameSync.load();
            const flags = st.flags || {};
            const completedCount = [flags.miniGame1Completed, flags.miniGame2Completed, flags.miniGame3Completed, flags.miniGame4Completed].filter(Boolean).length;
            const ruoi = Math.max(completedCount, Number(st.ruoiFragments) || 0);
            return this._authFetch('/rest/v1/player_saves?on_conflict=user_id', {
                method: 'POST',
                headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
                body: {
                    user_id: u.id,
                    player_name: this.getPlayerName(),
                    mora: Math.max(0, Number(st.mora) || 0),
                    ruoi_fragments: Math.min(5, Math.max(0, ruoi)),
                    save_data: st,
                    updated_at: new Date().toISOString()
                }
            });
        },

        schedulePush: function (state) {
            if (!this.getUser()) return;
            if (this._pushTimer) clearTimeout(this._pushTimer);
            this._pushTimer = setTimeout(() => {
                this._pushTimer = null;
                this.pushSave(state);
            }, 1200);
        },

        pullSave: async function () {
            const u = this.getUser();
            if (!u || !u.id) return { ok: false, error: 'Chưa đăng nhập.' };
            const r = await this._authFetch('/rest/v1/player_saves?user_id=eq.' + encodeURIComponent(u.id) + '&select=*');
            if (!r.ok) return r;
            const row = Array.isArray(r.data) ? r.data[0] : null;
            if (!row || !row.save_data) return { ok: false, error: 'Chưa có bản lưu nào trên đám mây.' };
            return { ok: true, row: row };
        },

        applyCloudSave: async function () {
            const r = await this.pullSave();
            if (!r.ok) return r;
            try {
                window.__gameResetting = false;
                localStorage.setItem(STORAGE_KEY, JSON.stringify(r.row.save_data));
                return { ok: true, row: r.row };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        fetchLeaderboard: async function (limit) {
            const lim = Math.max(1, Math.min(50, Number(limit) || 10));
            return this._rawFetch(
                '/rest/v1/leaderboard?select=player_name,mora,boss_defeated,clear_time_sec,created_at&order=boss_defeated.desc,mora.desc,created_at.asc&limit=' + lim
            );
        },

        submitLeaderboard: async function (bossDefeated) {
            const u = this.getUser();
            if (!u || !u.id) return { ok: false, error: 'Vui lòng đăng nhập để ghi danh BXH.' };
            const st = GameSync.load();
            const defeated = !!(bossDefeated || (st.flags && st.flags.finalBossDefeated));
            return this._authFetch('/rest/v1/leaderboard', {
                method: 'POST',
                headers: { Prefer: 'return=minimal' },
                body: {
                    user_id: u.id,
                    player_name: this.getPlayerName(),
                    mora: Math.max(0, Number(st.mora) || 0),
                    boss_defeated: defeated
                }
            });
        }
    };

    const CloudSyncUI = {
        _styled: false,
        _tab: 'account',

        _injectStyles: function () {
            if (this._styled || document.getElementById('cotuCloudCSS')) {
                this._styled = true;
                return;
            }
            this._styled = true;
            const st = document.createElement('style');
            st.id = 'cotuCloudCSS';
            st.textContent = `
                #cotuCloudBtn {
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    padding: 6px 11px;
                    border-radius: 999px;
                    background: linear-gradient(180deg, rgba(15, 23, 42, 0.92), rgba(2, 6, 23, 0.95));
                    border: 1.5px solid rgba(52, 211, 153, 0.58);
                    color: #a7f3d0;
                    font-size: 11.5px;
                    font-weight: 800;
                    cursor: pointer;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.45);
                    max-width: 145px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                #cotuCloudBtn:hover { border-color: #fde047; }
                #cotuCloudModal {
                    position: fixed;
                    inset: 0;
                    z-index: 10000002;
                    background: rgba(2, 6, 23, 0.86);
                    backdrop-filter: blur(8px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 12px;
                }
                .cotu-cloud-panel {
                    width: 100%;
                    max-width: 520px;
                    max-height: calc(100vh - 24px);
                    overflow-y: auto;
                    border-radius: 22px;
                    background: linear-gradient(165deg, #0f172a, #090d16);
                    border: 2px solid rgba(52, 211, 153, 0.55);
                    color: #f8fafc;
                    box-shadow: 0 24px 60px rgba(0,0,0,0.85);
                    padding: 18px;
                    font-family: system-ui, -apple-system, sans-serif;
                }
                .cotu-cloud-input {
                    width: 100%;
                    box-sizing: border-box;
                    padding: 9px 12px;
                    border-radius: 10px;
                    background: rgba(15, 23, 42, 0.9);
                    border: 1px solid rgba(148, 163, 184, 0.4);
                    color: #f8fafc;
                    font-size: 13px;
                    outline: none;
                }
                .cotu-cloud-input:focus { border-color: #34d399; }
            `;
            document.head.appendChild(st);
        },

        syncButton: function () {
            const btn = document.getElementById('cotuCloudBtn');
            if (!btn) return;
            const u = CloudSync.getUser();
            if (u) {
                btn.textContent = '☁️ ' + CloudSync.getPlayerName();
                btn.title = 'Đã kết nối Supabase (' + (u.email || '') + ')';
            } else {
                btn.textContent = '☁️ Mây / BXH';
                btn.title = 'Đăng nhập Cloud Save & Bảng Xếp Hạng (Supabase)';
            }
        },

        open: function (defaultTab) {
            this._injectStyles();
            if (defaultTab) this._tab = defaultTab;
            const old = document.getElementById('cotuCloudModal');
            if (old) old.remove();

            const modal = document.createElement('div');
            modal.id = 'cotuCloudModal';
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.remove();
            });
            ['keydown', 'keyup'].forEach((evt) => {
                modal.addEventListener(evt, (e) => e.stopPropagation());
            });
            document.body.appendChild(modal);
            this._render();
        },

        _esc: function (s) {
            return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        },

        _render: async function () {
            const modal = document.getElementById('cotuCloudModal');
            if (!modal) return;
            const user = CloudSync.getUser();
            const isAcc = this._tab === 'account';

            modal.innerHTML = `
                <div class="cotu-cloud-panel">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
                        <div style="font-size:16px;font-weight:900;color:#6ee7b7;">☁️ SUPABASE — LƯU MÂY &amp; BXH</div>
                        <button id="cotuCloudClose" type="button" style="background:#1e293b;color:#cbd5e1;border:1px solid #475569;border-radius:8px;padding:4px 10px;cursor:pointer;font-weight:700;">✕</button>
                    </div>
                    <div style="display:flex;gap:8px;margin-bottom:14px;">
                        <button id="cotuTabAcc" type="button" style="flex:1;padding:8px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;border:1.5px solid ${isAcc ? '#34d399' : '#334155'};background:${isAcc ? 'rgba(16,185,129,0.2)' : '#0f172a'};color:${isAcc ? '#a7f3d0' : '#94a3b8'};">👤 Tài Khoản &amp; Save</button>
                        <button id="cotuTabLb" type="button" style="flex:1;padding:8px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;border:1.5px solid ${!isAcc ? '#fbbf24' : '#334155'};background:${!isAcc ? 'rgba(245,158,11,0.2)' : '#0f172a'};color:${!isAcc ? '#fde68a' : '#94a3b8'};">🏆 Bảng Xếp Hạng</button>
                    </div>
                    <div id="cotuCloudBody"></div>
                    <div id="cotuCloudStatus" style="margin-top:10px;font-size:12px;color:#cbd5e1;min-height:18px;"></div>
                </div>
            `;

            document.getElementById('cotuCloudClose').onclick = () => modal.remove();
            document.getElementById('cotuTabAcc').onclick = () => { this._tab = 'account'; this._render(); };
            document.getElementById('cotuTabLb').onclick = () => { this._tab = 'leaderboard'; this._render(); };

            const body = document.getElementById('cotuCloudBody');
            const setMsg = (txt, err) => {
                const st = document.getElementById('cotuCloudStatus');
                if (st) {
                    st.textContent = txt || '';
                    st.style.color = err ? '#fda4af' : '#6ee7b7';
                }
            };

            if (isAcc) {
                if (!user) {
                    body.innerHTML = `
                        <div style="display:flex;flex-direction:column;gap:9px;">
                            <input id="cloudNameIn" class="cotu-cloud-input" type="text" placeholder="Tên chiến binh (vd: An' Khin)" />
                            <input id="cloudEmailIn" class="cotu-cloud-input" type="email" placeholder="Email đăng nhập / đăng ký" />
                            <input id="cloudPassIn" class="cotu-cloud-input" type="password" placeholder="Mật khẩu (>= 6 ký tự)" />
                            <div style="display:flex;gap:8px;margin-top:4px;">
                                <button id="cloudBtnLogin" type="button" style="flex:1;padding:10px;border-radius:11px;background:#059669;color:#fff;font-weight:800;border:none;cursor:pointer;">Đăng Nhập</button>
                                <button id="cloudBtnSignup" type="button" style="flex:1;padding:10px;border-radius:11px;background:#0284c7;color:#fff;font-weight:800;border:none;cursor:pointer;">Tạo Tài Khoản</button>
                            </div>
                        </div>
                    `;
                    document.getElementById('cloudBtnLogin').onclick = async () => {
                        const em = document.getElementById('cloudEmailIn').value;
                        const pw = document.getElementById('cloudPassIn').value;
                        setMsg('Đang đăng nhập...');
                        const r = await CloudSync.signIn(em, pw);
                        if (!r.ok) return setMsg('Lỗi: ' + r.error, true);
                        this._render();
                    };
                    document.getElementById('cloudBtnSignup').onclick = async () => {
                        const nm = document.getElementById('cloudNameIn').value;
                        const em = document.getElementById('cloudEmailIn').value;
                        const pw = document.getElementById('cloudPassIn').value;
                        setMsg('Đang tạo tài khoản...');
                        const r = await CloudSync.signUp(em, pw, nm);
                        if (!r.ok) return setMsg('Lỗi: ' + r.error, true);
                        if (r.needsConfirm) {
                            return setMsg('Đã tạo tài khoản! Hãy kiểm tra email để xác nhận rồi bấm Đăng Nhập.', false);
                        }
                        await CloudSync.pushSave(GameSync.load());
                        this._render();
                    };
                } else {
                    const localState = GameSync.load();
                    body.innerHTML = `
                        <div style="padding:12px;border-radius:14px;background:rgba(15,23,42,0.85);border:1px solid #334155;margin-bottom:10px;font-size:13px;line-height:1.6;">
                            <div>👤 <strong>${this._esc(CloudSync.getPlayerName())}</strong> (${this._esc(user.email || '')})</div>
                            <div>🪙 Mora hiện tại trên máy: <strong style="color:#fde047;">${localState.mora || 0}</strong> | 🌿 Mảnh Nêu: <strong>${localState.ruoiFragments || 0}</strong></div>
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                            <button id="cloudBtnPush" type="button" style="padding:10px;border-radius:11px;background:#059669;color:#fff;font-weight:800;border:none;cursor:pointer;">⬆️ Lưu Lên Mây</button>
                            <button id="cloudBtnPull" type="button" style="padding:10px;border-radius:11px;background:#0284c7;color:#fff;font-weight:800;border:none;cursor:pointer;">⬇️ Tải Từ Mây Về</button>
                            <button id="cloudBtnSubmitLb" type="button" style="padding:10px;border-radius:11px;background:#d97706;color:#fff;font-weight:800;border:none;cursor:pointer;">🏆 Ghi Danh BXH</button>
                            <button id="cloudBtnLogout" type="button" style="padding:10px;border-radius:11px;background:#334155;color:#f1f5f9;font-weight:800;border:none;cursor:pointer;">🚪 Đăng Xuất</button>
                        </div>
                    `;
                    document.getElementById('cloudBtnPush').onclick = async () => {
                        setMsg('Đang đẩy bản lưu lên Supabase...');
                        const r = await CloudSync.pushSave(GameSync.load());
                        setMsg(r.ok ? '✅ Đã lưu tiến trình lên đám mây!' : 'Lỗi: ' + r.error, !r.ok);
                    };
                    document.getElementById('cloudBtnPull').onclick = async () => {
                        setMsg('Đang tải bản lưu từ Supabase...');
                        const r = await CloudSync.applyCloudSave();
                        if (!r.ok) return setMsg('Lỗi: ' + r.error, true);
                        setMsg('✅ Đã tải bản lưu! Đang mở tiếp tiến trình...');
                        const cur = window.location.pathname.toLowerCase();
                        setTimeout(() => {
                            if (cur.includes('index')) window.location.href = 'chap1.html?keep=1';
                            else {
                                const sep = window.location.search ? '&' : '?';
                                const nextUrl = window.location.search.includes('keep=1') ? window.location.href : (window.location.pathname + window.location.search + sep + 'keep=1');
                                window.location.href = nextUrl;
                            }
                        }, 550);
                    };
                    document.getElementById('cloudBtnSubmitLb').onclick = async () => {
                        setMsg('Đang gửi điểm lên Bảng Xếp Hạng...');
                        const r = await CloudSync.submitLeaderboard();
                        setMsg(r.ok ? '🏆 Đã ghi danh lên Bảng Xếp Hạng!' : 'Lỗi: ' + r.error, !r.ok);
                    };
                    document.getElementById('cloudBtnLogout').onclick = async () => {
                        await CloudSync.signOut();
                        this._render();
                    };
                }
            } else {
                body.innerHTML = '<div style="font-size:13px;color:#94a3b8;">Đang tải bảng xếp hạng từ Supabase...</div>';
                const r = await CloudSync.fetchLeaderboard(10);
                if (!r.ok) {
                    body.innerHTML = '<div style="color:#fda4af;font-size:13px;">Không tải được BXH: ' + this._esc(r.error) + '</div>';
                    return;
                }
                const rows = Array.isArray(r.data) ? r.data : [];
                if (rows.length === 0) {
                    body.innerHTML = '<div style="font-size:13px;color:#cbd5e1;padding:12px 0;">Chưa có chiến binh nào ghi danh trên Bảng Xếp Hạng.</div>';
                    return;
                }
                let html = '<div style="display:flex;flex-direction:column;gap:6px;">';
                rows.forEach((item, idx) => {
                    const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : ('#' + (idx + 1))));
                    html += `
                        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 11px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid #334155;font-size:12.5px;">
                            <div><strong>${medal} ${this._esc(item.player_name)}</strong> ${item.boss_defeated ? '<span style="color:#34d399;font-size:11px;">(Đã hạ Boss)</span>' : ''}</div>
                            <div style="color:#fde047;font-weight:800;">🪙 ${Number(item.mora) || 0}</div>
                        </div>
                    `;
                });
                html += '</div>';
                body.innerHTML = html;
            }
        },

        init: function () {
            this._injectStyles();
            const row = document.getElementById('codexFloatingBtnRow');
            if (row && !document.getElementById('cotuCloudBtn')) {
                const btn = document.createElement('button');
                btn.id = 'cotuCloudBtn';
                btn.type = 'button';
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.open();
                });
                row.appendChild(btn);
                this.syncButton();
            }
        }
    };

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', function () {
            CulturalCodexUI.init();
            DeviceModeManager.init();
            CloudSyncUI.init();
        });
    } else {
        CulturalCodexUI.init();
        DeviceModeManager.init();
        CloudSyncUI.init();
    }

    window.CloudSync = CloudSync;
    window.CloudSyncUI = CloudSyncUI;
    window.DeviceModeManager = DeviceModeManager;
    window.CulturalCodexUI = CulturalCodexUI;
    window.MinigameGuideUI = MinigameGuideUI;
    window.PerfCache = PerfCache;
    window.DialogueSkipGate = DialogueSkipGate;
    window.GameSync = GameSync;
})(window);

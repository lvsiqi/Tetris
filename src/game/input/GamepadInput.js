import { ACTIONS } from '../config/constants'

// Standard Gamepad Mapping (Xbox style)
const BUTTON_MAP = {
    0: ACTIONS.HARD_DROP,   // A
    1: ACTIONS.ROTATE_CW,   // B
    2: ACTIONS.ROTATE_CCW,  // X
    3: ACTIONS.HOLD,        // Y
    4: ACTIONS.ROTATE_CCW,  // LB
    5: ACTIONS.ROTATE_CW,   // RB
    6: ACTIONS.HOLD,        // LT
    7: ACTIONS.HARD_DROP,   // RT
    8: ACTIONS.THEME_SWITCH,// Select/Back
    9: ACTIONS.PAUSE,       // Start
    12: ACTIONS.ROTATE_CW,  // D-Pad Up
    13: ACTIONS.SOFT_DROP,  // D-Pad Down
    14: ACTIONS.LEFT,       // D-Pad Left
    15: ACTIONS.RIGHT       // D-Pad Right
}

export class GamepadInput {
    constructor(inputManager) {
        this.inputManager = inputManager
        
        // State for continuous actions (DAS/ARR)
        this.actionStates = {
            [ACTIONS.LEFT]: { pressed: false, timer: 0, lastActive: 0 },
            [ACTIONS.RIGHT]: { pressed: false, timer: 0, lastActive: 0 },
            [ACTIONS.SOFT_DROP]: { pressed: false, timer: 0, lastActive: 0 }
        }

        // Previous frame button states to detect "just pressed"
        this.prevButtons = new Array(20).fill(false)
        
        this.stickThreshold = 0.5
        this.prevStickUp = false
        this.hasConnectedPad = false

        // State for Theme Button (Long Press)
        this.themeButtonState = {
            pressed: false,
            pressTime: 0,
            lockTriggered: false
        }
    }

    attach() {
        this.boundGamepadConnected = (e) => {
            console.log("Gamepad connected at index %d: %s. %d buttons, %d axes.",
                e.gamepad.index, e.gamepad.id,
                e.gamepad.buttons.length, e.gamepad.axes.length)
            this.hasConnectedPad = true
            this.inputManager.reportInputType('gamepad')
        }
        this.boundGamepadDisconnected = (e) => {
            console.log("Gamepad disconnected at index %d", e.gamepad.index)
            const pads = navigator.getGamepads ? navigator.getGamepads() : []
            this.hasConnectedPad = Array.from(pads).some(Boolean)
            if (!this.hasConnectedPad) {
                this.inputManager.reportInputType('keyboard')
            }
        }
        window.addEventListener('gamepadconnected', this.boundGamepadConnected)
        window.addEventListener('gamepaddisconnected', this.boundGamepadDisconnected)
    }

    detach() {
        if (this.boundGamepadConnected) {
            window.removeEventListener('gamepadconnected', this.boundGamepadConnected)
            this.boundGamepadConnected = null
        }
        if (this.boundGamepadDisconnected) {
            window.removeEventListener('gamepaddisconnected', this.boundGamepadDisconnected)
            this.boundGamepadDisconnected = null
        }
    }

    update() {
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : []
        // Find the first non-null gamepad
        let gp = null
        for (let i = 0; i < gamepads.length; i++) {
            if (gamepads[i]) {
                gp = gamepads[i]
                break
            }
        }

        if (!gp) return

        // 插上/已连接手柄即切换提示，不必等到按键
        if (!this.hasConnectedPad) {
            this.hasConnectedPad = true
            this.inputManager.reportInputType('gamepad')
        }

        // Check for any input to report type
        const hasInput = gp.buttons.some(b => b.pressed) || 
                         gp.axes.some(a => Math.abs(a) > this.stickThreshold)
        
        if (hasInput) {
            this.inputManager.reportInputType('gamepad')
        }

        // Handle Pause (Start Button) - Always check regardless of game state
        if (gp.buttons[9].pressed && !this.prevButtons[9]) {
             this.inputManager.callbacks.onPause?.()
        }
        this.prevButtons[9] = gp.buttons[9].pressed

        if (!this.inputManager.canInput()) return

        // --- Discrete Actions (Just Pressed) ---
        gp.buttons.forEach((btn, index) => {
            if (index === 9) return // Handled above
            
            // Special handling for Theme Switch (Button 8) for Long Press
            if (index === 8) {
                this.handleThemeButton(btn.pressed)
                this.prevButtons[index] = btn.pressed
                return
            }

            const action = BUTTON_MAP[index]
            // Skip continuous actions (handled below) or unmapped buttons
            if (!action || this.actionStates[action]) return 

            if (btn.pressed && !this.prevButtons[index]) {
                this.inputManager.executeAction(action)
            }
            this.prevButtons[index] = btn.pressed
        })

        // --- Continuous Actions (DAS/ARR) ---
        
        // 1. Gather raw inputs from D-Pad and Stick
        const dpadLeft = gp.buttons[14]?.pressed
        const dpadRight = gp.buttons[15]?.pressed
        const dpadDown = gp.buttons[13]?.pressed
        
        const axisX = gp.axes[0] || 0
        const axisY = gp.axes[1] || 0
        const axisRX = gp.axes[2] || 0 // Right Stick X
        const axisRY = gp.axes[3] || 0 // Right Stick Y
        
        const stickLeft = (axisX < -this.stickThreshold) || (axisRX < -this.stickThreshold)
        const stickRight = (axisX > this.stickThreshold) || (axisRX > this.stickThreshold)
        const stickUp = (axisY < -this.stickThreshold) || (axisRY < -this.stickThreshold)
        const stickDown = (axisY > this.stickThreshold) || (axisRY > this.stickThreshold)

        // Stick Up for Rotate CW (Discrete)
        if (stickUp && !this.prevStickUp) {
            this.inputManager.executeAction(ACTIONS.ROTATE_CW)
        }
        this.prevStickUp = stickUp

        // 2. Update States
        this.updateContinuousState(ACTIONS.LEFT, dpadLeft || stickLeft)
        this.updateContinuousState(ACTIONS.RIGHT, dpadRight || stickRight)
        this.updateContinuousState(ACTIONS.SOFT_DROP, dpadDown || stickDown)
    }

    handleThemeButton(isPressed) {
        const now = performance.now()
        
        if (isPressed) {
            if (!this.themeButtonState.pressed) {
                // Just pressed
                this.themeButtonState.pressed = true
                this.themeButtonState.pressTime = now
                this.themeButtonState.lockTriggered = false
            } else {
                // Holding
                if (!this.themeButtonState.lockTriggered && 
                    (now - this.themeButtonState.pressTime > 1000)) { // 1s threshold
                    // Long press detected -> Lock Theme
                    this.inputManager.executeAction(ACTIONS.THEME_LOCK)
                    this.themeButtonState.lockTriggered = true
                    
                    // Haptic feedback
                    if (this.inputManager.engine && this.inputManager.engine.haptics) {
                        this.inputManager.engine.haptics.medium()
                    }
                }
            }
        } else {
            if (this.themeButtonState.pressed) {
                // Released
                if (!this.themeButtonState.lockTriggered) {
                    // Short press -> Switch Theme
                    this.inputManager.executeAction(ACTIONS.THEME_SWITCH)
                }
                this.themeButtonState.pressed = false
                this.themeButtonState.lockTriggered = false
            }
        }
    }

    updateContinuousState(action, isPressed) {
        const state = this.actionStates[action]
        if (isPressed) {
            if (!state.pressed) {
                // Just pressed
                state.pressed = true
                const now = performance.now()
                state.timer = now
                state.lastActive = now
                // Execute immediately once
                this.inputManager.executeAction(action)
            }
            // If holding, InputManager loop will handle DAS/ARR using this state
        } else {
            state.pressed = false
        }
    }
    
    getState(action) {
        return this.actionStates[action]
    }
}

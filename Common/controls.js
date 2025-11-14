// Control variables
var controls = {
    extrusionDepth: 0.5,        // Extrusion depth of 3D text (0.1 - 2.0)
    animationSpeed: 1.0,        // Speed of animation (0.1 - 3.0)
    cameraZoom: 1.0,            // Camera zoom level (0.5 - 3.0)
    logoColor: [1.0, 0.0, 0.0], // RGB color of logo (default: red)
};

// Initialize all UI controls
function initializeControls() {
    // Extrusion Depth Slider
    const extrusionSlider = document.getElementById("extrusionSlider");
    if (extrusionSlider) {
        extrusionSlider.value = controls.extrusionDepth;
        extrusionSlider.addEventListener("input", function() {
            controls.extrusionDepth = parseFloat(this.value);
            updateExtrusionDisplay(this.value);
            console.log("Extrusion Depth: " + controls.extrusionDepth);
        });
    }

    // Animation Speed Slider
    const speedSlider = document.getElementById("animationSpeedSlider");
    if (speedSlider) {
        speedSlider.value = controls.animationSpeed;
        speedSlider.addEventListener("input", function() {
            controls.animationSpeed = parseFloat(this.value);
            updateSpeedDisplay(this.value);
            console.log("Animation Speed: " + controls.animationSpeed);
        });
    }

    // Camera Zoom Slider
    const zoomSlider = document.getElementById("cameraZoomSlider");
    if (zoomSlider) {
        zoomSlider.value = controls.cameraZoom;
        zoomSlider.addEventListener("input", function() {
            controls.cameraZoom = parseFloat(this.value);
            updateZoomDisplay(this.value);
            console.log("Camera Zoom: " + controls.cameraZoom);
        });
    }

    // Logo Color Picker
    const colorPicker = document.getElementById("logoColorPicker");
    if (colorPicker) {
        colorPicker.value = rgbToHex(controls.logoColor);
        colorPicker.addEventListener("input", function() {
            if (window.animationFlag) return; // prevent change while animating
            const rgb = hexToRgb(this.value);
            controls.logoColor = [rgb.r / 255, rgb.g / 255, rgb.b / 255];
            console.log("Logo Color (RGB): " + controls.logoColor);
        });
    }

    // Preset color buttons
    const presetButtons = document.querySelectorAll(".preset-color-btn");
    presetButtons.forEach(btn => {
        btn.addEventListener("click", function() {
            if (window.animationFlag) return; // prevent change while animating
            const colorName = this.getAttribute("data-color");
            applyPresetColor(colorName);
        });
    });

    // Background Color Picker
    const bgColorPicker = document.getElementById("bgColorPicker");
    if (bgColorPicker) {
        bgColorPicker.addEventListener("input", function() {
            const rgb = hexToRgb(this.value);
            gl.clearColor(rgb.r / 255, rgb.g / 255, rgb.b / 255, 1.0);
            console.log("Background Color changed");
        });
    }

    // Reset All Controls Button
    const resetControlsBtn = document.getElementById("resetControlsBtn");
    if (resetControlsBtn) {
        resetControlsBtn.addEventListener("click", function() {
            resetAllControls();
        });
    }

    console.log("Controls initialized successfully");
    // Ensure displays reflect initial control values
    updateExtrusionDisplay(controls.extrusionDepth);
    updateSpeedDisplay(controls.animationSpeed);
    updateZoomDisplay(controls.cameraZoom);
}

function setControlsDisabled(disabled) {
    const ids = [
        "extrusionSlider",
        "animationSpeedSlider",
        "cameraZoomSlider",
        "logoColorPicker",
        "bgColorPicker",
        "resetControlsBtn"
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) 
            el.disabled = disabled;
    });

    // Disable preset color buttons separately
    const presetButtons = document.querySelectorAll(".preset-color-btn");
    presetButtons.forEach(btn => btn.disabled = disabled);
}

// Update the extrusion depth display value
function updateExtrusionDisplay(value) {
    const display = document.getElementById("extrusionValue");
    if (display) {
        display.textContent = value;
    }
}

// Update the animation speed display value
function updateSpeedDisplay(value) {
    const display = document.getElementById("speedValue");
    if (display) {
        display.textContent = value;
    }
}

// Update the camera zoom display value
function updateZoomDisplay(value) {
    const display = document.getElementById("zoomValue");
    if (display) {
        display.textContent = value;
    }
}

// Convert RGB array to hex color string
function rgbToHex(rgb) {
    const r = Math.round(rgb[0] * 255).toString(16).padStart(2, '0');
    const g = Math.round(rgb[1] * 255).toString(16).padStart(2, '0');
    const b = Math.round(rgb[2] * 255).toString(16).padStart(2, '0');
    return "#" + r + g + b;
}

// Convert hex color string to RGB object
function hexToRgb(hex) {
    if (result) {
    return {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    };
} else {
    return {
        r: 255,
        g: 0,
        b: 0
    };
}
}

/**
 * Apply preset colors to the logo
 * @param {string} colorName - Name of the preset color
 */
function applyPresetColor(colorName) {
    const presetColors = {
        'red': [1.0, 0.0, 0.0],
        'green': [0.0, 1.0, 0.0],
        'blue': [0.0, 0.0, 1.0],
        'yellow': [1.0, 1.0, 0.0],
        'cyan': [0.0, 1.0, 1.0],
        'magenta': [1.0, 0.0, 1.0],
        'white': [1.0, 1.0, 1.0],
        'black': [0.0, 0.0, 0.0],
    };

    if (presetColors[colorName]) {
        controls.logoColor = presetColors[colorName];
        const colorPicker = document.getElementById("logoColorPicker");
        if (colorPicker) {
            colorPicker.value = rgbToHex(controls.logoColor);
        }
        console.log("Applied preset color: " + colorName);
    }
}

/**
 * Reset all controls to default values
 */
function resetAllControls() {
    controls.extrusionDepth = 0.5;
    controls.animationSpeed = 1.0;
    controls.logoColor = [1.0, 0.0, 0.0];
    controls.cameraZoom = 1.0;

    // Update UI elements
    const extrusionSlider = document.getElementById("extrusionSlider");
    if (extrusionSlider) {
        extrusionSlider.value = controls.extrusionDepth;
        updateExtrusionDisplay(controls.extrusionDepth);
    }

    const speedSlider = document.getElementById("animationSpeedSlider");
    if (speedSlider) {
        speedSlider.value = controls.animationSpeed;
        updateSpeedDisplay(controls.animationSpeed);
    }

    const zoomSlider = document.getElementById("cameraZoomSlider");
    if (zoomSlider) {
        zoomSlider.value = controls.cameraZoom;
        updateZoomDisplay(controls.cameraZoom);
    }

    const colorPicker = document.getElementById("logoColorPicker");
    if (colorPicker) {
        colorPicker.value = rgbToHex(controls.logoColor);
    }

    console.log("All controls reset to default values");
}

/**
 * Get current control value
 * @param {string} controlName - Name of the control
 * @returns {*} Current value of the control
 */
function getControlValue(controlName) {
    return controls[controlName];
}

/**
 * Set control value programmatically
 * @param {string} controlName - Name of the control
 * @param {*} value - New value for the control
 */
function setControlValue(controlName, value) {
    if (controls.hasOwnProperty(controlName)) {
        controls[controlName] = value;
        console.log(controlName + " set to: " + value);
    }
}

/**
 * Export controls object for use in main.js
 */
function getControls() {
    return controls;
}

// Call initialization when DOM is ready
document.addEventListener("DOMContentLoaded", function() {
    initializeControls();
});

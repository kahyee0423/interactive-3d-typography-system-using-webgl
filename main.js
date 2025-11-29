"use strict";

// Variable declaration
var canvas, gl, program;
var posBuffer, colBuffer, indexBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix;
var indexCount = 0;
var currentWord = "HALE"; // Default starting word
var letterFaceColors = [];
var letterColors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00"]; 
var startBtn, stopBtn, resetBtn, mvDiagonalBtn;
var backgroundFile;
var theta = [0,0,0], move = [0, 0, 0];
var animationFlag = false, animationFrame = 0, animationSequence = 0, scaleNum = 1;
var mvDiagonalFlag = false, pathSeq = 0;
var projectionMatrix;
var zoom = 1.0;

var positions = [];
var colors = [];
var indices = [];

// Initialize WebGL when the window finishes loading
window.onload = function init() {
    configWebGL();
    getUIElement();
    initializeLetterFaceColors();
    updateColorPickers();
    drawWord(gl, currentWord);  
    updateProjectionMatrix(); 
    render();

    // Resize safeguard
    try { 
        if (typeof window.resize === 'function') window.resize(); 
    } catch (e) { 
        console.warn('window.resize failed during init:', e);
    }
};

function configWebGL() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL not supported");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.enable(gl.DEPTH_TEST);

    // Shader program
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);

    vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);

    vColor = gl.getAttribLocation(program, "vColor");
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);

    // Uniform locations
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
}

// Attach handler to window resize to reflow UI and update viewport
window.addEventListener('resize', function() {
    try { 
        if (typeof window.resize === 'function') 
            window.resize(); 
        } 
        catch (e) {
            console.warn('window.resize handler failed:', e);
        }
    updateProjectionMatrix(); // Recalculate aspect ratio
    render();
});

// On small screens stack as: left sidebar -> canvas -> right sidebar
window.resize = function() {
    const container = document.querySelector('.container');
    const leftSidebar = document.querySelector('.sidebar');
    const canvasContainer = document.querySelector('.canvas-container');
    const rightSidebar = document.querySelector('.right-sidebar');
    if (!container || !leftSidebar || !canvasContainer || !rightSidebar) return;

    if (window.innerWidth <= 1024) {
        // For small screens: left sidebar (top), canvas, right sidebar (below canvas)
        if (container.firstElementChild !== leftSidebar) container.insertBefore(leftSidebar, container.firstChild);
        if (leftSidebar.nextElementSibling !== canvasContainer) container.insertBefore(canvasContainer, leftSidebar.nextElementSibling);
        if (container.lastElementChild !== rightSidebar) container.appendChild(rightSidebar);
    } 
    else {
        // Original desktop order: left sidebar | canvas | right sidebar
        if (container.firstElementChild !== leftSidebar) container.insertBefore(leftSidebar, container.firstChild);
        if (container.children[1] !== canvasContainer) container.insertBefore(canvasContainer, container.children[1] || null);
        if (container.lastElementChild !== rightSidebar) container.appendChild(rightSidebar);
    }

    // Update canvas backing size and WebGL viewport for sharp rendering
    try {
        const canvasEl = document.getElementById('gl-canvas');
        if (canvasEl && gl) {
            const dpr = window.devicePixelRatio || 1;
            const displayWidth = Math.max(1, Math.floor(canvasEl.clientWidth * dpr));
            const displayHeight = Math.max(1, Math.floor(canvasEl.clientHeight * dpr));
            if (canvasEl.width !== displayWidth || canvasEl.height !== displayHeight) {
                canvasEl.width = displayWidth;
                canvasEl.height = displayHeight;
                gl.viewport(0, 0, displayWidth, displayHeight);
            }
        }
    } 
    catch (e) { 
        console.warn('window.resize failed:', e); 
    }

    if (typeof render === 'function') 
        render();
};

// Retrive elements from HTML and store to corresponding variables
function getUIElement() {
    startBtn = document.getElementById("start-btn");
    stopBtn = document.getElementById("stop-btn");
    resetBtn = document.getElementById("reset-btn");
    mvDiagonalBtn = document.getElementById("mvDiagonal-btn");
    backgroundFile = document.getElementById("bgFile");

    // Extrusion Slider Event Listener
    document.getElementById("extrusionSlider").oninput = function() {
        drawWord(gl, currentWord); // Uses custom word
        render();
    };

    // left sidebar: logo color picker (updates whole word) 
    document.getElementById("logoColorPicker").oninput = function() {
        var newColor = this.value;
        
        // Update every letter in the array to this new global color
        for(let i = 0; i < letterColors.length; i++) {
            letterColors[i] = newColor;
        }

        // Update all individual face colors for all letters
        for(let i = 0; i < currentWord.length; i++) {
            if (!letterFaceColors[i]) letterFaceColors[i] = {};
            const faces = ["front", "back", "top", "bottom", "left", "right"];
            faces.forEach(face => {
                letterFaceColors[i][face] = newColor;
            });
        }

        // Refresh the Right Sidebar UI so it matches the new global color
        updateColorPickers();

        // Redraw
        drawWord(gl, currentWord);
        render();
    };

    document.getElementById("cameraZoomSlider").oninput = function() {
        updateProjectionMatrix(); // Update matrix immediately
        render(); // Re-draw the scene
    };

    // left sidebar: preset color (whole word)
    var presetBtns = document.getElementsByClassName("preset-color-btn");
    for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].onclick = function() {
            // Get the color from the button style
            var bg = this.style.backgroundColor; 
            
            // Helper to convert named colors/rgb to hex for the input fields
            var ctx = document.createElement("canvas").getContext("2d");
            ctx.fillStyle = bg;
            var hexColor = ctx.fillStyle; 

            // Update main Left picker visual
            document.getElementById("logoColorPicker").value = hexColor;

            // Update EVERY letter in the array
            for(let j = 0; j < letterColors.length; j++) {
                letterColors[j] = hexColor;
            }

            // Refresh Right Sidebar UI
            updateColorPickers();

            drawWord(gl, currentWord);
            render();
        };
    }

    // Handle Reset All Controls
    document.getElementById("resetControlsBtn").onclick = function() {
        // Stop Animation
        animationFlag = false;
        mvDiagonalFlag = false;
        window.cancelAnimationFrame(animationFrame);
        startBtn.disabled = false;
        resetBtn.disabled = false;
        mvDiagonalBtn.disabled = false;

        // Reset Transformation Variables
        theta = [0, 0, 0];
        move = [0, 0, 0];
        scaleNum = 1;
        animationSequence = 0;
        pathSeq = 0;

        // Reset Sliders & Colors to defaults
        document.getElementById("extrusionSlider").value = 0.5;
        document.getElementById("extrusionValue").innerText = "0.5";

        document.getElementById("animationSpeedSlider").value = 1;
        document.getElementById("speedValue").innerText = "1";

        document.getElementById("cameraZoomSlider").value = 1;
        document.getElementById("zoomValue").innerText = "1";

        document.getElementById("logoColorPicker").value = "#FF0000"; // Red
        document.getElementById("bgColorPicker").value = "#E6E6E6";   // Grey

        // Reset per-letter colors array to default
        letterColors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00"];
        
        // Ensure array matches word length (if word changed)
        while (letterColors.length < currentWord.length) {
            letterColors.push("#FF0000");
        }

        // Update the Sidebar UI to match the reset colors
        initializeLetterFaceColors();

        updateColorPickers();

    // Background Image
    document.getElementById("bgFile").value = "";
    canvas.style.backgroundImage = '';

    // Re-enable controls if they were disabled
    if (typeof setControlsDisabled === 'function') setControlsDisabled(false);

    // Redraw using 'currentWord' and updated letterColors
    drawWord(gl, currentWord);
    render();
};

    // Start or continue the animation
    startBtn.onclick = function() {
        animationFlag = true;
        startBtn.disabled = true;
        resetBtn.disabled = true;
        mvDiagonalBtn.disabled = true;
        // disable sliders/controls while animating
        if (typeof setControlsDisabled === 'function') setControlsDisabled(true);
        updateColorPickers();
        updateAnimationFrame();
    };

    // Stop the animation 
    stopBtn.onclick = function() {
        animationFlag = false;
        startBtn.disabled = false;
        resetBtn.disabled = false;
        mvDiagonalBtn.disabled = false;
        window.cancelAnimationFrame(animationFrame);
        // re-enable sliders/controls
        if (typeof setControlsDisabled === 'function') setControlsDisabled(false);
        updateColorPickers();
    };

    // Reset variables default values (Animation Reset only)
    resetBtn.onclick = function() {
        theta = [0, 0, 0];
        move = [0, 0, 0];
        scaleNum = 1;
        animationSequence = 0;
        pathSeq = 0;
        render();
        if (typeof setControlsDisabled === 'function') setControlsDisabled(false);
        canvas.style.backgroundImage = '';
    }

    // Start the diagonal animation
    mvDiagonalBtn.onclick = function() {
        animationFlag = false;
        window.cancelAnimationFrame(animationFrame);
        startBtn.disabled = true;
        resetBtn.disabled = true;
        if (typeof setControlsDisabled === 'function') setControlsDisabled(true);
        mvDiagonalFlag = true;
        updateColorPickers();
        updatemvDiagonalAnimation();
    }

    // Handle background image file selection
    backgroundFile.onchange = function(event) {
        // Get the selected file from the file input
        const file = event.target.files[0];

        // Validate that the selected file is a PNG image
        if (file.type != 'image/png') {
            alert('Please select a PNG file');
            event.target.value = '';
            return;
        }

        const reader = new FileReader();

        reader.onload = function(e) {
            const canvas = document.getElementById("gl-canvas");
            // Set the loaded image as canvas background
            canvas.style.backgroundImage = `url('${e.target.result}')`;
        };

        reader.readAsDataURL(file);
    }
}

// Dynamically create color pickers in the Right Sidebar
function updateColorPickers() {
    const container = document.getElementById("letterColorsContainer");
    container.innerHTML = "";

    const faces = ["front", "back", "top", "bottom", "left", "right"];
    const leftSidebarColor = document.getElementById("logoColorPicker").value;

    for (let i = 0; i < currentWord.length; i++) {
        // Letter block
        const letterBlock = document.createElement("div");
        letterBlock.className = "letter-block";

        // Letter title
        const title = document.createElement("div");
        title.className = "letter-title";
        title.textContent = currentWord[i];
        letterBlock.appendChild(title);

        // Grid container for faces
        const gridContainer = document.createElement("div");
        gridContainer.className = "grid-container";

        faces.forEach(face => {
            const faceCard = document.createElement("div");
            faceCard.className = "face-card";

            // Face title (single letter)
            const faceTitle = document.createElement("div");
            faceTitle.className = "face-title";
            faceTitle.textContent = face.toUpperCase();

            // Color picker input
            const input = document.createElement("input");
            input.type = "color";
            input.className = "color-input";

            // Set initial color - prioritize left sidebar global color if it's been set
            // Otherwise use individual face color or fallback
            if (leftSidebarColor && leftSidebarColor !== "#FF0000") {
                // Use the global color from left sidebar for all faces
                input.value = leftSidebarColor;
                // Update the letterFaceColors array to match
                if (!letterFaceColors[i]) letterFaceColors[i] = {};
                letterFaceColors[i][face] = leftSidebarColor;
            } else if (letterFaceColors[i] && letterFaceColors[i][face]) {
                // Use individual face color if available
                input.value = letterFaceColors[i][face];
            } else {
                // Fallback to default
                input.value = "#FF0000";
            }

            // Disable input if animation running
            input.disabled = (animationFlag || mvDiagonalFlag);

            // On color change update color and redraw
            input.addEventListener("input", function () {
                if (!letterFaceColors[i]) letterFaceColors[i] = {};
                letterFaceColors[i][face] = this.value;
                
                // Also update the letterColors array for this letter's main color
                // Use the front face color as the main letter color
                if (face === "front") {
                    letterColors[i] = this.value;
                }
                
                drawWord(gl, currentWord);
                render();
            });

            faceCard.appendChild(faceTitle);
            faceCard.appendChild(input);
            gridContainer.appendChild(faceCard);
        });

        letterBlock.appendChild(gridContainer);
        container.appendChild(letterBlock);
    }

    // Update letterColors array to match the global color if it's set
    if (leftSidebarColor && leftSidebarColor !== "#FF0000") {
        for (let i = 0; i < currentWord.length; i++) {
            letterColors[i] = leftSidebarColor;
        }
    }
}

// Function called in html when click 'generateLogo' button from web
function generateLogo() {
    const word = document.getElementById("wordInput").value.toUpperCase().trim();
    if (word.length < 3 || word.length > 4) {
        alert("Please enter a 3-4 letter word (A-Z).");
        return;
    }
    currentWord = word;
    
    initializeLetterFaceColors();

    updateColorPickers(); // Rebuild sidebar inputs
    drawWord(gl, word);
    render();
}

    function initializeLetterFaceColors() {
        letterFaceColors = [];
        const defaultColors = {
            front: "#FF0000",
            back: "#CC0000", 
            top: "#FF3333",
            bottom: "#990000",
            left: "#CC3333",
            right: "#FF6666"
        };
        
        for (let i = 0; i < currentWord.length; i++) {
            // Create a copy of default colors for each letter
            letterFaceColors.push({...defaultColors});
        }
}

// Function called in init() and generateLogo()
function drawWord(gl, word) {
    positions = [];
    indices = [];
    colors = [];

    // Control Retrievals
    var depthScale = 0.5;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.extrusionDepth) depthScale = c.extrusionDepth;
    }
    const depth = 30 * depthScale; 
    const thick = 20; 
    const height = 150; 

    var colorRGB = [0.6, 0.2, 1.0];
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.logoColor) colorRGB = c.logoColor;
    }
    const color = [colorRGB[0], colorRGB[1], colorRGB[2], 1.0];

    function hexToRgbNorm(hex) {
        let r = parseInt(hex.slice(1,3),16) / 255;
        let g = parseInt(hex.slice(3,5),16) / 255;
        let b = parseInt(hex.slice(5,7),16) / 255;
        return [r,g,b];
    }

    // The Standard Box
    function addPrism(p1, p2, p3, p4, z, d, baseColor, letterIndex) {
    // baseIndex before adding new vertices
    const baseIndex = positions.length / 3;

    // Helper to push a face (4 corner positions -> two triangles)
    function pushFaceCorners(c1, c2, c3, c4, faceColor) {
        positions.push(c1[0], c1[1], c1[2]);
        positions.push(c2[0], c2[1], c2[2]);
        positions.push(c3[0], c3[1], c3[2]);
        positions.push(c4[0], c4[1], c4[2]);

        for (let i = 0; i < 4; i++) {
            colors.push(faceColor[0], faceColor[1], faceColor[2], 1.0);
        }

        indices.push(
            baseIndex + currentFaceVertexOffset + 0,
            baseIndex + currentFaceVertexOffset + 1,
            baseIndex + currentFaceVertexOffset + 2,
            baseIndex + currentFaceVertexOffset + 0,
            baseIndex + currentFaceVertexOffset + 2,
            baseIndex + currentFaceVertexOffset + 3
        );

        currentFaceVertexOffset += 4;
    }

    // compute the 8 original corner positions (z front, z+d back)
    const vFront1 = [p1[0], p1[1], z+d];
    const vFront2 = [p2[0], p2[1], z+d];
    const vFront3 = [p3[0], p3[1], z+d];
    const vFront4 = [p4[0], p4[1], z+d];

    const vBack1 = [p1[0], p1[1], z];
    const vBack2 = [p2[0], p2[1], z];
    const vBack3 = [p3[0], p3[1], z];
    const vBack4 = [p4[0], p4[1], z];

    // brightness adjust helper (rgb array + factor)
    function adjustBrightness(rgb, factor) {
        return [
            Math.min(Math.max(rgb[0] * factor, 0), 1),
            Math.min(Math.max(rgb[1] * factor, 0), 1),
            Math.min(Math.max(rgb[2] * factor, 0), 1)
        ];
    }

    // Use the specific face color if available, otherwise use calculated color
    function getFaceColor(faceType) {
        if (letterFaceColors[letterIndex] && letterFaceColors[letterIndex][faceType]) {
            return hexToRgbNorm(letterFaceColors[letterIndex][faceType]);
        }
        // Fallback to calculated color
        switch(faceType) {
            case 'front': return adjustBrightness(baseColor, 1.00);
            case 'back': return adjustBrightness(baseColor, 0.85);
            case 'bottom': return adjustBrightness(baseColor, 0.75);
            case 'right': return adjustBrightness(baseColor, 0.9);
            case 'top': return adjustBrightness(baseColor, 1.15);
            case 'left': return adjustBrightness(baseColor, 0.9);
            default: return baseColor;
        }
    }

    let currentFaceVertexOffset = 0;

    // INTERCHANGED: BACK face is now drawn as front
    pushFaceCorners(
        [vBack2[0], vBack2[1], vBack2[2]],
        [vBack1[0], vBack1[1], vBack1[2]],
        [vBack4[0], vBack4[1], vBack4[2]],
        [vBack3[0], vBack3[1], vBack3[2]],
        getFaceColor('back')  // Using back color for what was visually the front
    );

    // INTERCHANGED: FRONT face is now drawn as back
    pushFaceCorners(
        [vFront1[0], vFront1[1], vFront1[2]],
        [vFront2[0], vFront2[1], vFront2[2]],
        [vFront3[0], vFront3[1], vFront3[2]],
        [vFront4[0], vFront4[1], vFront4[2]],
        getFaceColor('front')  // Using front color for what was visually the back
    );

    // BOTTOM face (unchanged)
    pushFaceCorners(
        [vFront1[0], vFront1[1], vFront1[2]],
        [vBack1[0], vBack1[1], vBack1[2]],
        [vBack2[0], vBack2[1], vBack2[2]],
        [vFront2[0], vFront2[1], vFront2[2]],
        getFaceColor('bottom')
    );

    // RIGHT face (unchanged)
    pushFaceCorners(
        [vFront2[0], vFront2[1], vFront2[2]],
        [vBack2[0], vBack2[1], vBack2[2]],
        [vBack3[0], vBack3[1], vBack3[2]],
        [vFront3[0], vFront3[1], vFront3[2]],
        getFaceColor('right')
    );

    // TOP face (unchanged)
    pushFaceCorners(
        [vFront3[0], vFront3[1], vFront3[2]],
        [vBack3[0], vBack3[1], vBack3[2]],
        [vBack4[0], vBack4[1], vBack4[2]],
        [vFront4[0], vFront4[1], vFront4[2]],
        getFaceColor('top')
    );

    // LEFT face (unchanged)
    pushFaceCorners(
        [vFront4[0], vFront4[1], vFront4[2]],
        [vBack4[0], vBack4[1], vBack4[2]],
        [vBack1[0], vBack1[1], vBack1[2]],
        [vFront1[0], vFront1[1], vFront1[2]],
        getFaceColor('left')
    );
}

    // Similarly modify addBox to pass color
    function addBox(x, y, z, w, h, d, color, letterIndex) {
        let p1 = [x, y];
        let p2 = [x + w, y];
        let p3 = [x + w, y + h];
        let p4 = [x, y + h];
        addPrism(p1, p2, p3, p4, z, d, color, letterIndex);
    }

    // The Arc (For Curves)
    function addArc(cx, cy, rOuter, rInner, startDeg, endDeg, z, d, color, letterIndex) {
        var steps = Math.ceil(Math.abs(endDeg - startDeg) / 10); 
        if(steps < 2) steps = 2;

        var startRad = startDeg * Math.PI / 180;
        var endRad = endDeg * Math.PI / 180;
        var stepSize = (endRad - startRad) / steps;

        for (let i = 0; i < steps; i++) {
            let a1 = startRad + i * stepSize;
            let a2 = startRad + (i + 1) * stepSize;

            let p1 = [cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner]; 
            let p2 = [cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter]; 
            let p3 = [cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter]; 
            let p4 = [cx + Math.cos(a2) * rInner, cy + Math.sin(a2) * rInner]; 

            // Passed 'color' here
            addPrism(p1, p2, p3, p4, z, d, color, letterIndex);
        }
    }

    // Sharp Triangle/Trapezoid
    function addSharpLimb(xBottom, yBottom, wBottom, xTop, yTop, wTop, z, d, color, letterIndex) {
        let p1 = [xBottom, yBottom];
        let p2 = [xBottom + wBottom, yBottom];
        let p3 = [xTop + wTop, yTop];
        let p4 = [xTop, yTop];
        addPrism(p1, p2, p3, p4, z, d, color, letterIndex);
    }

    // 26 Letter Definitions
    function addLetter(letter, offX, color, letterIndex) {
        switch (letter) {
        case 'A':
            addSharpLimb(offX, 0, thick+5, offX + 40, height, thick, 0, depth, color, letterIndex);
            addSharpLimb(offX + 80, 0, thick+5, offX + 40, height, thick, 0, depth, color, letterIndex);
            addBox(offX + 25, 50, 0, 40, 15, depth, color, letterIndex);
            break;
        case 'B':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 0, 0, 40, 15, depth, color, letterIndex); 
            addBox(offX, 70, 0, 40, 15, depth, color, letterIndex); 
            addArc(offX + 40, 44, 40.5, 25.5, -90, 90, 0, depth, color, letterIndex);
            addBox(offX, 135, 0, 40, 15, depth, color, letterIndex); 
            addArc(offX + 35, 112.5, 37.5, 25.5, -90, 90, 0, depth, color, letterIndex);
            break;
        case 'C':
            addArc(offX + 50, 75, 70, 50, 45, 315, 0, depth, color, letterIndex);
            break;
        case 'D':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 0, 0, 30, thick, depth, color, letterIndex);
            addBox(offX, height-thick, 0, 30, thick, depth, color, letterIndex);
            addArc(offX + 30, 75, 75, 55, -90, 90, 0, depth, color, letterIndex);
            break;
        case 'E':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 0, 0, 70, thick, depth, color, letterIndex);
            addBox(offX, 65, 0, 50, thick, depth, color, letterIndex);
            addBox(offX, height-thick, 0, 70, thick, depth, color, letterIndex);
            break;
        case 'F':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 65, 0, 50, thick, depth, color, letterIndex);
            addBox(offX, height-thick, 0, 70, thick, depth, color, letterIndex);
            break;
        case 'G':
            addArc(offX + 50, 75, 70, 50, 45, 330, 0, depth, color, letterIndex);
            addBox(offX + 80, 55, 0, 40, thick, depth, color, letterIndex);
            addBox(offX + 100, 55, 0, thick, 20, depth, color, letterIndex);
            addBox(offX + 100, 5, 0, thick, 50, depth, color, letterIndex);
            break;
        case 'H':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX + 80, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 65, 0, 80, thick, depth, color, letterIndex);
            break;
        case 'I':
            addBox(offX, 130, 0, 80, thick, depth, color, letterIndex);
            addBox(offX, 0, 0, 80, thick, depth, color, letterIndex);
            addBox(offX + 30, 0, 0, thick, height, depth, color, letterIndex);
            break;
        case 'J':
            addArc(offX + 40, 40, 40, 20, 180, 360, 0, depth, color, letterIndex);
            addBox(offX + 60, 40, 0, thick, 110, depth, color, letterIndex);
            addBox(offX + 40, 130, 0, 60, thick, depth, color, letterIndex);
            break;
        case 'K':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addSharpLimb(offX+thick, 75, 10, offX+80, 150, 20, 0, depth, color, letterIndex);
            addSharpLimb(offX+20, 75, 10, offX+90, 0, 20, 0, depth, color, letterIndex);
            break;
        case 'L':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 0, 0, 80, thick, depth, color, letterIndex);
            break;
        case 'M':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX + 100, 0, 0, thick, height, depth, color, letterIndex);
            addSharpLimb(offX+thick, height, 15, offX+60, 40, 10, 0, depth, color, letterIndex);
            addSharpLimb(offX+100, height, 15, offX+60, 40, 10, 0, depth, color, letterIndex);
            break;
        case 'N':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX + 80, 0, 0, thick, height, depth, color, letterIndex);
            addSharpLimb(offX, height, 20, offX+80, 0, 20, 0, depth, color, letterIndex);
            break;
        case 'O':
            addArc(offX + 50, 75, 70, 50, 0, 360, 0, depth, color, letterIndex);
            break;
        case 'P':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 65, 0, 35, 15, depth, color, letterIndex);
            addBox(offX, 130, 0, 35, 20, depth, color, letterIndex);
            addArc(offX + 35, 107.5, 42.5, 24.5, -90, 90, 0, depth, color, letterIndex);
            break;
        case 'Q':
            addArc(offX + 50, 75, 70, 50, 0, 360, 0, depth, color, letterIndex);
            addSharpLimb(offX+60, 40, 20, offX+100, 0, 20, 0, depth, color, letterIndex);
            break;
        case 'R':
            addBox(offX, 0, 0, thick, height, depth, color, letterIndex);
            addBox(offX, 65, 0, 35, 15, depth, color, letterIndex); 
            addBox(offX, 135, 0, 35, 15, depth, color, letterIndex); 
            addArc(offX + 35, 107.5, 42.5, 26.5, -90, 90, 0, depth, color, letterIndex);
            addSharpLimb(offX + 15, 75, 15, offX + 90, 0, 20, 0, depth, color, letterIndex);
            break;
        case 'S':
            addArc(offX + 45, 110, 45, 25, 30, 300, 0, depth, color, letterIndex);
            addArc(offX + 45, 45, 45, 25, 210, 480, 0, depth, color, letterIndex);
            break;
        case 'T':
            addBox(offX, 130, 0, 100, thick, depth, color, letterIndex);
            addBox(offX + 40, 0, 0, thick, height, depth, color, letterIndex);
            break;
        case 'U':
            addBox(offX, 40, 0, thick, 110, depth, color, letterIndex);
            addBox(offX + 70, 40, 0, thick, 110, depth, color, letterIndex);
            addArc(offX + 45, 40, 45, 25, 180, 360, 0, depth, color, letterIndex);
            break;
        case 'V':
            addSharpLimb(offX + 45, 0, 10, offX, height, 20, 0, depth, color, letterIndex);
            addSharpLimb(offX + 45, 0, 10, offX + 90, height, 20, 0, depth, color, letterIndex);
            break;
        case 'W':
            addSharpLimb(offX, height, 20, offX + 25, 0, 15, 0, depth, color, letterIndex);
            addSharpLimb(offX + 50, height, 15, offX + 25, 0, 15, 0, depth, color, letterIndex);
            addSharpLimb(offX + 50, height, 15, offX + 75, 0, 15, 0, depth, color, letterIndex);
            addSharpLimb(offX + 100, height, 20, offX + 75, 0, 15, 0, depth, color, letterIndex);
            break;
        case 'X':
            addSharpLimb(offX, 0, 20, offX + 80, height, 20, 0, depth, color, letterIndex);
            addSharpLimb(offX + 80, 0, 20, offX, height, 20, 0, depth, color, letterIndex);
            break;
        case 'Y':
            addSharpLimb(offX + 40, 70, 10, offX, height, 20, 0, depth, color, letterIndex);
            addSharpLimb(offX + 40, 70, 10, offX + 80, height, 20, 0, depth, color, letterIndex);
            addBox(offX + 35, 0, 0, 20, 80, depth, color, letterIndex);
            break;
        case 'Z':
            addBox(offX, 130, 0, 90, thick, depth, color, letterIndex);           // Top bar
            addBox(offX, 0, 0, 120, thick, depth, color, letterIndex);            // Bottom bar 
            addSharpLimb(offX, 0, 30, offX + 90, 150, 30, 0, depth, color, letterIndex);
            break;
        default:
            addBox(offX, 0, 0, 80, 150, depth, color, letterIndex);
            break;
    }
  }

    // Word layout
    let offsetX = 0;
    for (let i = 0; i < word.length; i++) {
        let rgb = hexToRgbNorm(letterColors[i] || "#FF0000");
        addLetter(word[i], offsetX, rgb, i); // Pass letter index
        offsetX += 160;
    }

    // Centering Logic
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    
    // Scan all vertices to find bounds
    for (let i = 0; i < positions.length; i += 3) {
        minX = Math.min(minX, positions[i]);
        maxX = Math.max(maxX, positions[i]);
        minY = Math.min(minY, positions[i+1]);
        maxY = Math.max(maxY, positions[i+1]);
    }

    let centerX = (minX + maxX) / 2;
    let centerY = (minY + maxY) / 2;

    // Shift vertices to center
    for (let i = 0; i < positions.length; i += 3) {
        positions[i] -= centerX;
        // The negative sign here fixes the inversion issue
        positions[i+1] = -(positions[i+1] - centerY); 
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    // 2. Upload colors
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

    // 3. Upload indices
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    
    // 4. Update index count for render
    indexCount = indices.length;
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Calculate ModelView (Position/Rotation)
    // This still happens every frame because objects move
    modelViewMatrix = mat4();
    modelViewMatrix = mult(rotateY(25), rotateX(20));
    
    // Send ModelView to shader
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
}

function updateProjectionMatrix() {
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }

    const left = -canvas.width / 2 / zoom;
    const right = canvas.width / 2 / zoom;
    const bottom = -canvas.height / 2 / zoom;
    const top = canvas.height / 2 / zoom;

    projectionMatrix = ortho(left, right, top, bottom, -800, 800);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
}

// Handle word animation sequences
function updateAnimationFrame(){
    // Clear color and depth buffer before render new frame
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Speed multiplier from controls
    var speed = 1.0;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.animationSpeed) speed = c.animationSpeed;
    }

    // Animation sequence
    switch (animationSequence) {
        case 0: // Rotate to the right by 180 degrees (by z axis)
            theta[2] += 1 * speed;
            if(theta[2] >= 180){
                theta[2] = 180;
                animationSequence++
            }
            break;
        case 1: // Rotate to the back to 0 degrees (by z axis)
            theta[2] -= 1 * speed;
            if(theta[2] <= 0){
                theta[2] = 0;
                animationSequence++
            }
            break;
        case 2: // Rotate to the left by 180 degrees (by z axis)
            theta[2] -= 1 * speed;
            if(theta[2] <= -180){
                theta[2] = -180;
                animationSequence++
            }
            break;
        case 3: // Rotate to the back to 0 degrees (by z axis)
            theta[2] += 1 * speed;
            if(theta[2] >= 0){
                theta[2] = 0;
                animationSequence++
            }
            break;
        case 4: // Enlargement: Scale up the word by 2.5
            scaleNum += 0.02 * speed;
            if(scaleNum >=2.5){
                scaleNum = 2.5;
                animationSequence++;
            }   
            break; 
        // "Move about loop start": 
        case 5: // Rotate to the left by 360 degrees (by y axis)
            theta[1] -= 1 * speed;
            if(theta[1] <= -360){
                theta[1] = -360;
                animationSequence++
            }
            break;
        
        case 6: // Rotate to the right by 360 degrees (by y axis)
            theta[1] += 1 * speed;
            if(theta[1] >= 0){
                theta[1] = 0;
                animationSequence++
            }
            break;
        case 7: // Rotate to the left by 360 degrees (by z axis)
            theta[2] -= 1 * speed;
            if(theta[2] <= -360){
                theta[2] = 0;
                animationSequence++
            }
            break;
        default: // Set the animation sequence to 5 again to loop the sequence after word enlargement
            animationSequence = 5;
            break;
    }

    // Set model view matrix for vertex transformation
    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, rotateY(25)); 
    modelViewMatrix = mult(modelViewMatrix, rotateX(20));
    modelViewMatrix = mult(modelViewMatrix, rotateZ(theta[2]));
    modelViewMatrix = mult(modelViewMatrix, scale(scaleNum, scaleNum, 1));
    modelViewMatrix = mult(modelViewMatrix, rotateY(theta[1]));    

    // Update projection as well in case camera zoom changed
    var zoom = 1.0;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }
    const left = -canvas.width / 2 / zoom;
    const right = canvas.width / 2 / zoom;
    const bottom = -canvas.height / 2 / zoom;
    const top = canvas.height / 2 / zoom;
    const projectionMatrix = ortho(left, right, top, bottom, -800, 800);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw the primitive
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

    // Schedule next frame
    animationFrame = window.requestAnimationFrame(updateAnimationFrame);
}

// Handle diagonal animation sequences
function updatemvDiagonalAnimation() {
    // Clear the color and depth buffer for the new frame
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var speed = 1.0;
    // Get animation speed from controls if any
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.animationSpeed) speed = c.animationSpeed;
    }

    var verticalOffset = 80;
    var horizontalOffset = 80;
    var zoom = 1.0;
    // Get camera zoom from controls if any
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }

    const halfW = (canvas.width / 2) / zoom;
    const halfH = (canvas.height / 2) / zoom;

    switch(pathSeq){
    case 0: // top-right
        move[0] += 4 * speed;
        move[1] -= 4 * speed;

        if (move[0] >= halfW && move[1] <= -halfH) {
            pathSeq++;
        }
        break;

    case 1: // bottom-left
        move[0] -= 4 * speed;
        move[1] += 4 * speed;

        if (move[0] <= -halfW && move[1] >= halfH) {
            pathSeq++;
        }
        break;

    case 2: // return to center
        move[0] += 4 * speed;
        move[1] -= 4 * speed;

        if (move[0] >= 0 && move[1] <= verticalOffset) {
            pathSeq++;
        }
        break;

    case 3: // bottom-right
        move[0] += 4 * speed;
        move[1] += 4 * speed;

        if (move[0] >= halfW && move[1] >= halfH + verticalOffset) {
            pathSeq++;
        }
        break;

    case 4: // top-left
        move[0] -= 4 * speed;
        move[1] -= 4 * speed;

        if (move[0] <= -halfW + horizontalOffset && move[1] <= -halfH + verticalOffset) {
            pathSeq++;
        }
        break;

    case 5: // back to center
        move[0] += 4 * speed;
        move[1] += 4 * speed;

        if (move[0] >= 0 && move[1] >= verticalOffset) {
            pathSeq++;
        }
        break;

    default:
        pathSeq = 0;
        break;
    }

    // Update projection as well in case camera zoom changed
    const left = -600 / zoom;
    const right = 800 / zoom;
    const top = 600 / zoom;
    const bottom = -500 / zoom;
    const projectionMatrix = ortho(left, right, top, bottom, -800, 800);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    // Set model view matrix for vertex transformation
    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, rotateY(25));
    modelViewMatrix = mult(modelViewMatrix, rotateX(20));
    modelViewMatrix = mult(modelViewMatrix, translate(move[0], move[1], move[2]));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw the primitive
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

    // Next frame
    animationFrame = window.requestAnimationFrame(updatemvDiagonalAnimation);
};

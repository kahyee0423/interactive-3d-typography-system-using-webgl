"use strict";

// Variable declaration
var canvas, gl, program;
var posBuffer, colBuffer, indexBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix;
var indexCount = 0;
var currentWord = "HALE"; // Default starting word

var startBtn, stopBtn, resetBtn, mvDiagonalBtn;
var backgroundFile;
var theta = [0,0,0], move = [0, 0, 0];
var animationFlag = false, animationFrame = 0, animationSequence = 0, scaleNum = 1;
var mvDiagonalFlag = false, pathSeq = 0;

// Initialize WebGL when the window finishes loading
window.onload = function init() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL not supported");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height); // Set drawing area
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.enable(gl.DEPTH_TEST);

    // Load and activate shaders
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);
    
    vPosition = gl.getAttribLocation(program, "vPosition");
    vColor = gl.getAttribLocation(program, "vColor");

    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");

    drawWord(gl, currentWord); // By default word shown
    getUIElement();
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

    document.getElementById("logoColorPicker").oninput = function() {
        // When color changes, must regenerate the buffers with the new color and the CURRENT word
        drawWord(gl, currentWord);
        render();
    };

    // Preset Color Buttons Listeners
    // Get all buttons with the class 'preset-color-btn'
    var presetBtns = document.getElementsByClassName("preset-color-btn");
    for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].onclick = function() {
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

        // Reset HTML Sliders & Colors to defaults
        // Extrusion
        document.getElementById("extrusionSlider").value = 0.5;
        document.getElementById("extrusionValue").innerText = "0.5";
        
        // Speed
        document.getElementById("animationSpeedSlider").value = 1.0;
        document.getElementById("speedValue").innerText = "1.0";
        
        // Zoom
        document.getElementById("cameraZoomSlider").value = 1.0;
        document.getElementById("zoomValue").innerText = "1.0";
        
        // Colors
        document.getElementById("logoColorPicker").value = "#FF0000"; // Red
        document.getElementById("bgColorPicker").value = "#E6E6E6";   // Grey

        // Background Image
        document.getElementById("bgFile").value = "";
        canvas.style.backgroundImage = '';

        // Re-enable controls if they were disabled
        if (typeof setControlsDisabled === 'function') setControlsDisabled(false);

        // Redraw using 'currentWord'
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

// Function called in html when click 'generateLogo' button from web
function generateLogo() {
    // Get word input by user
    const word = document.getElementById("wordInput").value.toUpperCase().trim();
    if (word.length < 3 || word.length > 4) {
        alert("Please enter a 3-4 letter word (A-Z).");
        return;
    }

    currentWord = word; 

    // Draw the word input by user
    drawWord(gl, word);
    render();
}

// Function called in init() and generateLogo()
function drawWord(gl, word) {
    const positions = [];
    const indices = [];
    const colors = [];

    // Use extrusion depth from controls if available. Map slider (0.1-2.0) to depth scale.
    var depthScale = 0.5;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.extrusionDepth) depthScale = c.extrusionDepth;
    }
    const depth = 30 * depthScale;      // Extrusion depth
    const thick = 20;      // Stroke width
    const height = 150;    // Letter height
    const baseY = 0;
    // Use logo color from controls if available
    var colorRGB = [0.6, 0.2, 1.0];
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.logoColor) colorRGB = c.logoColor;
    }
    const color = [colorRGB[0], colorRGB[1], colorRGB[2], 1.0]; // Base color (RGBA)

    // Add box (core primitive) - Creates a 3D rectangular prism
    function addBox(positions, indices, colors, x, y, z, w, h, d, color) {
        const baseIndex = positions.length / 3;
        const verts = [
            [x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z],
            [x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d],
        ];
        verts.forEach(v => positions.push(...v));
        for (var i = 0; i < 8; i++) colors.push(...color);
        const faceIndices = [
            0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7,
            3, 2, 6, 3, 6, 7, 0, 1, 5, 0, 5, 4,
            0, 3, 7, 0, 7, 4, 1, 2, 6, 1, 6, 5
        ];
        faceIndices.forEach(i => indices.push(baseIndex + i));
    }

    // Creates rotated 3D boxes for slanted letter parts
    function addRotatedBox(positions, indices, colors, x, y, z, length, thick, depth, color, angleDeg) {
        const baseIndex = positions.length / 3;
        const angle = angleDeg * Math.PI / 180.0;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        // Center of the rectangle
        const cx = x + length / 2;
        const cy = y + thick / 2;

        // Define 2D corner points before rotation (relative to center)
        const corners = [
            [-length / 2, -thick / 2],
            [ length / 2, -thick / 2],
            [ length / 2,  thick / 2],
            [-length / 2,  thick / 2]
        ];

        // Rotate each corner
        const rotated = corners.map(([dx, dy]) => [
            cx + dx * cosA - dy * sinA,
            cy + dx * sinA + dy * cosA
        ]);

        // Create front (z) and back (z + depth) faces
        const verts = [
            [rotated[0][0], rotated[0][1], z],
            [rotated[1][0], rotated[1][1], z],
            [rotated[2][0], rotated[2][1], z],
            [rotated[3][0], rotated[3][1], z],
            [rotated[0][0], rotated[0][1], z + depth],
            [rotated[1][0], rotated[1][1], z + depth],
            [rotated[2][0], rotated[2][1], z + depth],
            [rotated[3][0], rotated[3][1], z + depth],
        ];

        verts.forEach(v => positions.push(...v));
        for (var i = 0; i < 8; i++) colors.push(...color);

        const faceIndices = [
            0,1,2, 0,2,3,    // front
            4,5,6, 4,6,7,    // back
            3,2,6, 3,6,7,    // top
            0,1,5, 0,5,4,    // bottom
            0,3,7, 0,7,4,    // left
            1,2,6, 1,6,5     // right
        ];
        faceIndices.forEach(i => indices.push(baseIndex + i));
    }

    // Define all letters A–Z
    function addLetter(letter, offsetX) {
        switch (letter) {
        case 'A':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+60, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+20, 60, 0, 40, thick, depth, color);
            addBox(positions, indices, colors, offsetX+10, 0, 0, 70, thick, depth, color);
            break;
        case 'B':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 70, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+60, 30, 20, thick, 40, depth, color);
            addBox(positions, indices, colors, offsetX+60, 100, 20, thick, 40, depth, color);
            break;
        case 'C':
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, height, depth, color);
            break;
        case 'D':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+60, 20, 0, thick, 110, depth, color);
            break;
        case 'E':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 65, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            break;
        case 'F':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 65, 0, 60, thick, depth, color);
            break;
        case 'G':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+40, 60, 0, 40, thick, depth, color);
            addBox(positions, indices, colors, offsetX+60, 70, 0, thick, 60, depth, color);
            break;
        case 'H':
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+60, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+20, 60, 0, 40, thick, depth, color);
            break;
        case 'I':
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+30, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            break;
        case 'J':
            addBox(positions, indices, colors, offsetX + 0, -0, 0, 100, thick, depth, color);
            addBox(positions, indices, colors, offsetX + 40, 10, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX + 0, height, 5, 50, thick, depth, color);
            break;
        case 'K':
            addBox(positions, indices, colors, offsetX + 0, baseY, 0, thick, height, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 0, 20, 0, 90, thick, depth, color, -35);  
            addRotatedBox(positions, indices, colors, offsetX + 0, 90, 0, 90, thick, depth, color, 35); 
            break;
        case 'L':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            break;
        case 'M':
            addBox(positions, indices, colors, offsetX + 0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX + 100, baseY, 0, thick, height, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 40, 0, 0, thick*0.2, 90, depth, color, -25);
            addRotatedBox(positions, indices, colors, offsetX + 75, 0, 0, thick, 90, depth, color, 25);
            break;
        case 'N':
            addBox(positions, indices, colors, offsetX + 0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX + 80, baseY, 0, thick, height, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 40, 0, 0, thick, 150, depth, color, -35);
            break;
        case 'O':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, 90, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 90, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+90, 0, 0, thick, height, depth, color);
            break;
        case 'P':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 60, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+60, 0, 0, thick, 70, depth, color);
            break;
        case 'Q':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, 100, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+80, 0, 0, thick, height, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 65, 100, 0, thick*0.4, 80, depth, color, -40);
            break;
        case 'R':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 60, 0, 60, thick, depth, color);
            addBox(positions, indices, colors, offsetX+60, 0, 0, thick, 70, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 0, 100, 0, 100, thick, depth, color, 35);
            break;
        case 'S':
            addBox(positions, indices, colors, offsetX+0, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 60, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX+0, 0, 0, thick, 70, depth, color);
            addBox(positions, indices, colors, offsetX+60, 60, 0, thick, 70, depth, color);
            break;
        case 'T':
            addBox(positions, indices, colors, offsetX+0, 0, 0, 100, thick, depth, color);
            addBox(positions, indices, colors, offsetX+30, baseY, 0, thick, height, depth, color);
            break;
        case 'U':
            addBox(positions, indices, colors, offsetX+0, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+60, baseY, 0, thick, height, depth, color);
            addBox(positions, indices, colors, offsetX+0, 130, 0, 80, thick, depth, color);
            break;
        case 'V':
            addRotatedBox(positions, indices, colors, offsetX + 10, baseY, 0, thick, 140, depth, color, -20);
            addRotatedBox(positions, indices, colors, offsetX + 60, baseY, 0, thick, 150, depth, color, 20);
            break;
        case 'W':
            addRotatedBox(positions, indices, colors, offsetX - 10, baseY, 0, thick, 140, depth, color, -15);  
            addRotatedBox(positions, indices, colors, offsetX + 30, baseY, 0, thick*0.6, 140, depth, color, 15);  
            addRotatedBox(positions, indices, colors, offsetX + 70, baseY, 0, thick*0.6, 140, depth, color, -15);
            addRotatedBox(positions, indices, colors, offsetX + 100, baseY, 0, thick, 130, depth, color, 15); 
            break;
        case 'X':
            addRotatedBox(positions, indices, colors, offsetX + 30, baseY, 0, thick, 150, depth, color, 40);  
            addRotatedBox(positions, indices, colors, offsetX + 40, baseY, 0, thick, 150, depth, color, -40); 
            break;
        case 'Y':
            addRotatedBox(positions, indices, colors, offsetX + 0, 0, 0, thick, 80, depth, color, -45); 
            addRotatedBox(positions, indices, colors, offsetX + 60, 0, 0, thick, 80, depth, color, 45); 
            addBox(positions, indices, colors, offsetX + 30, 50, 0, thick, 100, depth, color);
            break;
        case 'Z':
            addBox(positions, indices, colors, offsetX + 20, 0, 0, 80, thick, depth, color);
            addBox(positions, indices, colors, offsetX + 0, 130, 0, 80, thick, depth, color);
            addRotatedBox(positions, indices, colors, offsetX + 40, 0, 0, thick, 150, depth, color, 35);
            break;
        default:
            addBox(positions, indices, colors, offsetX, 0, 0, 80, 150, depth, color);
            break;
    }
  }

    // Word layout
    let offsetX = 0;
    for (let i = 0; i < word.length; i++) {
        addLetter(word[i], offsetX);
        offsetX += 160; // spacing between letters
    }

    // Adjust the default pivot point of the word
    let minX = Infinity, maxX = -Infinity;
    // Get the leftmost and rightmost points
    for (let i = 0; i < positions.length; i += 3) {
        minX = Math.min(minX, positions[i]);
        maxX = Math.max(maxX, positions[i]);
    }

    // Find the horizontal center
    let centerX = (minX + maxX) / 2;

    // Shift all vertices so that the middle is at x = 0
    for (let i = 0; i < positions.length; i += 3) {
        positions[i] -= centerX;
    }

    // Upload buffers
    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    indexCount = indices.length;
}

function render() {
    // Cancel animation frame
    if(animationFlag){
        animationFlag = false;
        window.cancelAnimationFrame(animationFrame);
    }

    // Clear color and depth buffer
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Use camera zoom from controls to adjust orthographic frustum
    var zoom = 1.0;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }
    const left = -600 / zoom;
    const right = 800 / zoom;
    const top = 600 / zoom;
    const bottom = -500 / zoom;
    const projectionMatrix = ortho(left, right, top, bottom, -800, 800);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();
    modelViewMatrix = mult(rotateY(25), rotateX(20));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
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
    modelViewMatrix = mult(modelViewMatrix, rotateX(theta[0]));    

    // Update projection as well in case camera zoom changed
    var zoom = 1.0;
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }
    const left = -600 / zoom;
    const right = 800 / zoom;
    const top = 600 / zoom;
    const bottom = -500 / zoom;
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

    var zoom = 1.0;
    // Get camera zoom from controls if any
    if (typeof getControls === 'function') {
        const c = getControls();
        if (c && c.cameraZoom) zoom = c.cameraZoom;
    }

    switch(pathSeq){
    case 0: // Move to top-right
        move[0] += 4 * speed;
        move[1] -= 4 * speed;

        if(move[0] >= (512/zoom) && move[1] <= (-512/zoom))
        {
            pathSeq++;
        }
        break;
    case 1: // Move to bottom-left
        move[0] -= 4 * speed;
        move[1] += 4 * speed;

        if(move[0] <= (-450/zoom) && move[1] >= (450/zoom))
        {
            pathSeq++;
        }
        break;
    case 2: // Return to center
        move[0] += 4 * speed;
        move[1] -= 4 * speed;

        if(move[0] >= 0 && move[1] <= 0)
        {
            pathSeq++;
        }
        break; 
    case 3: //Move to bottom-right
        move[0] += 4 * speed;
        move[1] += 4 * speed;

        if(move[0] >= (450/zoom) && move[1] >= (450/zoom))
        {
            pathSeq++;
        }
        break;
    case 4: // Move to top-left
        move[0] -= 4 * speed;
        move[1] -= 4 * speed;

        if(move[0] <= (-450/zoom) && move[1] <= (-450/zoom))
        {
            pathSeq++;
        }
        break;
    case 5: // Return to center
        move[0] += 4 * speed;
        move[1] += 4 * speed;

        if(move[0] >= 0 && move[1] >= 0)
        {
            pathSeq++;
        }
        break;
    default:
        // Reset animation sequence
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

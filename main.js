"use strict";

// Variable declaration
var canvas, gl, program;
var posBuffer, colBuffer, indexBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix;
var indexCount = 0;
var currentWord = "XYZ"; // Default starting word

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

    // The Standard Box
    function addBox(x, y, z, w, h, d) {
        let p1 = [x, y];
        let p2 = [x + w, y];
        let p3 = [x + w, y + h];
        let p4 = [x, y + h];
        addPrism(p1, p2, p3, p4, z, d);
    }

    // The Prism 
    function addPrism(p1, p2, p3, p4, z, d) {
        const baseIndex = positions.length / 3;
        
        // Front Face (z)
        positions.push(p1[0], p1[1], z);
        positions.push(p2[0], p2[1], z);
        positions.push(p3[0], p3[1], z);
        positions.push(p4[0], p4[1], z);
        
        // Back Face (z + d)
        positions.push(p1[0], p1[1], z + d);
        positions.push(p2[0], p2[1], z + d);
        positions.push(p3[0], p3[1], z + d);
        positions.push(p4[0], p4[1], z + d);

        for (var i = 0; i < 8; i++) colors.push(...color);

        const faceIndices = [
            0,1,2, 0,2,3,       // Front
            4,6,5, 4,7,6,       // Back
            0,4,5, 0,5,1,       // Bottom
            1,5,6, 1,6,2,       // Right
            2,6,7, 2,7,3,       // Top
            3,7,4, 3,4,0        // Left
        ];
        faceIndices.forEach(i => indices.push(baseIndex + i));
    }

    // The Arc (For Curves)
    function addArc(cx, cy, rOuter, rInner, startDeg, endDeg, z, d) {
        let steps = Math.ceil(Math.abs(endDeg - startDeg) / 10); 
        if(steps < 2) steps = 2;

        let startRad = startDeg * Math.PI / 180;
        let endRad = endDeg * Math.PI / 180;
        let stepSize = (endRad - startRad) / steps;

        for (let i = 0; i < steps; i++) {
            let a1 = startRad + i * stepSize;
            let a2 = startRad + (i + 1) * stepSize;

            let p1 = [cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner]; 
            let p2 = [cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter]; 
            let p3 = [cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter]; 
            let p4 = [cx + Math.cos(a2) * rInner, cy + Math.sin(a2) * rInner]; 

            addPrism(p1, p2, p3, p4, z, d);
        }
    }

    // Sharp Triangle/Trapezoid
    function addSharpLimb(xBottom, yBottom, wBottom, xTop, yTop, wTop, z, d) {
        let p1 = [xBottom, yBottom];
        let p2 = [xBottom + wBottom, yBottom];
        let p3 = [xTop + wTop, yTop];
        let p4 = [xTop, yTop];
        addPrism(p1, p2, p3, p4, z, d);
    }

    // 26 Letter Definitions
    function addLetter(letter, offX) {
        switch (letter) {
        case 'A':
            addSharpLimb(offX, 0, thick+5, offX + 40, height, thick, 0, depth);
            addSharpLimb(offX + 80, 0, thick+5, offX + 40, height, thick, 0, depth);
            addBox(offX + 25, 50, 0, 40, 15, depth);
            break;
        case 'B':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 0, 0, 40, 15, depth); 
            addBox(offX, 70, 0, 40, 15, depth); 
            addArc(offX + 40, 44, 40.5, 25.5, -90, 90, 0, depth);
            addBox(offX, 135, 0, 40, 15, depth); 
            addArc(offX + 35, 112.5, 37.5, 25.5, -90, 90, 0, depth);
            break;
        case 'C':
            addArc(offX + 50, 75, 70, 50, 45, 315, 0, depth);
            break;
        case 'D':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 0, 0, 30, thick, depth);
            addBox(offX, height-thick, 0, 30, thick, depth);
            addArc(offX + 30, 75, 75, 55, -90, 90, 0, depth);
            break;
        case 'E':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 0, 0, 70, thick, depth);
            addBox(offX, 65, 0, 50, thick, depth);
            addBox(offX, height-thick, 0, 70, thick, depth);
            break;
        case 'F':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 65, 0, 50, thick, depth);
            addBox(offX, height-thick, 0, 70, thick, depth);
            break;
        case 'G':
            addArc(offX + 50, 75, 70, 50, 45, 330, 0, depth);
            addBox(offX + 80, 55, 0, 40, thick, depth);
            addBox(offX + 100, 55, 0, thick, 20, depth);
            addBox(offX + 100, 5, 0, thick, 50, depth);
            break;
        case 'H':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX + 80, 0, 0, thick, height, depth);
            addBox(offX, 65, 0, 80, thick, depth);
            break;
        case 'I':
            addBox(offX, 130, 0, 80, thick, depth);
            addBox(offX, 0, 0, 80, thick, depth);
            addBox(offX + 30, 0, 0, thick, height, depth);
            break;
        case 'J':
            addArc(offX + 40, 40, 40, 20, 180, 360, 0, depth);
            addBox(offX + 60, 40, 0, thick, 110, depth);
            addBox(offX + 40, 130, 0, 60, thick, depth);
            break;
        case 'K':
            addBox(offX, 0, 0, thick, height, depth);
            addSharpLimb(offX+thick, 75, 10, offX+80, 150, 20, 0, depth);
            addSharpLimb(offX+20, 75, 10, offX+90, 0, 20, 0, depth);
            break;
        case 'L':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 0, 0, 80, thick, depth);
            break;
        case 'M':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX + 100, 0, 0, thick, height, depth);
            addSharpLimb(offX+thick, height, 15, offX+60, 40, 10, 0, depth);
            addSharpLimb(offX+100, height, 15, offX+60, 40, 10, 0, depth);
            break;
        case 'N':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX + 80, 0, 0, thick, height, depth);
            addSharpLimb(offX, height, 20, offX+80, 0, 20, 0, depth);
            break;
        case 'O':
            addArc(offX + 50, 75, 70, 50, 0, 360, 0, depth);
            break;
        case 'P':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 65, 0, 35, 15, depth);
            addBox(offX, 130, 0, 35, 20, depth);
            addArc(offX + 35, 107.5, 42.5, 24.5, -90, 90, 0, depth);
            break;
        case 'Q':
            addArc(offX + 50, 75, 70, 50, 0, 360, 0, depth);
            addSharpLimb(offX+60, 40, 20, offX+100, 0, 20, 0, depth);
            break;
        case 'R':
            addBox(offX, 0, 0, thick, height, depth);
            addBox(offX, 65, 0, 35, 15, depth); 
            addBox(offX, 135, 0, 35, 15, depth); 
            addArc(offX + 35, 107.5, 42.5, 26.5, -90, 90, 0, depth);
            addSharpLimb(offX + 15, 75, 15, offX + 90, 0, 20, 0, depth);
            break;
        case 'S':
            addArc(offX + 45, 110, 45, 25, 30, 300, 0, depth);
            addArc(offX + 45, 45, 45, 25, 210, 480, 0, depth);
            break;
        case 'T':
            addBox(offX, 130, 0, 100, thick, depth);
            addBox(offX + 40, 0, 0, thick, height, depth);
            break;
        case 'U':
            addBox(offX, 40, 0, thick, 110, depth);
            addBox(offX + 70, 40, 0, thick, 110, depth);
            addArc(offX + 45, 40, 45, 25, 180, 360, 0, depth);
            break;
        case 'V':
            addSharpLimb(offX + 45, 0, 10, offX, height, 20, 0, depth);
            addSharpLimb(offX + 45, 0, 10, offX + 90, height, 20, 0, depth);
            break;
        case 'W':
            addSharpLimb(offX, height, 20, offX + 25, 0, 15, 0, depth);
            addSharpLimb(offX + 50, height, 15, offX + 25, 0, 15, 0, depth);
            addSharpLimb(offX + 50, height, 15, offX + 75, 0, 15, 0, depth);
            addSharpLimb(offX + 100, height, 20, offX + 75, 0, 15, 0, depth);
            break;
        case 'X':
            addSharpLimb(offX, 0, 20, offX + 80, height, 20, 0, depth);
            addSharpLimb(offX + 80, 0, 20, offX, height, 20, 0, depth);
            break;
        case 'Y':
            addSharpLimb(offX + 40, 70, 10, offX, height, 20, 0, depth);
            addSharpLimb(offX + 40, 70, 10, offX + 80, height, 20, 0, depth);
            addBox(offX + 35, 0, 0, 20, 80, depth);
            break;
        case 'Z':
            addBox(offX, 130, 0, 90, thick, depth);           // Top bar
            addBox(offX, 0, 0, 120, thick, depth);            // Bottom bar 
            addSharpLimb(offX, 0, 30, offX + 90, 150, 30, 0, depth);
            break;
        default:
            addBox(offX, 0, 0, 80, 150, depth);
            break;
    }
  }

    // Word layout
    let offsetX = 0;
    for (let i = 0; i < word.length; i++) {
        addLetter(word[i], offsetX);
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
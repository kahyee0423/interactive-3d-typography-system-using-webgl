"use strict";

var canvas, gl, program;
var posBuffer, colBuffer, indexBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var indexCount = 0;

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL not supported");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.enable(gl.DEPTH_TEST);

    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    vPosition = gl.getAttribLocation(program, "vPosition");
    vColor = gl.getAttribLocation(program, "vColor");
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");

    drawWord(gl, "RGBA");
    render();
};

function generateLogo() {
    const word = document.getElementById("wordInput").value.toUpperCase().trim();
    if (word.length < 3 || word.length > 4) {
        alert("Please enter a 3-4 letter word (A-Z).");
        return;
    }
    drawWord(gl, word);
    render();
}

function drawWord(gl, word) {
    const positions = [];
    const indices = [];
    const colors = [];

    const depth = 30;      // Extrusion depth
    const thick = 20;      // Stroke width
    const height = 150;    // Letter height
    const baseY = 0;
    const color = [0.6, 0.2, 1.0, 1.0]; // Base color (purple tint)

    // Add box (core primitive)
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
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const projectionMatrix = ortho(-100, 600, 300, -200, -500, 500);
    const modelViewMatrix = mult(rotateY(25), rotateX(20));

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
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
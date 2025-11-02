"use strict";
/*-----------------------------------------------------------------------------------*/
// Variable Declaration
/*-----------------------------------------------------------------------------------*/

// Common variables
var canvas, gl, program;
var posBuffer, colBuffer, idxBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix, projectionMatrix;

// Arrays for 3D text geometry
var vertices = [];
var indices = [];
var colors = [];

// Parameters for extrusion
var extrusionDepth = 0.5;

// Base color (RGBA)
var baseColor = vec4(0.2, 0.2, 1.0, 1.0);

/*-----------------------------------------------------------------------------------*/
// Initialization
/*-----------------------------------------------------------------------------------*/

window.onload = function init() {
    // Create geometry first
    create3DTextGeometry();

    // WebGL setups
    getUIElement();
    configWebGL();

    // Render the scene
    render();
};

/*-----------------------------------------------------------------------------------*/
// WebGL Setup Functions
/*-----------------------------------------------------------------------------------*/

// Retrieve HTML elements
function getUIElement() {
    canvas = document.getElementById("gl-canvas");
}

// Configure WebGL Context
function configWebGL() {
    // Initialize WebGL context
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    // Viewport & clear settings
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.enable(gl.DEPTH_TEST);

    // Load shaders
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // Create and bind buffers
    setupBuffers();

    // Get attribute and uniform locations
    vPosition = gl.getAttribLocation(program, "vPosition");
    vColor = gl.getAttribLocation(program, "vColor");
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
}

/*-----------------------------------------------------------------------------------*/
// Geometry Creation
/*-----------------------------------------------------------------------------------*/

function create3DTextGeometry() {
    // Simple "A"-like shape
    var textVertices = [
        vec2(0, 1),     // 0 top
        vec2(-0.5, -1), // 1 left
        vec2(0.5, -1),  // 2 right
        vec2(0, 0),     // 3 inner top
        vec2(-0.25, -0.5), // 4 inner left
        vec2(0.25, -0.5)   // 5 inner right
    ];

    // Front & back vertices
    for (var i = 0; i < textVertices.length; i++) {
        // Front face (z = +depth/2)
        vertices.push(vec3(textVertices[i][0], textVertices[i][1], extrusionDepth / 2.0));
        colors.push(baseColor);

        // Back face (z = -depth/2)
        vertices.push(vec3(textVertices[i][0], textVertices[i][1], -extrusionDepth / 2.0));
        colors.push(baseColor);
    }

    // Front face indices
    var frontFaces = [0, 1, 2, 3, 4, 5];
    for (var i = 0; i < frontFaces.length - 2; i++) {
        indices.push(frontFaces[0] * 2);
        indices.push(frontFaces[i + 1] * 2);
        indices.push(frontFaces[i + 2] * 2);
    }

    // Back face indices (reversed)
    for (var i = 0; i < frontFaces.length - 2; i++) {
        indices.push(frontFaces[0] * 2 + 1);
        indices.push(frontFaces[i + 2] * 2 + 1);
        indices.push(frontFaces[i + 1] * 2 + 1);
    }

    // Side faces
    createSideFaces(textVertices.length);
}

// Create the side extrusion faces
function createSideFaces(numVertices) {
    for (var i = 0; i < numVertices; i++) {
        var next = (i + 1) % numVertices;

        var front1 = i * 2;
        var back1 = i * 2 + 1;
        var front2 = next * 2;
        var back2 = next * 2 + 1;

        // Side face 1
        indices.push(front1);
        indices.push(back1);
        indices.push(front2);

        // Side face 2
        indices.push(front2);
        indices.push(back1);
        indices.push(back2);
    }
}

/*-----------------------------------------------------------------------------------*/
// Buffer Setup
/*-----------------------------------------------------------------------------------*/

function setupBuffers() {
    // Position buffer
    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(vertices), gl.STATIC_DRAW);

    // Color buffer
    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(colors), gl.STATIC_DRAW);

    // Index buffer
    idxBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
}

/*-----------------------------------------------------------------------------------*/
// Drawing Function
/*-----------------------------------------------------------------------------------*/

function drawLogo() {
    // Position attribute
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    // Color attribute
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    // Draw the geometry
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
}

/*-----------------------------------------------------------------------------------*/
// Render Loop
/*-----------------------------------------------------------------------------------*/

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Setup projection & model view matrices
    projectionMatrix = ortho(-2, 2, -2, 2, -5, 5);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, rotateY(30.0));
    modelViewMatrix = mult(modelViewMatrix, rotateX(-20.0));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw
    drawLogo();

    requestAnimFrame(render);
}
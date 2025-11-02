"use strict";
/*-----------------------------------------------------------------------------------*/
// Variable Declaration
/*-----------------------------------------------------------------------------------*/

// Common variables
var canvas, gl, program;
var posBuffer, colBuffer, vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix, projectionMatrix;

var vertices = [];
var indices = [];
var colors = [];

// Parameters for extrusion
var extrusionDepth = 0.5;

// WebGL Buffers
var vertexBuffer, indexBuffer, colorBuffer;

// Uniform locations
var modelViewProjectionMatrixLoc, vColorLoc;

/*-----------------------------------------------------------------------------------*/
// Initialization
/*-----------------------------------------------------------------------------------*/
window.onload = function init() {
    canvas = document.getElementById("gl-canvas");

    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    // Configure WebGL
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.enable(gl.DEPTH_TEST);

    // Load shaders and initialize attribute buffers
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // Create the 3D text geometry
    create3DTextGeometry();

    // Setup WebGL buffers
    setupBuffers();

    // Get uniform locations
    modelViewProjectionMatrixLoc = gl.getUniformLocation(program, "modelViewProjectionMatrix");
    vColorLoc = gl.getUniformLocation(program, "vColor");

    // Start the rendering loop
    render();
};

/*-----------------------------------------------------------------------------------*/
// Geometry Creation
/*-----------------------------------------------------------------------------------*/
function create3DTextGeometry() {
    // Define the 2D vertices for your text (e.g., the letter 'A')
    var textVertices = [
        // Front face
        vec2(0, 1),     // 0
        vec2(-0.5, -1), // 1
        vec2(0.5, -1),  // 2

        // Inner triangle
        vec2(0, 0),        // 3
        vec2(-0.25, -0.5), // 4
        vec2(0.25, -0.5)   // 5
    ];

    // Create front and back faces
    for (var i = 0; i < textVertices.length; i++) {
        // Front vertices
        vertices.push(vec3(textVertices[i][0], textVertices[i][1], extrusionDepth / 2.0));
        // Back vertices
        vertices.push(vec3(textVertices[i][0], textVertices[i][1], -extrusionDepth / 2.0));
    }

    // Define the faces (indices) for the front and back
    var frontFaces = [0, 1, 2, 3, 4, 5];
    var backFaces = [0, 2, 1, 3, 5, 4]; // reversed order for back face

    for (var i = 0; i < frontFaces.length; i++) {
        indices.push(frontFaces[i] * 2);
    }
    for (var i = 0; i < backFaces.length; i++) {
        indices.push(backFaces[i] * 2 + 1);
    }

    // Create the side faces (extrusion)
    createSideFaces(textVertices.length);
}

function createSideFaces(numVertices) {
    for (var i = 0; i < numVertices; i++) {
        var frontIndex1 = i * 2;
        var backIndex1 = i * 2 + 1;
        var frontIndex2 = ((i + 1) % numVertices) * 2;
        var backIndex2 = ((i + 1) % numVertices) * 2 + 1;

        // Triangle 1
        indices.push(frontIndex1);
        indices.push(backIndex1);
        indices.push(frontIndex2);

        // Triangle 2
        indices.push(frontIndex2);
        indices.push(backIndex1);
        indices.push(backIndex2);
    }
}

/*-----------------------------------------------------------------------------------*/
// Buffer Setup
/*-----------------------------------------------------------------------------------*/
function setupBuffers() {
    // Vertex buffer
    vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(vertices), gl.STATIC_DRAW);

    // Index buffer
    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
}

/*-----------------------------------------------------------------------------------*/
// Drawing Function
/*-----------------------------------------------------------------------------------*/
function drawLogo() {
    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    // Set a baseline color (blue)
    gl.uniform4fv(vColorLoc, flatten(vec4(0.2, 0.2, 1.0, 1.0)));

    // Draw the elements
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
}

/*-----------------------------------------------------------------------------------*/
// Render Loop
/*-----------------------------------------------------------------------------------*/
function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Create a simple model-view-projection matrix
    var projection = perspective(45.0, 1.0, 0.1, 100.0);
    var view = lookAt(vec3(0, 0, 5), vec3(0, 0, 0), vec3(0, 1, 0));
    var modelViewProjectionMatrix = mult(projection, view);

    gl.uniformMatrix4fv(modelViewProjectionMatrixLoc, false, flatten(modelViewProjectionMatrix));

    drawLogo();
    requestAnimFrame(render);
}
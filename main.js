"use strict";

/*-----------------------------------------------------------------------------------*/
// Global Variables
/*-----------------------------------------------------------------------------------*/

var canvas, gl, program;
var posBuffer, colBuffer, idxBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix, projectionMatrix;

var vertices = [];
var indices = [];
var colors = [];

var extrusionDepth = 0.5;

// Base color for the text (RGBA)
var baseColor = vec4(0.2, 0.2, 1.0, 1.0);

/*-----------------------------------------------------------------------------------*/
// Initialization
/*-----------------------------------------------------------------------------------*/

window.onload = function init() {
    // Create the 3D extruded text geometry
    create3DTextGeometry();

    // Initialize WebGL and buffers
    configWebGL();

    // Start rendering loop
    render();
};

/*-----------------------------------------------------------------------------------*/
// Initialize WebGL context, shaders, buffers, attributes, and uniforms
/*-----------------------------------------------------------------------------------*/

function configWebGL() {
    canvas = document.getElementById("gl-canvas");

    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.enable(gl.DEPTH_TEST); // Enable hidden-surface removal

    // Initialize shaders program
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // Setup buffers with geometry data
    setupBuffers();

    // Get attribute and uniform locations
    vPosition = gl.getAttribLocation(program, "vPosition");
    vColor = gl.getAttribLocation(program, "vColor");

    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
}

/*-----------------------------------------------------------------------------------*/
// Geometry Creation: Extruded 2D "A" shape into 3D with depth extrusion
/*-----------------------------------------------------------------------------------*/

function create3DTextGeometry() {
    // 2D base shape vertices (A-like shape)
    var baseShape = [
        vec2(0, 1),       // 0 top
        vec2(-0.5, -1),   // 1 bottom left
        vec2(0.5, -1),    // 2 bottom right
        vec2(0, 0),       // 3 inner top
        vec2(-0.25, -0.5),// 4 inner bottom left
        vec2(0.25, -0.5)  // 5 inner bottom right
    ];

    // Create front and back vertices (extruded along z)
    for (let i = 0; i < baseShape.length; i++) {
        // Front face vertex (z = +depth/2)
        vertices.push(vec3(baseShape[i][0], baseShape[i][1], extrusionDepth / 2));
        colors.push(baseColor);

        // Back face vertex (z = -depth/2)
        vertices.push(vec3(baseShape[i][0], baseShape[i][1], -extrusionDepth / 2));
        colors.push(baseColor);
    }

    // Indices for front face (using even indices: 0,2,4,...)
    // Triangulate front polygon with a simple fan from vertex 0 (front face vertices have even indices)
    for (let i = 1; i < baseShape.length - 1; i++) {
        indices.push(0 * 2);       // front vertex 0
        indices.push(i * 2);       // front vertex i
        indices.push((i + 1) * 2); // front vertex i+1
    }

    // Indices for back face (using odd indices: 1,3,5,...), reversed winding order for correct face culling
    for (let i = 1; i < baseShape.length - 1; i++) {
        indices.push(1);              // back vertex 0 (index 1)
        indices.push((i + 1) * 2 + 1);  // back vertex i+1
        indices.push(i * 2 + 1);        // back vertex i
    }

    // Side faces connecting front and back edges
    createSideFaces(baseShape.length);
}

// Create side faces connecting front and back vertices
function createSideFaces(vertexCount) {
    for (let i = 0; i < vertexCount; i++) {
        let next = (i + 1) % vertexCount;

        let frontCurrent = i * 2;      // front vertex index
        let backCurrent = i * 2 + 1;   // back vertex index
        let frontNext = next * 2;      // next front vertex
        let backNext = next * 2 + 1;   // next back vertex

        // First triangle of quad side face
        indices.push(frontCurrent);
        indices.push(backCurrent);
        indices.push(frontNext);

        // Second triangle of quad side face
        indices.push(frontNext);
        indices.push(backCurrent);
        indices.push(backNext);
    }
}

/*-----------------------------------------------------------------------------------*/
// Setup WebGL buffers and upload data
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
// Draw the extruded logo using the buffers
/*-----------------------------------------------------------------------------------*/

function drawLogo() {
    // Bind position buffer and set attribute
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    // Bind color buffer and set attribute
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    // Bind index buffer and draw
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
}

/*-----------------------------------------------------------------------------------*/
// Render Loop
/*-----------------------------------------------------------------------------------*/

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Use an orthographic projection
    projectionMatrix = ortho(-2, 2, -2, 2, -5, 5);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    // ModelView: rotate around Y and X for better 3D view
    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, rotateY(30));
    modelViewMatrix = mult(modelViewMatrix, rotateX(-20));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    drawLogo();
}
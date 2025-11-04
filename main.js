"use strict";

var canvas, gl, program;
var posBuffer, colBuffer;
var vPosition, vColor;
var modelViewMatrixLoc, projectionMatrixLoc;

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

    // Create position buffer
    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    drawLogo(gl); // like your example!

    // Create color buffer
    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    setColors(gl);

    vPosition = gl.getAttribLocation(program, "vPosition");
    vColor = gl.getAttribLocation(program, "vColor");
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");

    render();
};

function drawLogo(gl) {
    // Simple “H” shape like the “F” example, 3D extruded version
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        // left column front
        0, 0, 0,
        0, 150, 0,
        30, 0, 0,
        0, 150, 0,
        30, 150, 0,
        30, 0, 0,

        // right column front
        70, 0, 0,
        70, 150, 0,
        100, 0, 0,
        70, 150, 0,
        100, 150, 0,
        100, 0, 0,

        // middle bar front
        30, 60, 0,
        30, 90, 0,
        70, 60, 0,
        30, 90, 0,
        70, 90, 0,
        70, 60, 0,

        // back faces (extrude depth = 30)
        0, 0, 30,
        30, 0, 30,
        0, 150, 30,
        0, 150, 30,
        30, 0, 30,
        30, 150, 30,

        70, 0, 30,
        100, 0, 30,
        70, 150, 30,
        70, 150, 30,
        100, 0, 30,
        100, 150, 30,

        30, 60, 30,
        70, 60, 30,
        30, 90, 30,
        30, 90, 30,
        70, 60, 30,
        70, 90, 30,

        // connect sides (link front/back)
        0, 0, 0,
        0, 0, 30,
        30, 0, 30,
        0, 0, 0,
        30, 0, 30,
        30, 0, 0,

        0, 150, 0,
        0, 150, 30,
        30, 150, 30,
        0, 150, 0,
        30, 150, 30,
        30, 150, 0,

        100, 0, 0,
        100, 0, 30,
        70, 0, 30,
        100, 0, 0,
        70, 0, 30,
        70, 0, 0,

        100, 150, 0,
        100, 150, 30,
        70, 150, 30,
        100, 150, 0,
        70, 150, 30,
        70, 150, 0,
    ]), gl.STATIC_DRAW);
}

function setColors(gl) {
    var colors = [];
    for (var i = 0; i < 36 * 6; i++) {
        colors.push(0.2, 0.4, 1.0, 1.0);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var projectionMatrix = ortho(-100, 200, -100, 200, -200, 200);
    var modelViewMatrix = mult(rotateY(25), rotateX(-20));

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    var numVertices = 36 * 6; // total triangles * 3 vertices * letters (adjust if more letters)
    gl.drawArrays(gl.TRIANGLES, 0, numVertices);
}
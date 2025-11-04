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
    drawLogo(gl); 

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
  const positions = [];
  const indices = [];
  const colors = [];

  // === Helper: add a box using index-based faces ===
  function addBox(x, y, z, w, h, d, color) {
    const baseIndex = positions.length / 3;

    // 8 unique vertices
    const verts = [
      [x, y, z],           // 0 front-bottom-left
      [x + w, y, z],       // 1 front-bottom-right
      [x + w, y + h, z],   // 2 front-top-right
      [x, y + h, z],       // 3 front-top-left
      [x, y, z + d],       // 4 back-bottom-left
      [x + w, y, z + d],   // 5 back-bottom-right
      [x + w, y + h, z + d], // 6 back-top-right
      [x, y + h, z + d],     // 7 back-top-left
    ];

    verts.forEach(v => positions.push(...v));

    // Color per vertex (same color)
    for (let i = 0; i < 8; i++) colors.push(...color);

    // Indices for 12 triangles (6 faces)
    const faceIndices = [
      0, 1, 2, 0, 2, 3,   // front
      4, 5, 6, 4, 6, 7,   // back
      3, 2, 6, 3, 6, 7,   // top
      0, 1, 5, 0, 5, 4,   // bottom
      0, 3, 7, 0, 7, 4,   // left
      1, 2, 6, 1, 6, 5,   // right
    ];

    faceIndices.forEach(i => indices.push(baseIndex + i));
  }

  // === Define each letter ===
  const red = [1.0, 0.0, 0.0, 1.0];
  const green = [0.0, 1.0, 0.0, 1.0];
  const blue = [0.0, 0.0, 1.0, 1.0];
  const yellow = [1.0, 1.0, 0.0, 1.0];

  // H
  addBox(0, 0, 0, 20, 150, 30, red);
  addBox(60, 0, 0, 20, 150, 30, red);
  addBox(20, 60, 0, 40, 30, 30, red);

  // A
  const offsetA = 120;
  addBox(offsetA + 0, 0, 0, 20, 150, 30, green);
  addBox(offsetA + 60, 0, 0, 20, 150, 30, green);
  addBox(offsetA + 20, 60, 0, 40, 20, 30, green);
  addBox(offsetA + 10, 0, 0, 70, 20, 30, green);

  // L
  const offsetL = 240;
  addBox(offsetL + 0, 0, 0, 20, 150, 30, blue);
  addBox(offsetL + 0, 130, 0, 80, 20, 30, blue);

  // E
  const offsetE = 360;
  addBox(offsetE + 0, 0, 0, 20, 150, 30, yellow);
  addBox(offsetE + 0, 0, 0, 80, 20, 30, yellow);
  addBox(offsetE + 0, 65, 0, 60, 20, 30, yellow);
  addBox(offsetE + 0, 130, 0, 80, 20, 30, yellow);

  // === Upload to GPU ===
  const posBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

  const colBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  // === Setup shader attributes ===
  const vPosition = gl.getAttribLocation(program, "vPosition");
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vPosition);

  const vColor = gl.getAttribLocation(program, "vColor");
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
  gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vColor);

  // === Draw all boxes in one call ===
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  
  // Store buffers globally for render()
  window.posBuffer = posBuffer;
  window.colBuffer = colBuffer;
  window.indexBuffer = indexBuffer;
  window.indexCount = indices.length;

}

function setColors(gl) {
    var colors = [];
    for (var i = 0; i < 36 * 13; i++) {
        colors.push(0.2, 0.4, 1.0, 1.0);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // === Projection & Model-View Setup ===
    const projectionMatrix = ortho(-100, 600, 300, -200, -500, 500);
    const modelViewMatrix = mult(rotateY(25), rotateX(20));

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // === Bind position buffer ===
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    // === Bind color buffer ===
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    // === Bind index buffer & draw ===
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
}
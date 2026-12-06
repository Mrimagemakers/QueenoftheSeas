/* Stylized mesh of Dr. Janice Miller, based on the campaign portrait. */
(() => {
'use strict';
const T = window.THREE;
window.QOS.makeJaniceAR = () => {
  const model = new T.Group();
  const palette = {
    suit: 0x152838, trim: 0x24687e, skin: 0xa96645,
    hair: 0x1f151d, curl: 0x32222a, pearl: 0xffebcf, eye: 0x251825,
    lips: 0x803d3b, gold: 0xd7a861, pendant: 0x4ebfc1
  };
  const geometry = new T.SphereGeometry(1, 12, 8);
  const materials = Object.fromEntries(Object.entries(palette).map(([name, color]) => [
    name, new T.MeshStandardMaterial({ color, roughness: 0.78, metalness: name === 'gold' ? 0.27 : 0 })
  ]));
  const shape = (parent, material, x, y, z, sx, sy, sz, angle = 0) => {
    const mesh = new T.Mesh(geometry, materials[material]);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.z = angle;
    parent.add(mesh);
    return mesh;
  };
  shape(model, 'suit', 0, 0.55, 0, 0.17, 0.14, 0.09);
  shape(model, 'suit', 0, 0.70, 0, 0.19, 0.23, 0.106);
  shape(model, 'skin', 0, 0.97, 0, 0.058, 0.105, 0.055);
  shape(model, 'hair', 0, 1.15, -0.062, 0.184, 0.226, 0.118);
  shape(model, 'skin', 0, 1.12, 0.037, 0.129, 0.162, 0.116);
  shape(model, 'skin', 0, 1.101, 0.146, 0.024, 0.035, 0.024);
  shape(model, 'lips', 0, 1.065, 0.136, 0.041, 0.012, 0.01);
  shape(model, 'pendant', 0, 0.825, 0.108, 0.023, 0.033, 0.012);
  for (const side of [-1, 1]) {
    const x = side * 0.058;
    shape(model, 'pearl', x, 1.135, 0.139, 0.034, 0.014, 0.010, side * 0.09);
    shape(model, 'eye', x + 0.003, 1.135, 0.148, 0.012, 0.012, 0.005);
    shape(model, 'hair', x, 1.162, 0.138, 0.033, 0.007, 0.007, side * 0.14);
    shape(model, 'gold', side * 0.124, 1.076, 0.077, 0.012, 0.017, 0.009);
    shape(model, 'trim', side * 0.105, 0.747, 0.083, 0.022, 0.144, 0.018, -side * 0.25);
    shape(model, 'suit', side * 0.121, 0.395, 0, 0.082, 0.22, 0.078, side * 0.07);
    shape(model, 'suit', side * 0.137, 0.155, 0.006, 0.068, 0.16, 0.064);
    shape(model, 'trim', side * 0.137, 0.044, 0.061, 0.078, 0.043, 0.12);
  }
  shape(model, 'suit', -0.217, 0.65, 0.006, 0.065, 0.188, 0.061, -0.22);
  shape(model, 'skin', -0.255, 0.477, 0.012, 0.038, 0.052, 0.033);
  const arm = new T.Group();
  arm.position.set(0.176, 0.797, 0.011);
  shape(arm, 'suit', 0.06, -0.065, 0, 0.064, 0.119, 0.058, 0.54);
  shape(arm, 'suit', 0.127, -0.026, 0.062, 0.052, 0.104, 0.05, -0.38);
  shape(arm, 'skin', 0.157, 0.053, 0.072, 0.035, 0.052, 0.028, -0.34);
  model.add(arm);
  const curls = new T.InstancedMesh(geometry, materials.curl, 42);
  const curl = new T.Object3D();
  for (let i = 0; i < curls.count; i++) {
    const angle = 0.37 * i;
    const left = i % 2 === 0;
    const t = Math.floor(i / 2) / 20;
    const a = (left ? -1 : 1) * (0.15 + t * 2.06);
    curl.position.set(Math.sin(a) * (left ? 0.192 : 0.162) + Math.sin(angle * 5) * 0.018,
      1.12 + Math.cos(a) * 0.226, 0.02 + Math.cos(angle * 2.8) * 0.045);
    curl.scale.set(0.042, 0.062, 0.044);
    curl.rotation.set(angle, -angle, a);
    curl.updateMatrix();
    curls.setMatrixAt(i, curl.matrix);
  }
  curls.instanceMatrix.needsUpdate = true;
  model.add(curls);
  return { model, animate(time) { arm.rotation.z = 0.11 + 0.09 * Math.sin(time * 0.0028); } };
};
})();

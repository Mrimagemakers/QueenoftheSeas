/* Load and size the shipped static Janice model for each XR scene. */
(() => {
'use strict';
const T = window.THREE;
const modelUrl = new URL('assets/janice-xr.glb', document.currentScript.src).href;
let pending;
window.loadJaniceModel = async height => {
  if (!pending) {
    pending = import('https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(modelUrl))
      .then(({ scene }) => scene)
      .catch(error => { pending = null; throw error; });
  }
  const source = await pending;
  const model = source.clone(true);
  const bounds = new T.Box3().setFromObject(model);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const scale = height / size.y;
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.scale.setScalar(scale);
  const root = new T.Group();
  root.add(model);
  return root;
};
})();

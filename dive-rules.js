/* Mission rules shared by the WebXR game and its tests. */
(() => {
'use strict';
const sites = [
  { name: 'Twilight Reef', objective: 'Recover three scattered relics.' },
  { name: 'The Sunken Wreck', objective: 'Activate the numbered seals in order.' },
  { name: 'Abyssal Vault', objective: 'Recover the relics and dodge the patrol.' }
];
function createDive() {
  return { site: 0, mask: 0, pearls: 0, elapsed: 0, penalty: 0, active: false, complete: false };
}
function tick(dive, seconds) {
  if (dive.active && !dive.complete && dive.mask !== 7) dive.elapsed += seconds;
}
function select(dive, action, index) {
  if (dive.complete) return false;
  if (action === 'next') {
    if (dive.mask !== 7) return false;
    if (dive.site === sites.length - 1) dive.complete = true;
    else { dive.site++; dive.mask = 0; }
    return true;
  }
  if (dive.mask === 7) return false;
  if (action === 'patrol' || action === 'target') dive.active = true;
  if (action === 'patrol' && dive.site === 2) {
    dive.penalty += 3;
    return true;
  }
  if (action === 'pearl') {
    const bit = 1 << dive.site;
    if (dive.pearls & bit) return false;
    dive.active = true;
    dive.pearls |= bit;
    return true;
  }
  if (action !== 'target' || index < 0 || index > 2 || !Number.isInteger(index)) return false;
  const bit = 1 << index;
  if (dive.mask & bit) return false;
  if (dive.site === 1 && dive.mask !== bit - 1) {
    dive.penalty += 2;
    return true;
  }
  dive.mask |= bit;
  return true;
}
const count = bits => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
const seconds = dive => Math.ceil(dive.elapsed) + dive.penalty;
function medal(dive) {
  if (!dive.complete) return '';
  if (seconds(dive) <= 45 && count(dive.pearls) === 3) return 'Gold';
  if (seconds(dive) <= 75 && count(dive.pearls) >= 1) return 'Silver';
  return 'Bronze';
}
const rules = { sites, createDive, tick, select, count, seconds, medal };
if (typeof module === 'object' && module.exports) module.exports = rules;
else window.DiveRules = rules;
})();

const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
function setup(){
 const c=vm.createContext({window:{},document:{addEventListener(){}},console,Math,Date,setTimeout,clearTimeout});
 vm.runInContext(fs.readFileSync('core.js','utf8'),c);const Q=c.window.QOS;
 Q.S={wx:x=>x,wy:y=>y,floatText(){},bubbleBurst(){},ring(){},glow(){}};c.window.THREE={};Q.Snd.play=()=>{};
 vm.runInContext(fs.readFileSync('board.js','utf8'),c);
 Q.U={syncGoal(){},bump(){},hideBubble(){},janice(){},say(){}};Q.Pop={open:null};
 Q.B.grid=Array.from({length:8},()=>Array(8).fill(null));return Q;
}
test('L shapes in four orientations create bombs; square creates torpedo; five lines create amulet',async()=>{
 const shapes=[
  [[[1,1],[2,1],[3,1],[3,2],[3,3]],'w'],
  [[[1,3],[2,3],[3,3],[3,2],[3,1]],'w'],
  [[[1,1],[1,2],[1,3],[2,1],[3,1]],'w'],
  [[[1,1],[1,2],[1,3],[2,3],[3,3]],'w'],
  [[[1,1],[1,2],[2,1],[2,2]],'q'],
  [[[1,1],[1,2],[1,3],[1,4],[1,5]],'b'],
  [[[1,1],[2,1],[3,1],[4,1],[5,1]],'b'],
  [[[1,1],[1,2],[1,3]],null]
 ];
 for(const [positions,expected] of shapes){
  const Q=setup(),B=Q.B;positions.forEach(([r,c])=>B.grid[r][c]={t:1,sp:null});
  const groups=B.findGroups();assert.equal(groups.length,1);assert.equal(B.specialFor(groups[0]),expected);
  let spawned=[];B.clearCells=async(clear,cascade,spawns)=>{spawned=spawns;B.grid.forEach(row=>row.fill(null));};B.gravity=async()=>{};
  await B.resolve(null);assert.equal(spawned.length,expected?1:0);if(expected)assert.equal(spawned[0].sp,expected);
 }
});
test('tap activation spends exactly one move and resolves before ending turn',async()=>{
 const Q=setup(),B=Q.B;B.visible=true;B.running=true;B.over=false;B.moves=5;B.grid[2][2]={t:1,sp:'w'};
 let calls=[];B.clearCells=async x=>{calls.push('blast');assert.ok(x.has(18));};B.gravity=async()=>calls.push('fall');B.resolve=async()=>calls.push('resolve');B.endTurn=async()=>calls.push('end');
 await B.activate({r:2,c:2});assert.equal(B.moves,4);assert.deepEqual(calls,['blast','fall','resolve','end']);
 await B.activate({r:2,c:2});assert.equal(B.moves,4,'busy board rejects second activation');
});
test('bomb blast covers 3x3 and clips at board edges',()=>{
 const Q=setup(),B=Q.B;assert.equal(B.area({sp:'w'},{r:3,c:3}).length,9);assert.equal(B.area({sp:'w'},{r:0,c:0}).length,4);
});
test('weapon combinations deliver larger blasts and nine-target swarms',async()=>{
 for(const [a,b,expected] of [['w','w',49],['h','w',39],['h','v',15],['q','q',11],['v','q',26],['q','w',23]]){
  const Q=setup(),B=Q.B;B.level={kind:'score'};Q.game.wait=async()=>{};
  Q.S.ring=Q.S.glow=()=>{};Q.Snd.duck=()=>{};B.tideFly=()=>{}; B.turtleSwim=async (_, targets, impact)=>targets.forEach(p=>impact?.(p));
  B.grid=Array.from({length:8},()=>Array.from({length:8},()=>({t:1,sp:null})));
  B.turtleTargets = (_, __, count) => Array.from({length:count}, (_, i)=>({r:[0,4,7][i%3],c:1+Math.floor(i/3)}));
  B.grid[3][3].sp=a;B.grid[3][4].sp=b;
  let affected;B.clearCells=async c=>affected=c;B.gravity=async()=>{};B.resolve=async()=>{};
  await B.specialCombo({r:3,c:3},{r:3,c:4});
  assert.equal(affected.size,expected,`${a}+${b}`);assert.equal(B.grid[3][3].sp,null);assert.equal(B.grid[3][4].sp,null);
 }
});
test('two amulets clear the full board',async()=>{
 const Q=setup(),B=Q.B;Q.S.ring=Q.S.glow=()=>{};Q.Snd.duck=()=>{};
 B.grid=Array.from({length:8},()=>Array.from({length:8},()=>({t:1,sp:null})));
 B.grid[3][3].sp='b';B.grid[3][4].sp='b';let count;
 B.clearCells=async c=>count=c.size;B.gravity=async()=>{};B.resolve=async()=>{};
 await B.bombCombo({r:3,c:3},{r:3,c:4});assert.equal(count,64);
});

test('each Royal Arsenal transforms only matching normal gems and keeps weapon identities', async () => {
 for (const [weapon, expected] of [['v', ['h','v']], ['w', ['w']], ['q', ['q']]]) {
  const Q = setup(), B = Q.B;
  Q.Snd.duck = () => {};
  Q.game.wait = async () => {};
  B.grid[2][2] = {t:-1, sp:'b'};
  B.grid[2][3] = {t:1, sp:weapon};
  B.grid[3][3] = {t:1, sp:null};
  B.grid[3][4] = {t:2, sp:null};
  B.reskin = (cell) => { cell.node = {position:{x:0,y:0}}; };
  B.clearCells = async clear => assert.deepEqual([...clear.keys()], [18,19,27]);
  B.gravity = B.resolve = async () => {};
  await B.bombCombo({r:2,c:2}, {r:2,c:3});
  assert.ok(expected.includes(B.grid[3][3].sp));
  assert.equal(B.grid[3][4].sp, null);
 }
});

test('combo hint selects only adjacent weapons', () => {
 const {B} = setup();
 B.grid[2][2] = {sp:'b'};
 B.grid[3][3] = {sp:'w'};
 assert.equal(B.findWeaponPair(), null);
 B.grid[2][3] = {sp:'v'};
 assert.equal(JSON.stringify(B.findWeaponPair()), '{"a":{"r":2,"c":2},"b":{"r":2,"c":3}}');
});

test('combo bonus counts occupied cells on shaped boards', async () => {
 const Q = setup(), B = Q.B;
 B.grid[3][3] = {t:1, sp:'h'};
 B.grid[3][4] = {t:2, sp:'v'};
 B.grid[3][5] = {t:3, sp:null};
 B.tideFly = () => {};
 B.clearCells = B.gravity = B.resolve = async () => {};
 await B.specialCombo({r:3,c:3}, {r:3,c:4});
 assert.equal(B.score, 180);
});

test('a player swap creates the square, L-shape and five-gem powers', async () => {
  const patterns = [
    { cells: [[1,1],[1,2],[2,1],[2,2]], from: [2,3], to: [2,2], power: 'q' },
    { cells: [[1,1],[2,1],[3,1],[3,2],[3,3]], from: [3,0], to: [3,1], power: 'w' },
    { cells: [[1,1],[1,2],[1,3],[1,4],[1,5]], from: [2,3], to: [1,3], power: 'b' }
  ];
  for (const { cells, from, to, power } of patterns) {
    const Q = setup(), B = Q.B;
    const put = ([r, c], t) => { B.grid[r][c] = {t, sp: null, node: {position: {z: 0}}}; };
    cells.forEach(cell => put(cell, 1));
    put(to, 2);
    put(from, 1);
    assert.equal(B.findGroups().length, 0);
    B.moves = 8;
    Q.game.to = async () => {};
    Q.game.add = async () => {};
    B.gravity = B.endTurn = async () => {};
    let created;
    B.clearCells = async (_clear, _cascade, spawns) => {
      created = spawns[0];
      B.grid.forEach(row => row.fill(null));
    };
    await B.trySwap({r: from[0], c: from[1]}, {r: to[0], c: to[1]});
    assert.equal(B.moves, 7);
    assert.equal(created?.sp, power);
    assert.equal(created.at.r, to[0]);
    assert.equal(created.at.c, to[1]);
  }
});

// Scoreboard rank icons: rank table in step with aac_stats.RANKS, honor -> group value, indices outside the stock
// array and the values with side effects.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {RANKS,RANK_GROUP_BASE,RANK_DEV_GROUP_BASE,rankOf,rankGroup,groupIconEntries} from './rank-icons.mjs';

const py=fs.readFileSync(new URL('./aac_stats.py',import.meta.url),'utf8');
const block=/RANKS=\[([\s\S]*?)\]\n/.exec(py)[1];
const fromPy=[...block.matchAll(/\('([^']+)','[^']+','([^']+)',(\d+)\)/g)].map(m=>[m[2],m[1],Number(m[3])]);
assert.deepEqual(RANKS,fromPy,'rank-icons.mjs RANKS must match aac_stats.RANKS (icon, name, honor)');

assert.equal(rankOf(0),0);assert.equal(rankOf(10),0);assert.equal(rankOf(19),0);assert.equal(rankOf(20),1);
assert.equal(rankOf(104),10);assert.equal(rankOf(109),11);assert.equal(rankOf(110),12);assert.equal(rankOf(999),12);assert.equal(rankOf(undefined),0);
assert.equal(rankGroup(30),RANK_GROUP_BASE+2);assert.equal(rankGroup(30,true),RANK_DEV_GROUP_BASE+2);

const entries=groupIconEntries();const idx=entries.map(e=>e.index);
assert.equal(entries.length,26);assert.equal(new Set(idx).size,26);
assert.ok(Math.min(...idx)>=25,'stock AATeamList.Group has entries 0..24');assert.ok(Math.max(...idx)<160,'160/161/180 are remapped by GetGroup()');
for(const bad of [1,2,3,7,20])assert.ok(!idx.includes(bad),'SuperUser / ServerSetINISetting value '+bad);
assert.ok(entries.every(e=>/^AAO285_Ranks\.rank(dev)?_[a-z0-9]+$/.test(e.texture)&&e.text));
console.log('PASS rank icons: 13 ranks as aac_stats, groups 25..37 rank, 38..50 rank+DEV, no side-effect values');

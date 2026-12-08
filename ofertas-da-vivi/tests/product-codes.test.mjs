import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateInternalCode,brazilDayKey} from '../lib/product-codes.js';

test('sequencial global continua após a mudança do dia em São Paulo',async()=>{
 let seq=75;
 const sql=async(strings,...values)=>{
  const query=strings.join('?');
  assert.match(query,/SELECT 'global'/);
  assert.match(query,/day_key<>'global'/);
  assert.match(query,/last_number<9999/);
  assert.match(query,/ON CONFLICT\(day_key\)/);
  assert.deepEqual(values,[]);
  return [{last_number:++seq}];
 };
 assert.equal(await allocateInternalCode(sql,new Date('2026-12-08T02:59:00Z')),'0712260076');
 assert.equal(await allocateInternalCode(sql,new Date('2026-12-08T03:00:00Z')),'0812260077');
});
test('não gera código maior que 10 dígitos ou reinicia no limite',async()=>{
 await assert.rejects(allocateInternalCode(async()=>[]),/Limite global/);
 await assert.rejects(allocateInternalCode(async()=>[{last_number:10000}]),/Limite global/);
 assert.equal(brazilDayKey(new Date('2026-12-08T02:00:00Z')),'071226');
});

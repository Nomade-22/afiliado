/**
 * Código interno da Vivi: DDMMAANNNN (sem separador). Data em America/Sao_Paulo.
 * A sequência global é incrementada atomicamente no Neon e nunca reinicia por dia.
 */
export function brazilDayKey(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{
  timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'2-digit'
 }).formatToParts(date);
 const d=Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
 return d.day+d.month+d.year;
}
export async function allocateInternalCode(sql,date=new Date()){
 const day=brazilDayKey(date);
 // A primeira execução parte de todos os números já reservados, inclusive
 // importações interrompidas ou excluídas. O contador global nunca é resetado.
 const rows=await sql`WITH seed AS (
  SELECT GREATEST(
   COALESCE((SELECT SUM(last_number) FROM vivi_product_code_counters WHERE day_key<>'global'),0),
   COALESCE((SELECT MAX(right(internal_code,4)::integer) FROM vivi_offers WHERE internal_code ~ '^[0-9]{10}$'),0),
   (SELECT COUNT(*) FROM vivi_offers)
  ) AS last_number
 )
 INSERT INTO vivi_product_code_counters (day_key,last_number)
 SELECT 'global',last_number+1 FROM seed WHERE last_number<9999
 ON CONFLICT(day_key) DO UPDATE SET last_number=GREATEST(vivi_product_code_counters.last_number+1,EXCLUDED.last_number)
 WHERE vivi_product_code_counters.last_number<9999
 RETURNING last_number`;
 const seq=Number(rows[0]?.last_number);
 if(!Number.isInteger(seq)||seq<1||seq>9999)throw Error('Limite global de códigos internos atingido (9999).');
 return day+String(seq).padStart(4,'0');
}
export function internalCodeIsValid(code){
 return /^\d{10}$/.test(String(code||''));
}
